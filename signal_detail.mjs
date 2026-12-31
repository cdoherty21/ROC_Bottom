// What hangs on a traffic-signal pole, decided without any drawing so it can be tested in node.
// The hardware follows the owner's photographs of downtown Rochester (Chestnut, Court and Broad Streets, December 31, 2026):
// black mast-arm poles with a curved lamp arm on top, yellow signals on black plates with a yellow edge, blue street-name
// signs, detector cameras with a loop of cable, yellow walk signals and push buttons with their instruction plate.
// Turn signs come only from OpenStreetMap turn lanes. Which poles carry a lamp or an extra camera is an estimate.

// Downtown inside the Inner Loop and its edges, where the photographs show black poles with lamps.
export const downtown = (x, y) => Math.hypot((x + 750) / 1.15, y - 330) < 1050;
export const FINISH = {black: 0x181b1c, steel: 0x777d7b, yellow: 0xb8862a, edge: 0xe6a81c, plate: 0x121414, white: 0xdfe2e0, grey: 0xa9adab, button: 0xd9a21b};

// 'left' / 'right' when the lane at that edge of the road may only turn: {left: bool, right: bool}.
export function onlyTurns(edge) {
  const t = edge?.driveTags || {}, raw = edge?.oneway ? t['turn:lanes'] || t['turn:lanes:forward'] : t[edge?.reversed ? 'turn:lanes:backward' : 'turn:lanes:forward'];
  if (!raw) return {left: false, right: false};
  const lanes = String(raw).split('|').map(v => v.trim());
  if (lanes.length < 2) return {left: false, right: false};           // a single marked lane gets no sign
  return {left: lanes[0] === 'left', right: lanes.at(-1) === 'right'};
}

// Turn signs read off the owner's photographs where the map has no turn lanes yet: left lane must turn left on Chestnut Street
// southbound and Broad Street eastbound, where the two meet.
export function signsFor(edge, cross) {
  const own = onlyTurns(edge), a = edge.pts.at(-2), b = edge.pts.at(-1), at = downtown(b[0], b[1]);
  if (at && /Chestnut/.test(edge.name || '') && /Broad/.test(cross || '') && b[1] < a[1]) own.left = true;
  if (at && /Broad/.test(edge.name || '') && /Chestnut/.test(cross || '') && b[0] > a[0]) own.left = true;
  return own;
}

// Repeatable 0..1 value for a place, so the same pole always looks the same.
export const chance = (x, y, salt = 0) => { const v = Math.sin(Math.round(x) * 12.9898 + Math.round(y) * 78.233 + salt * 37.719) * 43758.5453; return v - Math.floor(v); };

// Where things go along the arm (metres from the pole, over the road). gap = room for the name sign between the two signals.
export function armLayout(armLen, nameWidth = 0) {
  const far = armLen - .3, two = armLen >= 3.4, near = two ? Math.max(.95, far - Math.max(2.1, Math.min(far - .95, nameWidth + .95))) : null;
  const room = two ? far - near - .85 : 0, between = nameWidth > 0 && nameWidth <= room;
  return {far, near, name: nameWidth ? {x: between ? (far + near) / 2 : Math.max(nameWidth / 2 + .2, Math.min(armLen * .5, armLen - nameWidth / 2 + .4)), between} : null, only: far + .72, tip: far + 1.05};
}

// Route plates seen in the photographs: heading south on Chestnut Street at Broad Street, "TO 490" straight ahead.
export function routePlate(edge, cross) {
  const a = edge.pts.at(-2), b = edge.pts.at(-1);
  return /Chestnut/.test(edge.name || '') && /Broad/.test(cross || '') && b[1] < a[1] && downtown(b[0], b[1]) ? {route: '490', arrow: 'up'} : null;
}
