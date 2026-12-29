// Finds short preview clips through Deezer's public song search, then Apple's. Nothing is stored here.
const Music = (() => {
  const audio = new Audio();
  const flat = s => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  function jsonp(url) {
    return new Promise((done, fail) => {
      const cb = "song" + Math.random().toString(36).slice(2), tag = document.createElement("script");
      const finish = (f, v) => { clearTimeout(t); window[cb] = () => {}; tag.remove(); f(v); };
      const t = setTimeout(() => finish(fail, new Error("timed out")), 6000);
      window[cb] = d => finish(done, d);
      tag.onerror = () => finish(fail, new Error("blocked"));
      tag.src = url + "&callback=" + cb;
      document.head.append(tag);
    });
  }
  const sources = [
    async q => ((await jsonp(`https://api.deezer.com/search?output=jsonp&limit=25&q=${q}`)).data || []).map(r => ({ artist: r.artist.name, track: r.title, url: r.preview })),
    async q => ((await jsonp(`https://itunes.apple.com/search?media=music&entity=song&country=US&limit=25&term=${q}`)).results || []).map(r => ({ artist: r.artistName, track: r.trackName, url: r.previewUrl })),
  ];
  function pick(hits, song) {
    const own = hits.filter(h => h.url && flat(h.artist) === flat(song.artist));
    return own.find(h => flat(h.track) === flat(song.track)) || own.find(h => flat(h.track).startsWith(flat(song.track)));
  }
  // Clip links expire after a few minutes, so look them up fresh each time.
  async function find(song, from = 0) {
    for (let i = from; i < sources.length; i++) {
      try { const h = pick(await sources[i](encodeURIComponent(song.artist + " " + song.track)), song); if (h) return { url: h.url, source: i }; } catch (e) { console.warn(e); }
    }
    throw new Error("No clip for " + song.track);
  }
  async function play(song) {
    for (let i = 0; i < sources.length; i++) {
      const hit = await find(song, i); i = hit.source;
      try { audio.src = hit.url; return await audio.play(); } catch (e) { console.warn(e); }
    }
    throw new Error("Couldn't play " + song.track);
  }
  return { find, play, stop: () => audio.pause(), mute: m => { audio.muted = m; }, replay: () => { audio.currentTime = 0; return audio.play(); } };
})();
