let pid = store.get("nyeId");
if (!pid) { pid = "p" + Math.random().toString(36).slice(2, 12); store.set("nyeId", pid); }
$("name").value = store.get("nyeName") || "";

let S = null, players = {}, stateReady = false, playersReady = false;
let myAnswer = null, myBet = null, answerRef = null, answerKey = null, betRef = null, betGame = null;

root.child("state").on("value", s => { S = s.val(); stateReady = true; watchMine(); render(); }, dbError);
root.child("players").on("value", s => { players = s.val() || {}; playersReady = true; render(); }, dbError);

// Follow only my own answer and bet, so a refresh can't give a second guess.
function watchMine() {
  const key = S && S.cur && S.cur.key;
  if (key !== answerKey) {
    if (answerRef) answerRef.off();
    answerKey = key; answerRef = null; myAnswer = null; $("answer").value = "";
    if (key) { answerRef = root.child(`answers/${key}/${pid}`); answerRef.on("value", s => { myAnswer = s.val(); render(); }, dbError); }
  }
  const game = S && S.game;
  if (game !== betGame) {
    if (betRef) betRef.off();
    betGame = game; betRef = null; myBet = null; $("bet").value = "";
    if (game) { betRef = root.child(`bets/${pid}`); betRef.on("value", s => { myBet = s.val(); render(); }, dbError); }
  }
}
const nameOf = id => (players[id] || {}).name || "Someone";
function wait(title, text) { $("wait-title").textContent = title; $("wait-text").textContent = text; show("p-wait"); }

if (!room) wait("Scan the code on the TV", "Point your phone's camera at the TV to join the game.");

function render() {
  if (!stateReady || !playersReady) return;
  const me = players[pid];
  $("me").hidden = !me;
  if (!S) return wait("Almost time", "The game hasn't been opened on the TV yet. This page will update by itself.");
  if (!me) return show("p-join");
  const score = (S.scores || {})[pid] || 0;
  $("me-name").textContent = me.name; $("me-score").textContent = Core.money(score);
  const c = S.cur || {};
  switch (S.phase) {
    case "lobby": return wait("You're in", "Watch the TV. The game starts once everyone has joined.");
    case "board": return S.picker === pid ? wait("Your pick", "Call out a category and a dollar amount.") : wait("Eyes on the TV", S.picker ? `${nameOf(S.picker)} is picking the next clue.` : "The next clue is coming up.");
    case "double": return wait("Double Jeopardy!", `This clue is worth ${Core.money(c.value)}. Get it wrong and you lose that much.`);
    case "drink": return wait("Drink break", S.splash);
    case "clue":
      if (myAnswer) return wait("Answer sent", `You said "${myAnswer.text}".`);
      $("clue-cat").textContent = c.final ? c.cat : `${c.cat}, ${Core.money(c.value)}`;
      $("clue-text").textContent = c.text;
      if (!$("p-clue").classList.contains("active")) { show("p-clue"); $("answer").focus(); }
      return;
    case "answers": return wait("Time's up", "Everyone's answers are on the TV.");
    case "result": {
      const sub = (S.subs || []).find(s => s.id === pid), d = (S.delta || {})[pid] || 0, sips = ((S.drink || {}).sips || {})[pid];
      $("res-delta").textContent = d > 0 ? "+" + Core.money(d) : d < 0 ? Core.money(d) : sub && sub.ok ? "Right, but not first" : "No change";
      $("res-delta").className = "big " + (d > 0 ? "good" : d < 0 ? "bad" : "");
      $("res-text").textContent = `The answer was ${c.answer}.` + (sips ? ` Take ${sips === 2 ? "two sips" : "a sip"}.` : S.winner === pid ? " Check the TV for your reward." : "");
      return show("p-result");
    }
    case "bet":
      if (myBet != null) return wait("Bet locked", `You bet ${Core.money(myBet)}.`);
      $("bet-cat").textContent = c.cat; $("bet-max").textContent = Core.money(Core.maxBet(score)); $("bet").max = Core.maxBet(score);
      return show("p-bet");
    case "end": {
      const place = Object.keys(players).filter(id => ((S.scores || {})[id] || 0) > score).length + 1;
      return wait(place === 1 ? "You won!" : `You finished #${place}`, `Final score: ${Core.money(score)}. Happy New Year!`);
    }
  }
}
setInterval(() => {
  if (S && S.phase === "clue") $("time").textContent = S.cur.deadline ? Math.max(0, Math.ceil((S.cur.deadline - serverNow()) / 1000)) : "Listen up";
}, 200);

$("join-form").onsubmit = e => {
  e.preventDefault();
  const name = $("name").value.trim(); if (!name) return;
  if (Object.entries(players).some(([id, p]) => id !== pid && p.name.toLowerCase() === name.toLowerCase()))
    return void ($("join-err").textContent = "That name is taken. Add an initial.");
  $("join-err").textContent = ""; store.set("nyeName", name);
  root.child(`players/${pid}`).set({ name, joinedAt: NOW }).catch(dbError);
};
$("answer-form").onsubmit = e => {
  e.preventDefault();
  const text = $("answer").value.trim();
  if (!text || myAnswer || !S || S.phase !== "clue") return;
  answerRef.set({ text, at: NOW }).catch(dbError); $("answer").blur();
};
$("bet-form").onsubmit = e => {
  e.preventDefault();
  if (!S || S.phase !== "bet") return;
  betRef.set(Core.cleanBet($("bet").value, (S.scores || {})[pid])).catch(dbError);
};
