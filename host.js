const SECONDS = 30, FINAL_SECONDS = 45;
const LINK = new URL(".", location.href).href + "#" + room;
let S = null, players = {}, answers = {}, bets = {}, answersRef = null, answersKey = null;

new QRCode($("qr"), { text: LINK, width: 400, height: 400, colorDark: "#000000", colorLight: "#ffffff" });

// The whole game state is saved on every change, so refreshing the TV picks up where it was.
function save(changes) {
  S = { ...S, ...changes };
  root.child("state").set(JSON.parse(JSON.stringify(S))).catch(dbError);
  follow(); render();
}
const playable = () => CATEGORIES.flatMap((c, i) => c.clues.map((x, r) => x && `${i}-${r}`)).filter(Boolean);
function freshState() {
  const keys = playable(), first = keys[Math.floor(Math.random() * keys.length)];
  const others = keys.filter(k => k[0] !== first[0]);
  return { game: "g" + Date.now(), phase: "lobby", scores: {}, used: {}, doubles: [first, others[Math.floor(Math.random() * others.length)]] };
}
function newGame() {
  Music.stop(); players = {}; answers = {}; bets = {};
  S = freshState();
  root.set({ state: S }).catch(dbError);
  follow(); render();
}
root.child("state").once("value").then(s => { S = s.val(); S ? (follow(), render()) : newGame(); }).catch(dbError);
root.child("players").on("value", s => { players = s.val() || {}; render(); }, dbError);
root.child("bets").on("value", s => { bets = s.val() || {}; render(); }, dbError);
function follow() {
  const k = (S.cur && S.cur.key) || null;
  if (k === answersKey) return;
  if (answersRef) answersRef.off();
  answersKey = k; answersRef = null; answers = {};
  if (k) { answersRef = root.child("answers/" + k); answersRef.on("value", s => { answers = s.val() || {}; render(); }, dbError); }
}

const currentClue = () => S.cur.final ? FINAL : CATEGORIES[S.cur.c].clues[S.cur.r];

async function openClue(c, r) {
  const clue = CATEGORIES[c].clues[r], id = `${c}-${r}`, double = S.doubles.includes(id);
  const key = `${S.game}-${id}-${Date.now()}`;
  const cur = { key, c, r, cat: CATEGORIES[c].name, text: clue.q, value: VALUES[r] * (double ? 2 : 1), double };
  if (!clue.song) { cur.openedAt = serverNow(); cur.deadline = cur.openedAt + SECONDS * 1000; }
  $("song-msg").textContent = "";
  save({ phase: "clue", cur });
  if (clue.song) await startSong(clue.song, key);
}
// Music clues start the timer once the clip is actually playing.
async function startSong(song, key) {
  let failed = false;
  try { await Music.play(song); } catch (e) { console.error(e); failed = true; }
  if (!S.cur || S.cur.key !== key || S.phase !== "clue") return Music.stop();
  if (failed) $("song-msg").textContent = "The clip didn't load. Play the song from your phone.";
  const now = serverNow();
  save({ cur: { ...S.cur, openedAt: now, deadline: now + SECONDS * 1000 } });
}
function lock() {
  if (S.phase !== "clue") return;
  Music.stop();
  save({ phase: "answers", subs: Core.collect(answers, players, currentClue(), S.cur.openedAt || serverNow()), base: S.scores || {} });
}
function grade(subs) {
  const base = S.base || {};
  const r = S.cur.final ? Core.scoreFinal(base, subs, bets) : Core.score(base, subs, S.cur.value);
  const changes = { phase: "result", subs, scores: r.scores, delta: r.delta, cur: { ...S.cur, answer: currentClue().a } };
  if (!S.cur.final) { changes.winner = r.winner; changes.used = { ...S.used, [`${S.cur.c}-${S.cur.r}`]: true }; }
  save(changes);
}
function toBoard() { save({ phase: "board", picker: S.winner || S.picker || null, cur: null, subs: null, delta: null, base: null, winner: null }); }
function startBets() { save({ phase: "bet", cur: { final: true, cat: FINAL.category } }); }
function openFinal() {
  const now = serverNow();
  save({ phase: "clue", cur: { final: true, key: `${S.game}-final`, cat: FINAL.category, text: FINAL.q, openedAt: now, deadline: now + FINAL_SECONDS * 1000 } });
}
const anyLeft = () => playable().some(k => !(S.used || {})[k]);
const ranked = () => Object.keys(players).map(id => ({ id, name: players[id].name, score: (S.scores || {})[id] || 0 })).sort((a, b) => b.score - a.score);

