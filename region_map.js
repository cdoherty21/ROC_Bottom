'use strict';
// Planning-area map styled after the GTC "Rochester Metropolitan Planning Area" reference:
// towns white, cities and villages dark yellow, county lines black, Lake Ontario blue, outside beige.
class RegionMap {
  constructor(data) {
    this.data = data;
    const prep = items => (items || []).map(it => ({...it, boxes: it.polygons.map(p => RegionMap.box(p[0]))}));
    this.towns = prep(data.towns); this.centers = prep(data.centers); this.water = prep(data.water); this.counties = prep(data.counties);
  }
  static box(ring) { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const [x, y] of ring) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return [a, b, c, d]; }
  static inside(x, y, ring) { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
  static hit(items, x, y) {
    for (const it of items) for (let k = 0; k < it.polygons.length; k++) {
      const [a, b, c, d] = it.boxes[k], poly = it.polygons[k];
      if (x >= a && x <= c && y >= b && y <= d && RegionMap.inside(x, y, poly[0]) && !poly.slice(1).some(r => RegionMap.inside(x, y, r))) return it;
    }
    return null;
  }
  locate(x, y) { const t = RegionMap.hit(this.towns, x, y), c = RegionMap.hit(this.centers, x, y); return {town: t?.label || null, center: c?.label || null, county: t?.county || null}; }
  describe(x, y) { const l = this.locate(x, y); if (!l.town) return 'Outside the planning area'; return l.center && l.center !== l.town ? `${RegionMap.title(l.center)} · ${RegionMap.title(l.town)}` : RegionMap.title(l.town); }
  static title(label) { const m = /^(.*) (city|town|village)$/.exec(label || ''); return m ? `${m[2][0].toUpperCase() + m[2].slice(1)} of ${m[1]}` : label; }
  // project: world [x,y] -> canvas [px,py]; scale: canvas pixels per metre (for line widths and label culling)
  draw(ctx, w, h, project, scale, opts = {}) {
    const fillItems = (items, fill, stroke, lw) => {
      for (const it of items) for (const poly of it.polygons) {
        ctx.beginPath();
        for (const ring of poly) ring.forEach((p, i) => { const q = project(p); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); });
        if (fill) { ctx.fillStyle = fill; ctx.fill('evenodd'); }
        if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
      }
    };
    ctx.save();
    ctx.fillStyle = '#f4e3bd'; ctx.fillRect(0, 0, w, h);
    fillItems(this.water.filter(x => /Ontario/.test(x.name)), '#75d3f2', null);
    fillItems(this.towns, '#fbfaf4', '#8f969b', Math.max(0.6, Math.min(1.5, scale * 300)));
    fillItems(this.water.filter(x => !/Ontario/.test(x.name)), '#75d3f2', null);
    fillItems(this.centers, '#f1c065', '#6f4c0e', 1.8); // dark-yellow centres with a clear outline, as on the reference map
    fillItems(this.counties, null, '#151515', Math.max(1.5, Math.min(3, scale * 600)));
    if (opts.roads) {
      for (const f of opts.roads) {
        if (f.points.length < 2) continue;
        const major = ['motorway', 'trunk', 'primary', 'secondary'].includes(f.tags?.highway);
        ctx.beginPath(); f.points.forEach((p, i) => { const q = project(p); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); });
        ctx.strokeStyle = major ? '#9b8f7a' : '#b9b2a4'; ctx.lineWidth = major ? 2 : 1; ctx.stroke();
      }
    }
    if (opts.labels !== false) {
      // Priority order like the reference map: counties, then cities/villages, then towns; skip labels that would overlap.
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const placed = [];
      const label = (name, at, font, color) => {
        const [px, py0] = project(at); if (px < -40 || py0 < -10 || px > w + 40 || py0 > h + 10) return;
        ctx.font = font; const tw = ctx.measureText(name).width + 6, th = parseInt(font.match(/(\d+)px/)[1], 10) + 4;
        let py = null, px1 = px, box = null;
        for (const [dx, dy] of [[0, 0], [0, th], [0, -th], [0, 2 * th], [tw * 0.6, 0], [-tw * 0.6, 0], [tw * 0.5, th], [-tw * 0.5, -th]]) { // nudge before giving up
          const b2 = [px + dx - tw / 2, py0 + dy - th / 2, px + dx + tw / 2, py0 + dy + th / 2];
          if (!placed.some(b => b2[0] < b[2] && b2[2] > b[0] && b2[1] < b[3] && b2[3] > b[1])) { py = py0 + dy; px1 = px + dx; box = b2; break; }
        }
        if (box === null) return;
        placed.push(box); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.strokeText(name, px1, py); ctx.fillStyle = color; ctx.fillText(name, px1, py);
      };
      if(opts.countyLabels) for(const it of this.water) if(it.name&&/Ontario/.test(it.name)){const box=it.boxes[0];label(it.name,[(box[0]+box[2])/2,(box[1]+box[3])/2],'italic 600 14px system-ui,sans-serif','#286e91');}
      if (opts.countyLabels) for (const it of this.counties) {
        const t = this.towns.filter(x => x.county === it.name); if (!t.length) continue;
        const inner = t.reduce((best, x) => x.area_km2 > best.area_km2 ? x : best); // largest town keeps the county name inside the county
        label(it.name.toUpperCase(), [inner.label_at[0], inner.label_at[1] - 30 / scale], '800 17px system-ui,sans-serif', '#111');
      }
      // Priority: cities, then every town name (the user's main reference), then villages, which nudge aside.
      const centerLabel = it => label(it.name, [it.label_at[0], it.label_at[1] + 500 * (scale < 1 / 60 ? 1 : 0)], 'italic 700 12px system-ui,sans-serif', '#4b3409');
      const showCenters = scale > 1 / 120 || opts.centerLabels;
      if (showCenters) for (const it of this.centers) if (it.kind === 'city') centerLabel(it);
      if (scale > 1 / 180 || opts.townLabels) for (const it of this.towns) if (it.kind !== 'city') label(it.name, it.label_at, '700 13px system-ui,sans-serif', '#1d1d1d');
      if (showCenters) for (const it of this.centers) if (it.kind !== 'city') centerLabel(it);
    }
    if (opts.player) {
      const [px, py] = project([opts.player.x, opts.player.y]), a = opts.player.heading || 0;
      ctx.translate(px, py); ctx.rotate(-a); ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-6, 6); ctx.lineTo(-3, 0); ctx.lineTo(-6, -6); ctx.closePath();
      ctx.fillStyle = '#d6332b'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    ctx.restore();
  }
}
if (typeof module !== 'undefined') module.exports = RegionMap;
if (typeof window !== 'undefined') window.RegionMap = RegionMap;

