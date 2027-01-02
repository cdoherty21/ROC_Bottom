import {normalizedFuel} from './vehicle_fuel.js?v=5abae64f22';
import {readGarage,garageWithCurrent,validGarageId} from './personal_garage.js?v=5abae64f22';
// Living-world rules (pure, tested in node by tests/test_world_sim.mjs): the game clock, how the sky
// blends through the day, how busy the streets are at each hour, business hours, pedestrian personalities
// and what they say, and the save-game record.

// --- Clock: one game day lasts DAY_MINUTES real minutes (settings can freeze it).
export const DAY_MINUTES = 72;
export const START_HOUR = {day: 13, golden: 17.6, dusk: 19.4, night: 22.5};
export class GameClock {
  constructor(hour = START_HOUR.dusk, {running = true, dayMinutes = DAY_MINUTES} = {}) { this.hour = ((hour % 24) + 24) % 24; this.running = running; this.dayMinutes = dayMinutes; this.day = 0; }
  tick(dt) { if (!this.running) return; this.hour += dt * 24 / (this.dayMinutes * 60); if (this.hour >= 24) { this.hour -= 24; this.day++; } }
  get label() { const h = Math.floor(this.hour), m = Math.floor((this.hour - h) * 60); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; }
}
// Sky presets (weather.js TIMES) through the day: [hour, preset]. Between two stops the sky blends.
export const SKY_STOPS = [[0, 'night'], [5.2, 'night'], [6.4, 'dusk'], [7.4, 'golden'], [9, 'day'], [16.4, 'day'], [17.8, 'golden'], [19.4, 'dusk'], [20.8, 'night'], [24, 'night']];
export function skyAt(hour) {
  const h = ((hour % 24) + 24) % 24;
  for (let i = 1; i < SKY_STOPS.length; i++) {
    const [h0, a] = SKY_STOPS[i - 1], [h1, b] = SKY_STOPS[i];
    if (h <= h1) { const t = (h - h0) / (h1 - h0); return {a, b, t: t * t * (3 - 2 * t)}; }
  }
  return {a: 'night', b: 'night', t: 0};
}
// How busy the streets are (0-1): morning and evening rush, lunch, quiet small hours.
const bump = (h, c, w) => Math.exp(-(((h - c + 36) % 24 - 12) ** 2) / (2 * w * w));
export function density(hour) {
  const h = ((hour % 24) + 24) % 24;
  const cars = Math.min(1, .18 + .82 * Math.max(bump(h, 8, 1.2), bump(h, 17.3, 1.4), .62 * bump(h, 13, 3.5), .4 * bump(h, 21, 2)));
  const peds = Math.min(1, .12 + .88 * Math.max(.85 * bump(h, 8.3, 1.2), bump(h, 12.5, 1.6), .9 * bump(h, 17.5, 1.5), .7 * bump(h, 15, 4), .45 * bump(h, 21.5, 1.8)));
  return {cars, peds};
}
// Business hours "7-22" (wraps past midnight: "18-2"); "24h"; "closed".
export function openAt(hours, hour) {
  if (!hours || hours === '24h') return true; if (hours === 'closed') return false;
  const [a, b] = hours.split('-').map(Number), h = ((hour % 24) + 24) % 24;
  return a <= b ? h >= a && h < b : h >= a || h < b;
}

// --- Pedestrian personalities: how they walk and what they do when they pause.
export const PERSONAS = {
  commuter: {pace: 1.5, weight: 4, idle: [['phone', .12]], lines: ['"Can\'t talk, the 24 is leaving."', '"If you\'re selling something, I already bought it."', '"Is the Inner Loop open yet? Oh. Right."']},
  stroller: {pace: 1.05, weight: 3, idle: [['look', .25], ['talk', .1]], lines: ['"Nice night for it."', '"I come down here for the people-watching. You\'re doing great."', '"They say the Lilac Festival smells better every year. They\'re right."']},
  phone: {pace: 1.2, weight: 2, idle: [['phone', .45]], lines: ['"Hold on, someone is talking to me. … No, a person. In real life."', '"Sorry, I\'m on a call with my landlord."']},
  talker: {pace: 1.2, weight: 2, idle: [['talk', .4]], lines: ['"You from here? Garbage plate or white hot. Pick one. Wrong."', '"My cousin says the river used to be on fire. I believe him."', '"Don\'t take the Ford Street bridge after a Red Wings game."']},
  jogger: {pace: 2.9, weight: 1, idle: [], lines: ['"On your left!"', '"Can\'t stop, my watch is judging me."']},
};
const PERSONA_LIST = Object.entries(PERSONAS).flatMap(([k, v]) => Array(v.weight).fill(k));
export const personaFor = r => PERSONA_LIST[Math.floor(r * PERSONA_LIST.length) % PERSONA_LIST.length];
export const WARY_LINES = ['"Stay away from me."', '"I saw what you did. I have a phone."', '"Nope. Nope nope nope."'];
export const RAIN_LINES = ['"It\'s coming down. Typical."', '"Lake effect. Again."'];
// Walking speed for a persona given the weather (rain hurries everyone, strollers most).
export function paceFor(persona, {rain = false, night = 0} = {}) {
  const p = PERSONAS[persona] || PERSONAS.commuter;
  return p.pace * (rain ? (persona === 'stroller' ? 1.45 : 1.2) : 1) * (1 - night * .08);
}
// A greeting when the player talks to a pedestrian (E): wary people back off, rain changes the subject.
export function greeting(p, {rain = false, seed = 0, hour = 12} = {}) {
  const pick = a => a[Math.abs(Math.floor(seed)) % a.length];
  if (p.wary > 0) return pick(WARY_LINES);
  if (rain && p.persona !== 'jogger') return pick(RAIN_LINES);
  if(p.visit?.phase==='browse'&&p.visit.routine==='park')return pick(['"Just taking a little walk."','"Needed some fresh air."']);
  if(p.visit?.phase==='browse'&&p.visit.routine==='frontage')return pick(['"Just window-shopping."','"Taking the long way back."']);
  if(p.visit?.phase==='browse')return pick(['"Just taking a quick break."', '"Looking at the menu."','"Be with you in a second."']);
  if(p.state==='wait')return pick(['"Waiting for the light."', '"Should change soon."']);
  if(hour>=22||hour<5)return pick(['"Quiet out tonight."', '"Heading home. Have a good night."']);
  return pick((PERSONAS[p.persona] || PERSONAS.commuter).lines);
}

