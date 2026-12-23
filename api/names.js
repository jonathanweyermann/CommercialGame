// Tidies a player name. Returns '' when nothing is left and null when it is not allowed. Used by the scoreboard and the town.
const BLOCKED = /(fuck|nigg|fagg|hitler|asshole)|\b(shit|cunt|kike|spic\b|chink|retard|rape|rapist|whore|slut|nazi|penis|vagina|pussy|dick\b|cock\b|bitch)/;
function cleanName(s) {
  const n = String(s || "").normalize("NFC").replace(/[^\p{L}\p{N} _.'!-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 16).trim();
  const plain = n.toLowerCase().replace(/[0134578@$!]/g, c => ({ 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", 8: "b", "@": "a", $: "s", "!": "i" })[c]);
  return !n ? "" : BLOCKED.test(plain) || BLOCKED.test(plain.replace(/[ _.'-]/g, "")) ? null : n;
}
module.exports = { cleanName };
