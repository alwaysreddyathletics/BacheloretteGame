// Answer matching and scoring. No page code, so it can be tested on its own.
const Core = (() => {
  const NUMBERS = { one: "1", two: "2", three: "3", four: "4", five: "5", ii: "2", iii: "3", wwi: "ww1", wwii: "ww2" };
  function normalize(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/&/g, " and ").replace(/['’‘`.]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim()
      .replace(/^(what|who|where|when)( is| are| was| were|s) /, "").replace(/^(the|a|an) /, "")
      .replace(/\bwar i$/, "war 1").split(" ").map(w => NUMBERS[w] || w).join(" ");
  }
  function distance(a, b) {
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= b.length; j++)
        next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      row = next;
    }
    return row[b.length];
  }
  function matches(guess, target) {
    const g = normalize(guess), t = normalize(target);
    if (!g) return false;
    if (g === t) return true;
    if ((g.match(/\d+/g) || []).join() !== (t.match(/\d+/g) || []).join()) return false; // numbers must be exact
    const x = g.replace(/ /g, ""), y = t.replace(/ /g, "");
    const slack = y.length < 5 ? 0 : y.length < 8 ? 1 : y.length < 13 ? 2 : 3;
    return distance(x, y) <= slack;
  }
  const isCorrect = (guess, clue) => [clue.a, ...(clue.ok || [])].some(t => matches(guess, t));

  // answers: { playerId: { text, at } }  ->  fastest first
  function collect(answers, players, clue, openedAt) {
    return Object.entries(answers || {}).filter(([id]) => players[id])
      .map(([id, x]) => ({ id, name: players[id].name, text: x.text, at: x.at, ms: Math.max(0, x.at - openedAt), ok: isCorrect(x.text, clue) }))
      .sort((p, q) => p.at - q.at);
  }
  // Fastest correct wins the value, wrong answers lose it, slower correct answers get 0.
  function score(base, subs, value) {
    const scores = { ...base }, delta = {};
    let winner = null;
    for (const s of subs) {
      let d = 0;
      if (!s.ok) d = -value;
      else if (!winner) { winner = s.id; d = value; }
      delta[s.id] = d;
      scores[s.id] = (scores[s.id] || 0) + d;
    }
    return { scores, delta, winner };
  }
  const maxBet = score => Math.max(score || 0, 1000);
  const cleanBet = (bet, score) => Math.min(maxBet(score), Math.max(0, Math.floor(Number(bet)) || 0));
  // Final round: every correct answer wins its own bet. A bet with no answer loses.
  function scoreFinal(base, subs, bets) {
    const scores = { ...base }, delta = {}, right = {};
    subs.forEach(s => { right[s.id] = s.ok; });
    for (const id of new Set([...Object.keys(bets || {}), ...Object.keys(right)])) {
      const bet = cleanBet((bets || {})[id], base[id]);
      delta[id] = right[id] ? bet : -bet;
      scores[id] = (scores[id] || 0) + delta[id];
    }
    return { scores, delta };
  }
  // Who drinks after a clue. text goes on the TV, sips on each phone.
  function drinks(subs, players, { winner, double, final, turn }) {
    const sips = {}, wrong = subs.filter(s => !s.ok), n = double ? 2 : 1, amount = double ? "two sips" : "a sip";
    if (!subs.some(s => s.ok)) {
      Object.keys(players).forEach(id => { sips[id] = n; });
      return { text: `Nobody got it. Everyone takes ${amount}.`, sips };
    }
    wrong.forEach(s => { sips[s.id] = n; });
    const missed = wrong.length ? `Wrong answers take ${amount}.` : "";
    if (final || !winner) return { text: missed || "Everyone got it. Cheers!", sips };
    const name = (players[winner] || {}).name || "The winner";
    const treat = [`${name} picks someone to take a sip.`, `${name} picks two people to tap glasses and drink.`, `${name} takes a victory sip with a partner.`][turn % 3];
    return { text: [treat, missed].filter(Boolean).join(" "), sips };
  }
  const money = n => (n < 0 ? "-$" : "$") + Math.abs(n || 0).toLocaleString("en-US");
  return { normalize, isCorrect, collect, score, scoreFinal, drinks, maxBet, cleanBet, money };
})();
if (typeof module !== "undefined") module.exports = Core;
