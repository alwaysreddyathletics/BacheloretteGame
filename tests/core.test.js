const test = require("node:test"), assert = require("node:assert");
const C = require("../game-core.js"), { CATEGORIES, FINAL, VALUES } = require("../clues.js");
const find = a => CATEGORIES.flatMap(c => c.clues).find(x => x && x.a === a);
test("board is 6x6 and every clue accepts its own answers", () => {
  assert.equal(CATEGORIES.length, 6);
  for (const c of CATEGORIES) { assert.equal(c.clues.length, VALUES.length);
    for (const x of c.clues.filter(Boolean)) for (const t of [x.a, ...(x.ok || [])]) assert.ok(C.isCorrect(t, x), t); }
  assert.ok(C.isCorrect("Janus", FINAL));
});
test("no clue accepts another clue's main answer", () => {
  const all = CATEGORIES.flatMap(c => c.clues).filter(Boolean);
  for (const x of all) for (const y of all) if (x !== y) assert.ok(!C.isCorrect(x.a, y), `${x.a} / ${y.a}`);
});
test("forgives typos, accents, articles and Jeopardy phrasing", () => {
  assert.ok(C.isCorrect("what is pokemon go?", find("Pokémon Go")));
  assert.ok(C.isCorrect("Harambee", find("Harambe")));
  assert.ok(C.isCorrect("choosin texas", find("Choosin' Texas")));
  assert.ok(C.isCorrect("mannequin chalenge", find("The Mannequin Challenge")));
  assert.ok(C.isCorrect("Who is Jack Huges", find("Jack Hughes")));
});
test("rejects wrong, blank and near-miss numbers", () => {
  assert.ok(!C.isCorrect("1908", find("1907")));
  assert.ok(!C.isCorrect("world war 1", find("World War II")));
  assert.ok(!C.isCorrect("world war i", find("World War II")));
  assert.ok(!C.isCorrect("the devil wears prada 3", find("The Devil Wears Prada 2")));
  assert.ok(!C.isCorrect("  ", find("Spain")));
  assert.ok(!C.isCorrect("!!!", find("Spain")));
});
test("fastest correct wins, wrong loses, slower correct gets 0", () => {
  const players = { a: { name: "A" }, b: { name: "B" }, c: { name: "C" } };
  const subs = C.collect({ a: { text: "france", at: 100 }, b: { text: "spain", at: 300 }, c: { text: "Spain", at: 200 }, gone: { text: "spain", at: 1 } }, players, find("Spain"), 50);
  assert.deepEqual(subs.map(s => s.id), ["a", "c", "b"]);
  const r = C.score({ b: 500 }, subs, 400);
  assert.deepEqual(r.scores, { a: -400, b: 500, c: 400 }); assert.equal(r.winner, "c");
  subs[0].ok = true;
  assert.deepEqual(C.score({ b: 500 }, subs, 400).scores, { a: 400, b: 500, c: 0 });
});
test("final bets are capped and scored individually", () => {
  assert.equal(C.cleanBet(99999, 2000), 2000); assert.equal(C.cleanBet(5000, -300), 1000); assert.equal(C.cleanBet("x", 1), 0);
  const r = C.scoreFinal({ a: 2000, b: 3000, c: 10 }, [{ id: "a", ok: true }, { id: "b", ok: false }], { a: 2000, b: 500, c: 300 });
  assert.deepEqual(r.scores, { a: 4000, b: 2500, c: -290 });
});
test("drinks: wrong answers sip, nobody right means everyone, doubles are two sips", () => {
  const P = { a: { name: "A" }, b: { name: "B" }, c: { name: "C" } }, x = { id: "a", ok: false }, y = { id: "b", ok: true };
  assert.deepEqual(C.drinks([x, y], P, { winner: "b", turn: 0 }), { text: "B picks someone to take a sip. Wrong answers take a sip.", sips: { a: 1 } });
  assert.deepEqual(C.drinks([x], P, { double: true, turn: 0 }), { text: "Nobody got it. Everyone takes two sips.", sips: { a: 2, b: 2, c: 2 } });
  assert.equal(C.drinks([y], P, { final: true, turn: 1 }).text, "Everyone got it. Cheers!");
});
