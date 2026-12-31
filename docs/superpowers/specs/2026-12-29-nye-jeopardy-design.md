# New Year's Eve Jeopardy: design and plan

**Why:** a party game for about 12 people in one room around a TV on Dec 31, 2026. Two hosts run it from the TV laptop and don't compete.

**Rules (agreed)**
- 7 categories x 6 clues, $200 to $1,200. "The Group Chat" is private: encrypted in `group.locked`, unlocked by the key in the host link (`group.js`).
- Everyone types an answer on their phone, one guess per clue, 30 seconds.
- When time runs out or the host presses "Show answers", phones lock and the TV shows everyone's answers. Then the correct answer is revealed.
- The fastest correct answer wins the money and picks next. Wrong answers lose it. Slower correct answers and blanks score 0.
- The game judges (typo tolerant). Tapping an answer after the reveal flips the call and rescores.
- Two hidden Double Jeopardy clues, each with a full-screen reveal.
- Drinking prompts after each clue, plus a drink break after every sixth clue. Any drink counts.
- The Jeopardy theme plays while people type (not on music clues), with sound effects and a mute button.
- A final round with secret bets can start at any time.
- Music clues play Deezer preview clips (Apple as backup) on the TV.

**Approaches:** game judges with host override (chosen: instant, still fixable); host judges everything (slow with 12 answers); buzzers (rejected: the fastest few take over).

**Files**
- `clues.js`: all questions. Loaded by the TV only.
- `game-core.js`: answer matching and scoring, no page code. Tests in `tests/`.
- `sound.js`: sound effects and thinking music.
- `relay.js`: links phones to the TV through public MQTT relays, encrypted with a key in the QR code. The TV owns the game and saves it in its browser. (Replaced Firebase on Dec 29: its rules refused access.)
- `vendor/`: the MQTT and QR code libraries (both MIT licensed).
- `host.html` (TV), `index.html` (phones), `jake-ellese/` (the old game).

**Behaviour to protect:** TV refresh mid-game resumes; phone refresh keeps the player; answers after the lock don't count; a failed song clip doesn't stop the game; a blank category doesn't stop the game; one relay can fail without stopping the game; a lost connection shows a visible message.
