// Shops and pickups (pure, tested in node by tests/test_shops.mjs). Shops come from the gameplay data
// (`shops` in shared_world/gameplay_liberty_pole.json): parody names, business hours (world_sim openAt),
// an optional unlock (a finished mission), and items that heal or add armour for cash. Pickups lie in
// the street and come back a while after they are taken.
import {openAt} from './world_sim.js?v=5abae64f22';

const fmtHour = h => `${((h + 11) % 12) + 1} ${h < 12 || h === 24 ? 'am' : 'pm'}`;
export function hoursLabel(hours) {
  if (!hours || hours === '24h') return 'open 24 hours'; if (hours === 'closed') return 'closed';
  const [a, b] = hours.split('-').map(Number); return `${fmtHour(a)} to ${fmtHour(b % 24)}`;
}
// Is the shop serving now? {open, why}: why is a line the shopkeeper (or a sign) says when it is not.
export function shopState(shop, {hour, done = []} = {}) {
  if (shop.needs && !done.includes(shop.needs)) return {open: false, why: shop.locked || 'Closed. A handwritten sign says "back soon".'};
  if (!openAt(shop.hours, hour)) return {open: false, why: `Closed. Hours: ${hoursLabel(shop.hours)}.`};
  return {open: true, why: ''};
}
// Buy one item. Returns {ok, message, cash, health, armor} with the new values (unchanged when refused).
export function buy(shop, itemId, {cash, health, armor, hour, done = []}) {
  const st = shopState(shop, {hour, done}), it = (shop.items || []).find(i => i.id === itemId), same = {cash, health, armor};
  if (!st.open) return {ok: false, message: st.why, ...same};
  if (!it) return {ok: false, message: 'They don\'t sell that here.', ...same};
  if (cash < it.price) return {ok: false, message: `Not enough cash: ${it.label} is $${it.price}, you have $${cash}.`, ...same};
  if (it.heal && !it.armor && health >= 100) return {ok: false, message: 'You\'re already fine. Save your money.', ...same};
  if (it.armor && !it.heal && armor >= 100) return {ok: false, message: 'You can\'t wear another one.', ...same};
  return {ok: true, message: it.line || `Bought ${it.label}.`, cash: cash - it.price, health: Math.min(100, health + (it.heal || 0)), armor: Math.min(100, armor + (it.armor || 0))};
}
// The shop within reach of (x, y), nearest first.
export function shopAt(shops, x, y, reach = 3.5) {
  let best = null, bd = reach;
  for (const s of shops || []) { const d = Math.hypot(s.x - x, s.y - y); if (d <= bd) { bd = d; best = s; } }
  return best;
}

// Pickups: [{id, kind: 'heal'|'armor', amount, x, y, label}]; taken ones return after `respawn` seconds.
export class Pickups {
  constructor(list = [], respawn = 180) { this.list = list.map(p => ({...p, back: 0})); this.respawn = respawn; this.t = 0; }
  update(dt) { this.t += dt; }
  available(p) { return this.t >= p.back; }
  // Take what is within `reach` and useful (no healing at full health). Returns the pickup or null.
  take(x, y, {health = 100, armor = 0} = {}, reach = 1.4) {
    for (const p of this.list) {
      if (!this.available(p) || Math.hypot(p.x - x, p.y - y) > reach) continue;
      if (p.kind === 'heal' && health >= 100 || p.kind === 'armor' && armor >= 100) continue;
      p.back = this.t + this.respawn; return p;
    }
    return null;
  }
}
