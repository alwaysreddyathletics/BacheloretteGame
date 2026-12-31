const SECONDS = 30, FINAL_SECONDS = 45;
const LINK = new URL(".", location.href).href + "#" + room;
let S = null, players = {}, answers = {}, bets = {}, answersRef = null, answersKey = null;

$("board").style.setProperty("--cols", CATEGORIES.length);
new QRCode($("qr"), { text: LINK, width: 400, height: 400, colorDark: "#000000", colorLight: "#ffffff" });

// The whole game state is saved on every change, so refreshing the TV picks up where it was.
function save(changes) {
  S = { ...S, ...changes };
  root.child("state").set(JSON.parse(JSON.stringify(S))).catch(dbError);
  follow(); render();
}
const playable = () => CATEGORIES.flatMap((c, i) => c.clues.map((x, r) => x && `${i}-${r}`)).filter(Boolean);
// Double Jeopardy only hides behind the harder squares, in two different categories.
function freshState() {
  const keys = playable().filter(k => VALUES[k.split("-")[1]] >= 800), first = keys[Math.floor(Math.random() * keys.length)];
  const others = keys.filter(k => k[0] !== first[0]);
  return { game: "g" + Date.now(), phase: "lobby", scores: {}, used: {}, doubles: [first, others[Math.floor(Math.random() * others.length)]] };
}
function newGame() {
  Music.stop(); Sound.stopTheme(); players = {}; answers = {}; bets = {};
  S = freshState();
  root.set({ state: S }).catch(dbError);
  follow(); render();
}
Promise.all([root.child("state").once("value"), groupReady]).then(([s, unlocked]) => { $("group-status").textContent = unlocked ? "The Group Chat is unlocked." : "The Group Chat is locked. Open the private host link to add it."; S = s.val(); S ? (follow(), render()) : newGame(); }).catch(dbError);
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

function pickClue(c, r) {
  if (!S.doubles.includes(`${c}-${r}`)) return openClue(c, r);
  save({ phase: "double", cur: { c, r, cat: CATEGORIES[c].name, value: VALUES[r] * 2, double: true } });
}
async function openClue(c, r) {
  const clue = CATEGORIES[c].clues[r], id = `${c}-${r}`, double = S.doubles.includes(id);
  const key = `${S.game}-${id}-${Date.now()}`;
  const cur = { key, c, r, cat: CATEGORIES[c].name, text: clue.q, value: VALUES[r] * (double ? 2 : 1), double };
  if (!clue.song) { cur.openedAt = serverNow(); cur.deadline = cur.openedAt + SECONDS * 1000; }
  $("song-msg").textContent = "";
  save({ phase: "clue", cur });
  if (clue.song) await startSong(clue.song, key); else Sound.startTheme();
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
  Music.stop(); Sound.stopTheme();
  Sound.fx[S.cur.deadline && serverNow() >= S.cur.deadline ? "timeup" : "lock"]();
  save({ phase: "answers", subs: Core.collect(answers, players, currentClue(), S.cur.openedAt || serverNow()), base: S.scores || {} });
}
function grade(subs) {
  const base = S.base || {};
  const r = S.cur.final ? Core.scoreFinal(base, subs, bets) : Core.score(base, subs, S.cur.value);
  const changes = { phase: "result", subs, scores: r.scores, delta: r.delta, drink: Core.drinks(subs, players, { winner: r.winner, double: S.cur.double, final: S.cur.final, turn: Object.keys(S.used || {}).length }), cur: { ...S.cur, answer: currentClue().a } };
  if (!S.cur.final) { changes.winner = r.winner; changes.used = { ...S.used, [`${S.cur.c}-${S.cur.r}`]: true }; }
  save(changes);
}
// After every sixth clue there's a drink break before the board comes back.
function afterClue() {
  const n = Object.keys(S.used || {}).length;
  if (n % 6 || !DRINK_BREAKS[n / 6 - 1]) return toBoard();
  save({ phase: "drink", picker: S.winner || S.picker || null, cur: null, winner: null, splash: DRINK_BREAKS[n / 6 - 1] });
}
function toBoard() { Music.stop(); Sound.stopTheme(); save({ phase: "board", splash: null, drink: null, picker: S.winner || S.picker || null, cur: null, subs: null, delta: null, base: null, winner: null }); }
function startBets() { save({ phase: "bet", cur: { final: true, cat: FINAL.category } }); }
function openFinal() {
  const now = serverNow();
  save({ phase: "clue", cur: { final: true, key: `${S.game}-final`, cat: FINAL.category, text: FINAL.q, openedAt: now, deadline: now + FINAL_SECONDS * 1000 } });
  Sound.startTheme();
}
const anyLeft = () => playable().some(k => !(S.used || {})[k]);
const ranked = () => Object.keys(players).map(id => ({ id, name: players[id].name, score: (S.scores || {})[id] || 0 })).sort((a, b) => b.score - a.score);

