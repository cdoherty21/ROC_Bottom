// Puts the ground pictures (branch ground-cover, pinned in cloud/ground-release.json) next to the map: one small file for each square that is published.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
export const groundPin = root => { const f = path.join(root, 'cloud/ground-release.json'); if (!fs.existsSync(f)) return null; const p = JSON.parse(fs.readFileSync(f)); if (p.schema !== 'roc-ground-release/1' || !/^[a-f0-9]{40}$/.test(p.sha)) throw Error('Invalid ground cover pin'); return p; };
export function packGround(map, source) {
  if (!fs.existsSync(path.join(source, 'index.json'))) return {skipped: 'no ground cover here; the lawn keeps its plain look'};
  const d = JSON.parse(fs.readFileSync(path.join(source, 'index.json'))); if (d.schema !== 'roc-ground/1') throw Error('Unknown ground cover format');
  const out = path.join(map, 'ground'), parts = [...Array(d.parts)].map((_, i) => fs.readFileSync(path.join(source, `ground-${i}.bin`))), squares = []; let bytes = 0; fs.rmSync(out, {recursive: true, force: true}); fs.mkdirSync(out, {recursive: true}); const h = crypto.createHash('sha1');
  for (const [q, [p, at, n]] of Object.entries(d.squares)) {
    if (!fs.existsSync(path.join(map, 'chunks', `256_${q}.json.gz`))) continue;
    const b = parts[p].subarray(at, at + n); if (b.length !== n || b.toString('latin1', 0, 4) !== 'RIFF') throw Error('Damaged ground cover: ' + q);
    fs.writeFileSync(path.join(out, q + '.webp'), b); squares.push(q); bytes += n; h.update(q).update(b);
  }
  const far = path.join(source, 'overview.webp'), overview = fs.existsSync(far) && d.overview; if (overview) { const b = fs.readFileSync(far); fs.writeFileSync(path.join(out, 'overview.webp'), b); h.update(b); bytes += b.length; }
  fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify({version: h.digest('hex').slice(0, 10), source: d.source, overview: overview || null, squares})); return {squares: squares.length, megabytes: +(bytes / 1e6).toFixed(1)};
}