// --- Save game: where the player is and what they drive; missions, Ringo and cash keep their own keys.
export const SAVE_KEY = 'roc.save.v1';
export function makeSave({me, car, driving, clock, health, garage}) {
  const g=garageWithCurrent(garage,car),garageId=validGarageId(car?.garageId,g,car);
  return {v: 1, at: Date.now(), player: {x: +me.x.toFixed(2), y: +me.y.toFixed(2), heading: +me.heading.toFixed(3), ...(Number.isFinite(me.z)?{z:+me.z.toFixed(2)}:{})}, driving: !!driving,
    car: car?.placed ? {x: +car.x.toFixed(2), y: +car.y.toFixed(2), heading: +car.heading.toFixed(3), kind: car.kind, ...(car.kind==='plow'&&car.service==='fire'?{service:'fire'}:{}), ...(Number.isFinite(car.z)?{z:+car.z.toFixed(2)}:{}), color: car.color ?? null, variant: car.variant ?? 0, ...(garageId?{garageId}:{}), ...(typeof car.storyToken==='string'&&/^act1:[1-5]:[a-zA-Z]{1,20}$/.test(car.storyToken)?{storyToken:car.storyToken}:{}), ...(Number.isInteger(car.occupantLook)&&car.occupantLook>=0&&car.occupantLook<128&&!driving?{occupantLook:car.occupantLook}:{}), health: Math.round(car.health), ...(Number.isFinite(car.fuelLitres)?{fuelLitres:+normalizedFuel(car.kind,car.fuelLitres).toFixed(5)}:{})} : null,
    ...(Object.keys(g.slots).length?{garage:g}:{}), hour: clock ? +clock.hour.toFixed(3) : null, day: clock?.day ?? 0, health: Math.round(health ?? 100)};
}
// A save is used only when it is well formed and inside the planning area (maxFrom metres from the spawn).
export function readSave(text, spawn, maxFrom = 80000) {
  let s; try { s = JSON.parse(text); } catch { return null; }
  if (!s || s.v !== 1 || !s.player || !Number.isFinite(s.player.x) || !Number.isFinite(s.player.y)) return null;
  if (spawn && Math.hypot(s.player.x - spawn.x, s.player.y - spawn.y) > maxFrom) return null;
  if (s.car && !(Number.isFinite(s.car.x) && Number.isFinite(s.car.y))) s.car = null;
  if(s.car&&(typeof s.car.storyToken!=='string'||!/^act1:[1-5]:[a-zA-Z]{1,20}$/.test(s.car.storyToken)||s.car.garageId))delete s.car.storyToken;
  if(s.car&&(!Number.isInteger(s.car.occupantLook)||s.car.occupantLook<0||s.car.occupantLook>=128||s.car.garageId))delete s.car.occupantLook;
  s.driving=s.driving===true&&!!s.car&&!Number.isInteger(s.car.occupantLook);
  for(const p of [s.player,s.car])if(p&&(!Number.isFinite(p.z)||Math.abs(p.z)>500))delete p.z;
  if(s.car){if(s.car.kind!=='plow'||s.car.service!=='fire')delete s.car.service;if(Number.isFinite(s.car.fuelLitres))s.car.fuelLitres=normalizedFuel(s.car.kind,s.car.fuelLitres);else delete s.car.fuelLitres;}
  if(s.garage)s.garage=readGarage(s.garage);
  if(s.car?.garageId&&!validGarageId(s.car.garageId,s.garage,s.car))delete s.car.garageId;
  if (s.hour != null && !(s.hour >= 0 && s.hour < 24)) s.hour = null;
  return s;
}

// --- Where you wake up: busted or surrendered -> the county jail; out cold -> the nearest hospital with an
// emergency department (facilities from the gameplay data; positions are OSM centroids).
export function respawnSite(type, at, facilities) {
  if (!facilities) return null;
  if (type === 'busted' || type === 'surrendered') return facilities.jail ? {...facilities.jail, kind: 'jail'} : null;
  if (type !== 'outcold') return null;
  let best = null;
  for (const h of facilities.hospitals || []) { const d = Math.hypot(h.x - at.x, h.y - at.y); if (!best || d < best.d) best = {...h, d, kind: 'hospital'}; }
  return best;
}
export function wakeLines(site, type, fee) {
  if (!site) return null;
  if (site.kind === 'jail' && !fee) return [`${site.name}`, 'Booked and released. The fine is waived: your wallet was already empty. The desk sergeant seems sorry for you.'];
  if (site.kind === 'hospital' && !fee) return [`${site.name}`, 'You wake up in a gown that ties in the back. The bill goes to collections. Good luck to them.'];
  if (site.kind === 'jail') return [`${site.name}`, type === 'surrendered' ? `Booked, fined $${fee}, released for cooperating. The desk sergeant says "see you soon" like it's a threat.` : `Booked, fined $${fee}, and released with a stern look and a pamphlet.`];
  return [`${site.name}`, `You wake up in a gown that ties in the back. Bill: $${fee}. The nurse says to walk it off. Slowly.`];
}
