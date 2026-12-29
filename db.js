// Firebase setup shared by the TV and the phones. Same project as the first game.
firebase.initializeApp(window.TEST_FIREBASE || {
  apiKey: "AIzaSyC764ibO9kNbgCQwzDun1v_98_F8okcUWg",
  authDomain: "bachelorette-game2026.firebaseapp.com",
  databaseURL: "https://bachelorette-game2026-default-rtdb.firebaseio.com",
  projectId: "bachelorette-game2026",
  storageBucket: "bachelorette-game2026.firebasestorage.app",
  messagingSenderId: "152027602257",
  appId: "1:152027602257:web:3ac4848dbc16725e414770"
});
const root = firebase.database().ref("game/nye");
const NOW = firebase.database.ServerValue.TIMESTAMP;
let clockOffset = 0;
firebase.database().ref(".info/serverTimeOffset").on("value", s => { clockOffset = s.val() || 0; });
const serverNow = () => Date.now() + clockOffset;
const $ = id => document.getElementById(id);
const show = id => document.querySelectorAll(".screen").forEach(s => s.classList.toggle("active", s.id === id));
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function banner(text) { $("banner").textContent = text; $("banner").hidden = !text; }
let refused = false;
function dbError(e) {
  console.error(e); refused = true;
  banner("The game database refused the connection. Its access rules need updating in Firebase (Realtime Database, Rules).");
}
let everConnected = false;
firebase.database().ref(".info/connected").on("value", s => {
  if (refused) return;
  if (s.val()) { everConnected = true; banner(""); }
  else if (everConnected) banner("Connection lost. Reconnecting…");
});
setTimeout(() => { if (!everConnected && !refused) banner("Can't reach the game yet. Check the Wi-Fi, then refresh."); }, 8000);
