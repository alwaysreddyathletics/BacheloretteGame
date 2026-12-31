// Unlocks the private group category. The key comes from the host link (host.html#key) and is
// remembered in this browser. Without it, the category just says "Coming soon".
const groupReady = (async () => {
  const fromLink = location.hash.slice(1);
  if (fromLink) { store.set("nyeGroupKey", fromLink); history.replaceState(null, "", location.pathname); }
  const key = fromLink || store.get("nyeGroupKey");
  if (!key) return false;
  try {
    const r = await fetch("group.locked", { cache: "no-cache" }); if (!r.ok) throw new Error("status " + r.status);
    const b = new Uint8Array(await r.arrayBuffer());
    const k = await crypto.subtle.importKey("raw", unb64(key), "AES-GCM", false, ["decrypt"]);
    CATEGORIES.find(c => c.name === "The Group Chat").clues = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) }, k, b.slice(12))));
    return true;
  } catch (e) { console.warn("Group category stayed locked", e); return false; }
})();

// A photo that starts very zoomed in and pulls back to the whole picture.
function drawPhoto(box, clue, full) {
  if (!clue || !clue.photo) { box.hidden = true; box.replaceChildren(); box.shown = null; return; }
  box.hidden = false;
  if (box.shown !== clue) {
    box.shown = clue; box.classList.remove("full");
    const [x, y, w, h] = clue.crop, k = Math.max(1 / w, 1 / h), img = el("img");
    img.alt = ""; img.src = clue.photo; box.style.setProperty("--ratio", clue.size[0] / clue.size[1]);
    img.style.setProperty("--zoom", `scale(${k}) translate(${(0.5 - x - w / 2) * 100}%, ${(0.5 - y - h / 2) * 100}%)`);
    if (box.id === "c-photo") { // the clue screen shows only the zoomed part
      box.style.aspectRatio = (w * clue.size[0]) / (h * clue.size[1]);
      Object.assign(img.style, { width: 100 / w + "%", height: 100 / h + "%", left: -x / w * 100 + "%", top: -y / h * 100 + "%" });
    }
    box.replaceChildren(img); img.getBoundingClientRect(); // start from the zoomed view
  }
  box.classList.toggle("full", full);
}