function buttons(next, alt) {
  for (const [id, b] of [["next", next], ["alt", alt]]) { $(id).hidden = !b; if (b) { $(id).textContent = b[0]; $(id).onclick = b[1]; } }
}
function render() {
  if (!S) return;
  const ids = Object.keys(players), used = S.used || {}, c = S.cur || {};
  drawScores();
  switch (S.phase) {
    case "lobby":
      $("joined").textContent = ids.length ? `${ids.length} ${ids.length === 1 ? "player" : "players"} in` : "Nobody has joined yet.";
      $("lobby-names").replaceChildren(...ids.map(id => { const b = el("button", "", players[id].name); b.title = "Remove"; b.onclick = () => confirm(`Remove ${players[id].name}?`) && root.child("players/" + id).remove(); return b; }));
      $("start").disabled = !ids.length; buttons(); return show("h-lobby");
    case "board":
      $("board").replaceChildren(...CATEGORIES.map(x => el("div", "cat deco", x.name)),
        ...VALUES.flatMap((v, r) => CATEGORIES.map((x, i) => {
          const done = used[`${i}-${r}`], b = el("button", done ? "used" : x.clues[r] ? "" : "soon", done ? "" : x.clues[r] ? Core.money(v) : "Coming soon");
          b.disabled = done || !x.clues[r]; b.onclick = () => openClue(i, r); return b;
        })));
      buttons(anyLeft() ? null : ["Go to the final round", startBets], anyLeft() ? ["Skip to the final round", () => confirm("Skip the rest of the board?") && startBets()] : ["New game", askNew]);
      return show("h-board");
    case "clue": {
      const n = Object.keys(answers).filter(id => players[id]).length;
      $("c-cat").textContent = c.final ? c.cat : `${c.cat}, ${Core.money(c.value)}`;
      $("c-double").hidden = !c.double; $("c-text").textContent = c.text;
      $("c-song").hidden = c.final || !currentClue().song;
      $("c-count").textContent = `${n} of ${ids.length} answered`;
      buttons(["Show answers", lock], c.final ? null : ["Cancel this clue", () => { Music.stop(); toBoard(); }]);
      return show("h-clue");
    }
    case "answers": case "result": {
      const done = S.phase === "result", subs = S.subs || [];
      $("a-cat").textContent = c.cat; $("a-text").textContent = c.text;
      $("a-correct").hidden = !done; $("a-correct").textContent = c.answer || ""; $("a-hint").hidden = !done || !subs.length;
      $("a-list").replaceChildren(...subs.map((s, i) => {
        const d = (S.delta || {})[s.id] || 0;
        const b = el("button", done ? (s.ok ? "right" : "wrong") + (S.winner === s.id && !c.final ? " winner" : "") : "");
        b.append(el("span", "", s.name), el("span", done ? (d > 0 ? "good" : d < 0 ? "bad" : "") : "", done ? (d > 0 ? "+" : "") + Core.money(d) : (s.ms / 1000).toFixed(1) + "s"), el("span", "said", s.text));
        b.disabled = !done; b.onclick = () => grade(subs.map((x, j) => j === i ? { ...x, ok: !x.ok } : x));
        return b;
      }), ...(subs.length ? [] : [el("p", "", "Nobody answered this one.")]));
      buttons(!done ? ["Show the correct answer", () => grade(subs)] : c.final ? ["Crown the winner", () => save({ phase: "end" })] : ["Back to the board", toBoard]);
      return show("h-answers");
    }
    case "bet":
      $("b-cat").textContent = `The category is ${c.cat}.`;
      $("b-count").textContent = `${ids.filter(id => bets[id] != null).length} of ${ids.length} bets are in`;
      buttons(["Show the final clue", openFinal], ["Back to the board", toBoard]); return show("h-bet");
    case "end": {
      const list = ranked(), top = list.filter(p => p.score === list[0].score).map(p => p.name);
      $("e-title").textContent = top.length > 1 ? `${top.join(" and ")} tie!` : `${top[0] || "Nobody"} wins!`;
      $("e-list").replaceChildren(...list.map(p => { const d = el("div", "", p.name); d.append(el("b", "", Core.money(p.score))); return d; }));
      buttons(["New game", askNew]); return show("h-end");
    }
  }
}
const askNew = () => confirm("Start over? This clears all players and scores.") && newGame();
function drawScores() {
  $("scores").replaceChildren(...(S.phase === "lobby" || S.phase === "end" ? [] : ranked()).map(p => {
    const b = el("button", S.phase === "board" && S.picker === p.id ? "picking" : "", p.name);
    b.append(el("b", p.score < 0 ? "bad" : "", Core.money(p.score))); b.title = "Change score";
    b.onclick = () => {
      if (S.phase !== "board") return alert("You can change scores from the board.");
      const v = prompt(`New score for ${p.name}`, p.score);
      if (v != null && v.trim() && Number.isFinite(Number(v))) save({ scores: { ...S.scores, [p.id]: Math.round(Number(v)) } });
    };
    return b;
  }));
}
$("start").onclick = () => { const ids = Object.keys(players); save({ phase: "board", picker: ids[Math.floor(Math.random() * ids.length)] }); };
$("replay").onclick = () => Music.replay().catch(() => {});
$("sound").onclick = async () => {
  const songs = CATEGORIES.flatMap(x => x.clues).filter(x => x && x.song).map(x => x.song);
  $("sound-status").textContent = "Checking…";
  const played = await Music.play({ artist: "ABBA", track: "Happy New Year" }).then(() => true, () => false);
  const ready = (await Promise.allSettled(songs.map(Music.find))).filter(r => r.status === "fulfilled").length;
  $("sound-status").textContent = `${played ? "You should hear ABBA now." : "The test clip didn't play."} ${ready} of ${songs.length} song clips are ready.`;
  setTimeout(() => { if (S.phase === "lobby") Music.stop(); }, 8000);
};
const pad = n => String(n).padStart(2, "0");
setInterval(() => {
  const left = Math.floor((new Date(2027, 0, 1) - Date.now()) / 1000);
  $("midnight").textContent = left <= 0 ? "Happy New Year!" : `${Math.floor(left / 3600)}:${pad(Math.floor(left / 60) % 60)}:${pad(left % 60)} to midnight`;
  if (!S || S.phase !== "clue") return;
  const total = (S.cur.final ? FINAL_SECONDS : SECONDS) * 1000, ms = S.cur.deadline ? S.cur.deadline - serverNow() : total;
  const y = Math.min(1, Math.max(0, 1 - ms / total));
  for (const id of ["ball", "secs"]) $(id).style.top = `calc(${y} * (100% - 5em))`;
  $("secs").replaceChildren(el("span", "", S.cur.deadline ? Math.max(0, Math.ceil(ms / 1000)) : "♪"));
  if (S.cur.deadline && ms <= 0) lock();
}, 100);
