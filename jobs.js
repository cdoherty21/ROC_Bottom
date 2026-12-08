// Paying work: courier deliveries for ROC Rush Couriers (a parody company). Pure logic, no three.js, so
// node tests cover it (tests/test_jobs.mjs). The board offers three parcels at a time to real street
// addresses from OpenStreetMap (shared_world/gameplay_liberty_pole.json `dropoffs`); pay grows with the
// distance, a rush parcel pays more on a tighter clock, and a fragile one loses value with every hard knock.

const ITEMS = {
  standard: ['a box of garbage-plate menus', 'a crate of white hots', 'a stack of concert flyers', 'a bag of pastries',
    'a pair of ice skates', 'a box of vinyl records', 'a houseplant with opinions', 'a lost-and-found umbrella'],
  fragile: ['a tray of eggs', 'a glass lamp', 'a wedding cake (two tiers)', 'a box of antique camera lenses', 'a fishbowl (fish included)'],
};
export const TIERS = {
  standard: {label: 'Standard', base: 10, perKm: 34, speed: 3.6, grace: 40},
  rush: {label: 'Rush', base: 18, perKm: 58, speed: 7.5, grace: 25},
  fragile: {label: 'Fragile', base: 16, perKm: 44, speed: 3.2, grace: 45, hit: .25},
};

// Small deterministic generator so a board can be reproduced in tests.
function rng(seed) { let s = (seed >>> 0) || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Route length estimate: city blocks are a grid, so walking distance is about 1.25 x the straight line.
export const routeLength = (a, b) => Math.round(dist(a, b) * 1.25);

export function quote(tier, metres) {
  const T = TIERS[tier]; if (!T) throw new Error('unknown tier ' + tier);
  return {pay: Math.round(T.base + T.perKm * metres / 1000), limit: Math.round(T.grace + metres / T.speed)};
}

// Three offers (one per tier) between minDist and maxDist from the depot, different addresses each time.
export function offers(drops, depot, {seed = 1, minDist = 180, maxDist = 1500, exclude = []} = {}) {
  const r = rng(seed), pool = drops.filter(d => !exclude.includes(d.id)).filter(d => { const m = dist(d, depot); return m >= minDist && m <= maxDist; });
  const out = [];
  for (const tier of ['standard', 'rush', 'fragile']) {
    const left = pool.filter(d => !out.some(o => o.to.id === d.id)); if (!left.length) break;
    // Rush parcels go further (worth taking the car); standard ones stay walkable.
    const want = tier === 'rush' ? left.filter(d => dist(d, depot) > 500) : left.filter(d => dist(d, depot) < 900);
    const list = want.length ? want : left, to = list[Math.floor(r() * list.length)], metres = routeLength(depot, to);
    const names = ITEMS[tier === 'fragile' ? 'fragile' : 'standard'], item = names[Math.floor(r() * names.length)];
    out.push({id: `${tier}-${to.id}`, tier, item, to, metres, ...quote(tier, metres)});
  }
  return out;
}

// One accepted delivery. update() returns an event string when something happens: 'late', 'broken', 'delivered', 'expired'.
export class Delivery {
  constructor(offer) { Object.assign(this, {offer, t: 0, hits: 0, state: 'carrying', paid: 0, warnedLate: false}); }
  get remaining() { return this.offer.limit - this.t; }
  get value() { // what the customer pays right now
    const o = this.offer, T = TIERS[o.tier]; let v = o.pay;
    if (T.hit) v *= Math.max(0, 1 - T.hit * this.hits);
    const over = this.t - o.limit; if (over > 0) v *= Math.max(.3, 1 - over / o.limit);
    return Math.max(0, Math.round(v));
  }
  hit(force = 1) { // a hard knock (car crash, falling over)
    if (this.state !== 'carrying' || !TIERS[this.offer.tier].hit || force < .5) return null;
    this.hits++; if (this.value <= 0) { this.state = 'failed'; return 'broken'; } return 'damaged';
  }
  update(dt, at) {
    if (this.state !== 'carrying') return null;
    this.t += dt;
    if (dist(at, this.offer.to) < 4) { this.paid = this.value; this.state = 'done'; return 'delivered'; }
    if (this.t > this.offer.limit * 2) { this.state = 'failed'; return 'expired'; }
    if (this.t > this.offer.limit && !this.warnedLate) { this.warnedLate = true; return 'late'; }
    return null;
  }
}

export const clock = s => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
