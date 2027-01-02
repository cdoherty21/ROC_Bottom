// Which architectural family a mapped building belongs to, and why. Pure: the browser game, node tools and tests share it;
// city_classify.py is the same evaluator in Python for the city registry (tests/city_cases.json keeps the two in step).
// The rules are data (city_families.json). A family is an estimate from map tags, name, size and position, with a
// confidence and a reason. It is never a claim about what the real building looks like.
const url = new URL('./city_families.json', import.meta.url);
const data = url.protocol === 'file:' ? JSON.parse((await import('node:fs')).readFileSync(url, 'utf8')) : await (await fetch(url)).json();
export const FAMILIES = data.families, RULES = data.rules, CORE = data.core;

export function hashId(text) { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return h >>> 0; }
// The same building always gets the same choice, in every session and on every machine.
export const pick = (id, salt, list) => list[hashId(`${id}|${salt}`) % list.length];

export function facts({tags = {}, name = null, height = null, area = 0, x = 0, y = 0}) {
  const year = /^\D{0,3}(\d{4})/.exec(tags.start_date || '');
  return {tags, name: String(name || tags.name || '').toLowerCase(), height, area, year: year ? Number(year[1]) : null, core: Math.hypot(x - CORE.x, y - CORE.y) <= CORE.radius};
}
const within = (v, range) => v != null && v >= range[0] && v <= range[1];
const word = (name, w) => (' ' + name.replace(/[^a-z0-9]+/g, ' ') + ' ').includes(` ${w} `);
export function matches(when, f) {
  if (when.tags && !Object.entries(when.tags).some(([k, want]) => want === true ? f.tags[k] && f.tags[k] !== 'no' : want.includes(f.tags[k]))) return false;
  if (when.name && !when.name.some(w => word(f.name, w))) return false;
  if (when.core !== undefined && when.core !== f.core) return false;
  return (!when.height || within(f.height, when.height)) && (!when.area || within(f.area, when.area)) && (!when.year || within(f.year, when.year));
}
// A dated district is a weak appearance hint, never an assertion of use.
export function zoneEligible(input) {
  const t=input.tags||{},z=input.zoning;
  return z && z.coverage>=.98 && t.building==='yes' && !input.name && !t.name &&
    !['amenity','shop','office','tourism','craft','industrial','landuse','building:use','building:part','building:material','building:colour','roof:shape','roof:colour','start_date','heritage','historic','religion','abandoned','disused:building','ruins'].some(k=>t[k]);
}
function zoningFamily(input,f,i) {
  if(i<38||!zoneEligible(input)||!Number.isFinite(f.height))return null;
  const z=input.zoning.group,h=f.height,a=f.area;
  if(z==='industrial'&&h>=3&&h<=18&&a>=350)return 'industrial';
  if(z==='commercial'&&h>=3&&h<=24&&a>=350&&RULES[i].family!=='strip_mall')return 'commercial_historic';
  if(z==='office'&&h>=6&&h<=24&&a>=350)return 'office_midcentury';
  if(z==='residential_multi'&&h>=10&&h<=29&&a>=300)return 'apartments';
  if((z==='residential_low'||z==='residential'||z==='residential_multi')&&h>=3&&h<14&&a>=45&&a<=260)return h<7?'house_suburban':'house_victorian';
  return null;
}
export function classify(input) {
  const f = facts(input), i = RULES.findIndex(r => matches(r.when, f)), r = RULES[i];
  const z=zoningFamily(input,f,i);
  if(z&&z!==r.family)return {family:z,confidence:.4,why:'dated zoning + footprint dimensions; actual use unknown',rule:i};
  return {family: r.family, confidence: r.confidence, why: r.why, rule: i};
}
export const lookOf = (id, family) => pick(id, 'look', FAMILIES[family].looks);