function buttons(next, alt) {
  for (const [id, b] of [["next", next], ["alt", alt]]) { $(id).hidden = !b; if (b) { $(id).textContent = b[0]; $(id).onclick = b[1]; } }
}
function render() {
  if (!S) return;
  const ids = Object.keys(players), used = S.used || {}, c = S.cur || {};
  drawScores(); cue(ids.length);
  const left = S.doubles.filter(k => !used[k]).length;
  $("doubles").textContent = S.phase !== "board" ? "" : left ? `${left} hidden Double Jeopardy ${left === 1 ? "square" : "squares"} left` : "";
  switch (S.phase) {
    case "double": case "drink": {
      const dbl = S.phase === "double";
      $("h-splash").classList.toggle("double", dbl);
      $("s-title").textContent = dbl ? "Double Jeopardy!" : "Drink break";
      $("s-text").textContent = dbl ? `This clue is worth ${Core.money(c.value)}. Get it wrong and you lose that much, plus take two sips.` : S.splash;
      buttons(dbl ? ["Show the clue", () => openClue(c.c, c.r)] : ["Back to the board", toBoard]);
      return show("h-splash");
    }
    case "lobby":
      $("joined").textContent = ids.length ? `${ids.length} ${ids.length === 1 ? "player" : "players"} in` : "Nobody has joined yet.";
      $("lobby-names").replaceChildren(...ids.map(id => { const b = el("button", "", players[id].name); b.title = "Remove"; b.onclick = () => confirm(`Remove ${players[id].name}?`) && root.child("players/" + id).remove(); return b; }));
      $("start").disabled = !ids.length; buttons(); return show("h-lobby");
    case "board":
      $("board").replaceChildren(...CATEGORIES.map(x => el("div", "cat deco", x.name)),
        ...VALUES.flatMap((v, r) => CATEGORIES.map((x, i) => {
          const done = used[`${i}-${r}`], b = el("button", done ? "used" : x.clues[r] ? "" : "soon", done ? "" : x.clues[r] ? Core.money(v) : "Coming soon");
          b.disabled = done || !x.clues[r]; b.onclick = () => pickClue(i, r); return b;
        })));
      buttons(anyLeft() ? null : ["Go to the final round", startBets], anyLeft() ? ["Skip to the final round", () => confirm("Skip the rest of the board?") && startBets()] : ["New game", askNew]);
      return show("h-board");
    case "clue": {
      const n = Object.keys(answers).filter(id => players[id]).length;
      $("c-cat").textContent = c.final ? c.cat : `${c.cat}, ${Core.money(c.value)}`;
      $("c-double").hidden = !c.double; $("c-text").textContent = c.text; drawPhoto($("c-photo"), currentClue(), false);
      $("c-song").hidden = c.final || !currentClue().song;
      $("c-count").textContent = `${n} of ${ids.length} answered`;
      buttons(["Show answers", lock], c.final ? null : ["Cancel this clue", toBoard]);
      return show("h-clue");
    }
    case "answers": case "result": {
      const done = S.phase === "result", subs = S.subs || [];
      drawPhoto($("a-photo"), currentClue(), done);
      $("a-cat").textContent = c.cat; $("a-text").textContent = c.text;
      $("a-text").hidden = done; $("a-drink").hidden = !done; $("a-drink").textContent = (S.drink || {}).text || "";
      $("a-correct").hidden = !done; $("a-correct").textContent = c.answer || ""; $("a-hint").hidden = !done || !subs.length;
      $("a-list").classList.toggle("many", subs.length > 9);
      $("a-list").replaceChildren(...subs.map((s, i) => {
        const d = (S.delta || {})[s.id] || 0;
        const b = el("button", done ? (s.ok ? "right" : "wrong") + (S.winner === s.id && !c.final ? " winner" : "") : "");
        b.append(el("span", "", s.name), el("span", done ? (d > 0 ? "good" : d < 0 ? "bad" : "") : "", done ? (d > 0 ? "+" : "") + Core.money(d) : (s.ms / 1000).toFixed(1) + "s"), el("span", "said", s.text));
        b.disabled = !done; b.onclick = () => grade(subs.map((x, j) => j === i ? { ...x, ok: !x.ok } : x));
        return b;
      }), ...(subs.length ? [] : [el("p", "", "Nobody answered this one.")]));
      buttons(!done ? ["Show the correct answer", () => grade(subs)] : c.final ? ["Crown the winner", () => save({ phase: "end" })] : ["Back to the board", afterClue]);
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
// Plays one sound when the screen changes, someone joins or an answer comes in.
let heard = null;
function cue(joined) {
  const now = { phase: S.phase, joined, answers: Object.keys(answers).length }, was = heard;
  heard = now;
  if (!was) return;
  const fx = Sound.fx;
  if (was.phase !== now.phase) {
    if (now.phase === "board" && was.phase === "lobby") fx.board();
    else if (now.phase === "clue") fx.open();
    else if (now.phase === "result") fx[(S.subs || []).some(s => s.ok) ? "right" : "nobody"]();
    else if (now.phase === "end") fx.win();
    else if (["double", "drink", "bet"].includes(now.phase)) fx[now.phase]();
  } else if (now.phase === "lobby" && now.joined > was.joined) fx.join();
  else if (now.phase === "clue" && now.answers > was.answers) fx.answer();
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
  const theme = await Sound.checkTheme();
  $("sound-status").textContent = `${played ? "You should hear ABBA now." : "The test clip didn't play."} ${ready} of ${songs.length} song clips are ready. ${theme ? "The Jeopardy music is ready." : "The Jeopardy music didn't load, so a simple tune will play."}`;
  setTimeout(() => { if (S.phase === "lobby") Music.stop(); }, 8000);
};
const drawMute = () => { $("mute").textContent = Sound.muted ? "Turn sound on" : "Turn sound off"; };
$("mute").onclick = () => { Sound.toggle(); drawMute(); };
Music.mute(Sound.muted); drawMute();
let lastTick = null;
const pad = n => String(n).padStart(2, "0");
setInterval(() => {
  const left = Math.floor((new Date(2027, 0, 1) - Date.now()) / 1000);
  $("midnight").textContent = left <= 0 ? "Happy New Year!" : `${Math.floor(left / 3600)}:${pad(Math.floor(left / 60) % 60)}:${pad(left % 60)} to midnight`;
  if (!S || S.phase !== "clue") return;
  const total = (S.cur.final ? FINAL_SECONDS : SECONDS) * 1000, ms = S.cur.deadline ? S.cur.deadline - serverNow() : total;
  const y = Math.min(1, Math.max(0, 1 - ms / total));
  for (const id of ["ball", "secs"]) $(id).style.top = `calc(${y} * (100% - 5em))`;
  $("secs").replaceChildren(el("span", "", S.cur.deadline ? Math.max(0, Math.ceil(ms / 1000)) : "♪"));
  const sec = Math.ceil(ms / 1000);
  if (S.cur.deadline && sec !== lastTick) { lastTick = sec; if (sec > 0 && sec <= 5) Sound.fx.tick(); }
  if (S.cur.deadline && ms <= 0) lock();
}, 100);
