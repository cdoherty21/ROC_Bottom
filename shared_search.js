// ROC Bottom shared-world search: the same words, synonyms and ranking as world_shared.search (Python).
// Dependency-free so Node tests can compare both (tests/test_shared_search.mjs, tests/test_shared_world.py).
export const ABBREVIATIONS = {e: 'east', w: 'west', n: 'north', s: 'south', st: 'street', ave: 'avenue', av: 'avenue', blvd: 'boulevard',
  pl: 'place', rd: 'road', dr: 'drive', sq: 'square', ct: 'court', pkwy: 'parkway', ln: 'lane', hwy: 'highway'};
export const SYNONYMS = {lamp: ['light', 'streetlight', 'lamppost'], light: ['lamp'], streetlight: ['lamp'],
  tree: ['oak', 'maple', 'honeylocust', 'linden'], hotdog: ['white', 'hot', 'whitehot'], cat: ['ringo'], hydrant: ['fire'],
  sign: ['notice', 'marker'], bench: ['seat'], trash: ['bin', 'garbage'], pothole: ['hole'], mural: ['art', 'painting'], clock: ['tower']};
export const words = t => (String(t || '').toLowerCase().replace(/'/g, '').match(/[a-z0-9]+(?:-[a-z0-9]+)?/g) || []).map(w => ABBREVIATIONS[w] || w);
function score(entryWords, q) {
  let s = 0; const have = new Set(entryWords);
  for (const w of q) {
    if (have.has(w)) s += 3;
    else if (w.length >= 2 && entryWords.some(e => e.startsWith(w))) s += 2;
    else if ((SYNONYMS[w] || []).some(x => have.has(x))) s += 1;
    else return 0; // every typed word must match something
  }
  return s;
}
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
export function search(doc, query, limit = 12) {
  const q = words(query); if (!q.length) return [];
  const hits = [];
  for (const e of doc.search || []) {
    const s = score(e.words, q); if (!s) continue;
    // Exact house number first, then landmarks, then nearest to the spawn, then label.
    const bonus = e.type === 'building' && e.words[0] === q[0] ? 4 : 0;
    hits.push([-(s + bonus + (e.landmark ? 1 : 0)), e.dist || 0, e.label, e]);
  }
  hits.sort((a, b) => a[0] - b[0] || a[1] - b[1] || cmp(a[2], b[2]));
  return hits.slice(0, limit).map(h => h[3]);
}
