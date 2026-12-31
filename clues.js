// Every question lives here. Only the TV page loads this file.
// q = what the TV shows, a = the answer shown, ok = other answers to accept.
// song = { artist, track } plays a preview clip on the TV.
const VALUES = [200, 400, 600, 800, 1000, 1200];
const CATEGORIES = [
  { name: "2016 Called", clues: [
    { q: "In the summer of 2016, this app had grown adults wandering through parks at midnight, trying to catch 'em all.", a: "Pokémon Go", ok: ["pokemon", "pokemongo"] },
    { q: "This Cincinnati Zoo gorilla became the biggest meme of the year.", a: "Harambe" },
    { q: "Everyone froze like statues while a camera moved through the room, usually to \"Black Beatles.\"", a: "The Mannequin Challenge", ok: ["mannequin"] },
    { q: "\"Damn, Daniel! Back at it again with the white ____!\"", a: "Vans", ok: ["van"] },
    { q: "In 2016, the internet voted to give a British research ship this ridiculous name.", a: "Boaty McBoatface", ok: ["boaty", "boat mcboatface", "boaty mcboat face"] },
    { q: "Beyoncé dropped this visual album in April 2016 and sent the internet hunting for \"Becky with the good hair.\"", a: "Lemonade" },
  ]},
  { name: "Now That's What I Call 2026", clues: [
    { q: "Name the artist.", a: "Taylor Swift", ok: ["taylor", "swift", "t swift", "tswift"], song: { artist: "Taylor Swift", track: "Opalite" } },
    { q: "Name the artist.", a: "Bruno Mars", ok: ["bruno"], song: { artist: "Bruno Mars", track: "I Just Might" } },
    { q: "It spent more weeks at #1 than any song in Hot 100 history. Name the song.", a: "Choosin' Texas", ok: ["choosing texas"], song: { artist: "Ella Langley", track: "Choosin' Texas" } },
    { q: "Name the artist.", a: "Bad Bunny", ok: ["benito"], song: { artist: "Bad Bunny", track: "DtMF" } },
    { q: "Name the artist.", a: "Olivia Dean", song: { artist: "Olivia Dean", track: "Man I Need" } },
    { q: "This one is Harry Styles. Name the song.", a: "Aperture", song: { artist: "Harry Styles", track: "Aperture" } },
  ]},
  { name: "Ball Don't Lie", clues: [
    { q: "This team won the 2026 NBA title, ending a 53-year drought.", a: "The New York Knicks", ok: ["knicks", "ny knicks", "new york"] },
    { q: "This country beat Argentina 1-0 in the 2026 World Cup final.", a: "Spain" },
    { q: "The Seahawks won Super Bowl LX by beating this team.", a: "The New England Patriots", ok: ["patriots", "pats", "new england"] },
    { q: "This team won its first World Series ever in 2026.", a: "The Milwaukee Brewers", ok: ["brewers", "milwaukee"] },
    { q: "She won Olympic gold for the U.S. in women's figure skating in 2026.", a: "Alysa Liu", ok: ["liu", "alyssa liu"] },
    { q: "He scored the overtime goal that beat Canada and won the U.S. its first men's hockey gold since 1980.", a: "Jack Hughes", ok: ["hughes"] },
  ]},
  { name: "Reel Talk", clues: [
    { q: "Miranda Priestly came back to the runway in this 2026 sequel. That's all.", a: "The Devil Wears Prada 2", ok: ["devil wears prada", "devil wears prada two"] },
    { q: "Tom Holland swung back in this 2026 blockbuster, one of the year's biggest movies.", a: "Spider-Man: Brand New Day", ok: ["spiderman", "spider man", "brand new day", "spiderman brand new day"] },
    { q: "Ryan Gosling teams up with a five-legged alien named Rocky to save the sun.", a: "Project Hail Mary", ok: ["hail mary"] },
    { q: "Jaafar Jackson plays his own uncle in this movie with a one-word title.", a: "Michael", ok: ["michael jackson"] },
    { q: "Robert Downey Jr. returned to Marvel in 2026, but not as Iron Man. Name the villain he plays.", a: "Doctor Doom", ok: ["dr doom", "doom", "victor von doom"] },
    { q: "In \"Toy Story 5,\" the toys are up against Lilypad, who is this kind of gadget.", a: "A tablet", ok: ["ipad", "tablet computer", "kids tablet", "smart tablet"] },
  ]},
  { name: "Dropping the Ball", clues: [
    { q: "Volunteers throw about 3,000 pounds of this over Times Square at midnight.", a: "Confetti" },
    { q: "He took over \"New Year's Rockin' Eve\" from Dick Clark.", a: "Ryan Seacrest", ok: ["seacrest"] },
    { q: "With no public bathrooms in the crowd, some people in Times Square famously wear these.", a: "Diapers", ok: ["diaper", "adult diapers", "depends"] },
    { q: "Times Square is named after this newspaper, whose owner started the ball drop.", a: "The New York Times", ok: ["ny times", "nyt", "times", "nytimes"] },
    { q: "The ball didn't drop in 1942 or 1943 because of this.", a: "World War II", ok: ["ww2", "wwii", "world war 2", "world war two", "second world war", "war", "blackout", "dimout"] },
    { q: "The very first ball drop was on December 31 of this year.", a: "1907" },
  ]},
  { name: "What in the World", clues: [
    { q: "The United States threw itself a birthday party on July 4, 2026. How old did it turn?", a: "250", ok: ["250 years", "250 years old", "250th", "two hundred fifty", "two hundred and fifty"] },
    { q: "In April 2026, four astronauts flew around this for the first time since 1972.", a: "The Moon" },
    { q: "He became the world's first trillionaire in June 2026, when SpaceX went public.", a: "Elon Musk", ok: ["elon", "musk"] },
    { q: "On August 12, 2026, crowds in Iceland and Spain put on special glasses to watch this.", a: "A total solar eclipse", ok: ["eclipse", "solar eclipse", "total eclipse", "eclipse of the sun"] },
    { q: "Dictionary.com's 2026 Word of the Year is this slang ending for going all in on something, as in \"looks____.\"", a: "Maxxing", ok: ["maxing", "looksmaxxing", "looksmaxing", "maxx", "max"] },
    { q: "Oxford's 2026 Word of the Year mashes up two words to describe junky AI-made political content.", a: "Slopaganda", ok: ["slop aganda", "sloppaganda"] },
  ]},
  // Private: the real clues and photos are encrypted in group.locked. Only the host link has the key.
  { name: "The Group Chat", clues: [null, null, null, null, null, null] },
];
const FINAL = { category: "New Year, Who Dis?", q: "January is named after this two-faced Roman god.", a: "Janus", ok: ["janis", "janice", "god janus"] };
// Shown full screen after every sixth clue.
const DRINK_BREAKS = [
  "Anyone wearing something sparkly takes a sip.",
  "Tap glasses with the person on your left, then you both take a sip.",
  "Last person to touch their nose takes a sip.",
  "Anyone who already broke a 2026 resolution takes a sip.",
  "Whoever is in last place picks two people to take a sip.",
  "Everyone born in the same month as someone else here takes a sip together.",
  "Whoever is in first place makes a toast. Everybody drinks.",
];
if (typeof module !== "undefined") module.exports = { VALUES, CATEGORIES, FINAL, DRINK_BREAKS };
