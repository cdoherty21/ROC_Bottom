// Street height round a building, as the game has it: node tools/photoreal/ground.mjs <osm id>...   Points stand 2.5 m outside every corner and wall middle.
import fs from 'node:fs'; import zlib from 'node:zlib'; import path from 'node:path'; import {serve, browser, build, mapDir} from '../cloud.mjs';
const B = {}, D = path.join(mapDir(), 'chunks'); for (const f of fs.readdirSync(D)) for (const x of JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(D, f)))).features) if (x.kind === 'building') B[x.id] = x;
const s = await serve(build(), 0), {b, p} = await browser({w: 320, h: 180}); await p.goto(`http://127.0.0.1:${s.address().port}/?quality=low&start=0&fresh`); await p.waitForFunction(() => window.roc3d?.me?.ready, null, {timeout: 300000});
for (const id of process.argv.slice(2)) {
  let P = B[id].points; if (P[0][0] === P.at(-1)[0] && P[0][1] === P.at(-1)[1]) P = P.slice(0, -1); const n = P.length, cw = P.reduce((q, a, i) => q+a[0]*P[(i+1)%n][1]-P[(i+1)%n][0]*a[1], 0) < 0, pts = [];
  P.forEach((a, i) => { const c = P[(i+1)%n], L = Math.hypot(c[0]-a[0], c[1]-a[1]), o = [(c[1]-a[1])/L*(cw ? -2.5 : 2.5), -(c[0]-a[0])/L*(cw ? -2.5 : 2.5)]; for (const t of L > 14 ? [.04, .5, .96] : [.5]) pts.push([i, t, a[0]+(c[0]-a[0])*t+o[0], a[1]+(c[1]-a[1])*t+o[1]]); });
  await p.evaluate(q => { roc3d.me.x = q[2]; roc3d.me.y = q[3]; }, pts[0]); for (let i = 0; i < 40; i++) { await p.waitForTimeout(1500); if (await p.evaluate(() => [...roc3d.chunks.values()].filter(c => c.group).length >= roc3d.stream().target.size)) break; }
  console.log(id, 'wall i runs from outline point i to i+1; [wall, part of the way, height]', JSON.stringify(await p.evaluate(q => { const g = roc3d.groundAt || roc3d.walkGroundAt || roc3d.ground; return q.map(v => [v[0], v[1], +g(v[2], v[3]).toFixed(2)]); }, pts)));
}
await b.close(); s.close();
