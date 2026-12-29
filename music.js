// Finds short preview clips through Apple's public song search. Nothing is stored here.
const Music = (() => {
  const audio = new Audio(); const urls = {};
  const key = s => s.artist + "|" + s.track;
  const flat = s => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  function search(term) {
    return new Promise((done, fail) => {
      const cb = "song" + Math.random().toString(36).slice(2), tag = document.createElement("script");
      const finish = (f, v) => { clearTimeout(t); window[cb] = () => {}; tag.remove(); f(v); };
      const t = setTimeout(() => finish(fail, new Error("timed out")), 10000);
      window[cb] = d => finish(done, d.results || []);
      tag.onerror = () => finish(fail, new Error("blocked"));
      tag.src = `https://itunes.apple.com/search?media=music&entity=song&country=US&limit=25&callback=${cb}&term=${encodeURIComponent(term)}`;
      document.head.append(tag);
    });
  }
  async function find(song) {
    if (urls[key(song)]) return urls[key(song)];
    const hits = (await search(song.artist + " " + song.track)).filter(r => r.previewUrl && flat(r.artistName).includes(flat(song.artist)));
    const hit = hits.find(r => flat(r.trackName) === flat(song.track)) || hits.find(r => flat(r.trackName).startsWith(flat(song.track)));
    if (!hit) throw new Error("no clip for " + key(song));
    return (urls[key(song)] = hit.previewUrl);
  }
  async function play(song) { audio.src = await find(song); await audio.play(); }
  return { find, play, stop: () => audio.pause(), replay: () => { audio.currentTime = 0; return audio.play(); } };
})();
