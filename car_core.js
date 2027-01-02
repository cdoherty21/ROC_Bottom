import {INDIVIDUAL_CAR_ART} from './car_art_profiles.js?v=5abae64f22';
// Modern car bodies, built from numbers (pure geometry, no three.js, runs in node: tests/test_cars.mjs).
//
// What is measured and what is estimated:
// - The mix of body types and the colours come from New York State DMV registrations for Monroe County
//   (data.ny.gov dataset w4pv-hbkt, model year 2014 and newer, queried December 23, 2026): see DMV below.
// - The dataset has no model names, so the split of "suburban" registrations into crossovers, three-row SUVs,
//   wagons and minivans is an estimate from the makes.
// - What modern cars here look like (lamp, tail, bumper and trim shapes, tinted glass, gold and white plates, the
//   bus colours) was read off cars in the cached Mapillary street photos of downtown (2026), by eye.
// - Sizes are rounded published dimensions of the classes those makes sell (length, width, height, wheelbase,
//   tyre size). Shapes are our own generic designs: no make's grille, lamp signature, badge or name is copied.
//
// Frame: x across (+x is the car's left), y up from the road, z forward, metres, origin under the middle.
// A body is two "walls" swept round a rounded plan outline: the lower body (bumpers, wings, doors, wheel
// arches) and the cabin (windscreen, side glass, pillars), each closed by a crowned top.

export const DMV = {
  dataset: 'https://data.ny.gov/resource/w4pv-hbkt', queried: '2026-12-23', where: "county MONROE, record_type VEH, model_year >= 2014",
  body: {suburban: 256563, sedan: 79528, pickup: 49477, van: 12231, coupe: 3828}, // passenger + commercial classes
  color: {grey: 114063, black: 82331, white: 76325, blue: 47306, red: 32157, green: 9178, brown: 4095, tan: 3442, orange: 2156}, // passenger class
};
// Twenty paints in the DMV proportions (6 grey/silver, 4 black, 4 white, 3 blue, 2 red, 1 green).
export const PAINTS = [0x8d9195, 0x0c0d0f, 0xe6e7e6, 0x5a5e62, 0x1c3358, 0xb4b7ba, 0x7d1015, 0x101214, 0xdfe0dc, 0x3d4145,
  0x24508a, 0x9a9da1, 0x17181b, 0xeceded, 0x6c7074, 0x2b3d33, 0x0e1013, 0xe2e3e1, 0x2d3c50, 0x9c1a1c];
// Twenty-five traffic slots: 15 SUV-shaped, 5 cars, 3 pickups, 1 van, 1 taxi (the taxi is the game's, not the DMV's).
export const TRAFFIC_MIX = ['suv', 'sedan', 'suv', 'pickup', 'suv', 'suv', 'sedan', 'suv', 'suv', 'hatch', 'suv', 'suv', 'pickup', 'suv', 'sedan',
  'suv', 'suv', 'van', 'suv', 'suv', 'sedan', 'suv', 'pickup', 'suv', 'taxi'];
export const PARK_MIX = TRAFFIC_MIX.filter(k => k !== 'taxi');

const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const range = (a, b, n) => Array.from({length: n + 1}, (_, i) => a + (b - a) * i / n);
// Monotone cubic through [[x, y], ...] (no overshoot, so a belt line never bulges between its points).
export function curve(knots) {
  const k = [...knots].sort((a, b) => a[0] - b[0]), n = k.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((k[i + 1][1] - k[i][1]) / (k[i + 1][0] - k[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return x => {
    if (x <= k[0][0]) return k[0][1]; if (x >= k[n - 1][0]) return k[n - 1][1];
    let i = 0; while (x > k[i + 1][0]) i++;
    const h = k[i + 1][0] - k[i][0], t = (x - k[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * k[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * k[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}

// --- body classes -----------------------------------------------------------------------------------------
// len, width, height, wb: published class sizes. over: front overhang. hood/belt/deck: [distance from the nose, height].
// cowl: windscreen base, header: windscreen top, tail: roof end, glassEnd: rear glass base (all from the nose).
const SPECS = {
  crossover: {label: 'compact crossover', len: 4.65, width: 1.86, height: 1.69, wb: 2.70, over: .93, wheelR: .362, tyre: .235, rim: .247, sill: .27, clad: true, rails: true,
    top: [[0, .90], [.25, .965], [1.15, 1.04], [1.9, 1.05], [3.4, 1.09], [4.65, 1.12]], cowl: 1.12, header: 1.98, tail: 4.24, glassEnd: 4.58, rear: 'hatch',
    windows: [[.03, .39], [.43, .76], [.80, .965]], privacy: 1, seams: [1.32, 2.42, 3.36], face: 'wide', tailStyle: 'corner'},
  suv3: {label: 'three-row SUV', len: 4.98, width: 1.99, height: 1.78, wb: 2.96, over: .92, wheelR: .385, tyre: .255, rim: .27, sill: .29, clad: false, rails: true,
    top: [[0, 1.0], [.2, 1.06], [1.2, 1.13], [1.9, 1.13], [3.6, 1.16], [4.98, 1.18]], cowl: 1.22, header: 2.02, tail: 4.62, glassEnd: 4.91, rear: 'hatch',
    windows: [[.03, .36], [.40, .70], [.735, .965]], privacy: 1, seams: [1.36, 2.46, 3.5], face: 'bold', tailStyle: 'bar'},
  wagon: {label: 'lifted wagon', len: 4.87, width: 1.875, height: 1.67, wb: 2.745, over: .96, wheelR: .362, tyre: .225, rim: .245, sill: .29, clad: true, rails: true,
    top: [[0, .87], [.25, .93], [1.2, 1.01], [2.0, 1.02], [3.6, 1.05], [4.87, 1.08]], cowl: 1.17, header: 2.06, tail: 4.42, glassEnd: 4.80, rear: 'hatch',
    windows: [[.03, .37], [.41, .70], [.74, .96]], privacy: 1, seams: [1.38, 2.46, 3.42], face: 'wide', tailStyle: 'corner'},
  minivan: {label: 'minivan', len: 5.18, width: 1.99, height: 1.75, wb: 3.06, over: .98, wheelR: .36, tyre: .235, rim: .24, sill: .23, clad: false, rails: false,
    top: [[0, .85], [.2, .92], [.98, 1.05], [1.8, 1.05], [3.8, 1.07], [5.18, 1.10]], cowl: .92, header: 1.92, tail: 4.88, glassEnd: 5.11, rear: 'hatch',
    windows: [[.03, .33], [.365, .66], [.69, .965]], privacy: 1, seams: [1.35, 2.38, 3.6], face: 'slim', tailStyle: 'bar'},
  sedanM: {label: 'midsize sedan', len: 4.89, width: 1.84, height: 1.445, wb: 2.825, over: .97, wheelR: .343, tyre: .235, rim: .252, sill: .2, clad: false, rails: false,
    top: [[0, .72], [.25, .79], [1.2, .925], [1.95, .94], [3.5, .98], [4.3, 1.02], [4.89, 1.0]], cowl: 1.15, header: 2.02, tail: 3.60, glassEnd: 4.46, rear: 'deck',
    windows: [[.03, .43], [.465, .80], [.82, .945]], privacy: 9, seams: [1.42, 2.46, 3.44], face: 'slim', tailStyle: 'slim'},
  sedanC: {label: 'compact sedan', len: 4.67, width: 1.80, height: 1.415, wb: 2.735, over: .91, wheelR: .327, tyre: .215, rim: .233, sill: .19, clad: false, rails: false,
    top: [[0, .71], [.25, .775], [1.12, .905], [1.85, .92], [3.4, .97], [4.1, 1.0], [4.67, .98]], cowl: 1.08, header: 1.92, tail: 3.48, glassEnd: 4.27, rear: 'deck',
    windows: [[.03, .43], [.465, .80], [.82, .94]], privacy: 9, seams: [1.34, 2.36, 3.3], face: 'wide', tailStyle: 'corner'},
  hatch: {label: 'compact hatchback', len: 4.33, width: 1.80, height: 1.46, wb: 2.65, over: .88, wheelR: .327, tyre: .215, rim: .233, sill: .2, clad: false, rails: false,
    top: [[0, .74], [.25, .805], [1.05, .935], [1.8, .95], [3.2, .99], [4.33, 1.02]], cowl: 1.02, header: 1.84, tail: 3.82, glassEnd: 4.25, rear: 'hatch',
    windows: [[.03, .46], [.50, .86]], privacy: 9, seams: [1.26, 2.32, 3.2], face: 'slim', tailStyle: 'corner'},
  pickup: {label: 'full-size crew-cab pickup', len: 5.89, width: 2.03, height: 1.95, wb: 3.69, over: .95, wheelR: .415, tyre: .275, rim: .275, sill: .42, clad: false, rails: false,
    top: [[0, 1.02], [.12, 1.10], [1.2, 1.24], [2.1, 1.25], [4.2, 1.26], [5.89, 1.27]], cowl: 1.3, header: 1.98, tail: 3.98, glassEnd: 4.12, rear: 'bed', bed: [4.26, 5.80],
    windows: [[.03, .47], [.51, .95]], privacy: 1, seams: [1.42, 2.62, 3.72], face: 'truck', tailStyle: 'post', boxy: true},
  midpickup: {label: 'midsize pickup', len: 5.40, width: 1.91, height: 1.80, wb: 3.23, over: .93, wheelR: .385, tyre: .255, rim: .245, sill: .40, clad: true, rails: false,
    top: [[0, .96], [.15, 1.04], [1.15, 1.14], [2.0, 1.15], [3.8, 1.17], [5.40, 1.18]], cowl: 1.2, header: 1.92, tail: 3.62, glassEnd: 3.80, rear: 'bed', bed: [3.94, 5.31],
    windows: [[.03, .48], [.52, .95]], privacy: 1, seams: [1.34, 2.42, 3.4], face: 'truck', tailStyle: 'post', boxy: true},
  van: {label: 'high-roof cargo van', len: 5.98, width: 2.06, height: 2.55, wb: 3.75, over: 1.02, wheelR: .355, tyre: .235, rim: .205, sill: .3, clad: true, rails: false,
    top: [[0, .92], [.15, 1.04], [.85, 1.30], [1.5, 1.28], [2.6, 1.28], [5.98, 1.28]], cowl: .78, header: 1.62, tail: 5.88, glassEnd: 5.94, rear: 'hatch', slab: true,
    windows: [[.035, .215]], privacy: 9, seams: [1.3, 2.22, 3.6], face: 'slim', tailStyle: 'post', boxy: true},
};
// Angular compact crossover: square shoulders, upright tail.
SPECS.crossoverB = {...SPECS.crossover, label: 'angular compact crossover', len: 4.60, width: 1.855, height: 1.70, wb: 2.69, over: .92, wheelR: .368, sill: .29,
  top: [[0, .97], [.18, 1.03], [1.1, 1.10], [1.9, 1.10], [3.4, 1.13], [4.60, 1.17]], cowl: 1.07, header: 1.90, tail: 4.20, glassEnd: 4.53, windows: [[.014, .38], [.42, .73], [.79, .95]], seams: [1.28, 2.36, 3.3], face: 'hex', tailStyle: 'slim'};
// Low crossover with a falling roof.
SPECS.crossCoupe = {...SPECS.crossover, label: 'coupe-roof crossover', len: 4.64, width: 1.82, height: 1.56, wb: 2.70, over: .94, wheelR: .355, sill: .26, rails: false,
  top: [[0, .84], [.25, .91], [1.15, 1.0], [1.9, 1.02], [3.4, 1.07], [4.64, 1.12]], cowl: 1.14, header: 2.0, tail: 3.92, glassEnd: 4.55, windows: [[.014, .42], [.455, .82]], seams: [1.34, 2.42, 3.36], face: 'split', tailStyle: 'bar'};
// Full-size body-on-frame SUV.
SPECS.suvXL = {label: 'full-size SUV', len: 5.35, width: 2.06, height: 1.93, wb: 3.07, over: 1.0, wheelR: .405, tyre: .275, rim: .285, sill: .36, clad: false, rails: true, chrome: true,
  top: [[0, 1.05], [.12, 1.12], [1.25, 1.22], [2.0, 1.22], [3.8, 1.24], [5.35, 1.25]], cowl: 1.34, header: 2.04, tail: 5.02, glassEnd: 5.27, rear: 'hatch',
  windows: [[.014, .33], [.365, .655], [.69, .965]], privacy: 1, seams: [1.46, 2.58, 3.66], face: 'xl', tailStyle: 'post', boxy: true};
// Upright off-roader: flat panels, round lamps, wide flares, spare wheel on the tailgate.
SPECS.offroad = {label: 'boxy 4x4', len: 4.72, width: 1.88, height: 1.86, wb: 3.0, over: .72, wheelR: .41, tyre: .265, rim: .225, sill: .44, clad: true, rails: false, spare: true,
  top: [[0, 1.12], [.12, 1.17], [1.3, 1.24], [2.0, 1.24], [3.4, 1.24], [4.72, 1.24]], cowl: 1.42, header: 1.80, tail: 4.62, glassEnd: 4.68, rear: 'hatch',
  windows: [[.016, .34], [.385, .66], [.705, .96]], privacy: 1, seams: [1.44, 2.5, 3.42], face: 'round', tailStyle: 'box', boxy: true};
// The other full-size pickup: blacked-out face, squarer lamps, no chrome.
SPECS.pickupB = {...SPECS.pickup, label: 'full-size pickup, dark trim', len: 5.92, wb: 3.75, height: 1.97, clad: true, chrome: false, face: 'truckB',
  top: [[0, 1.08], [.10, 1.15], [1.2, 1.27], [2.1, 1.28], [4.2, 1.29], [5.92, 1.30]]};
Object.assign(SPECS.pickup, {chrome: true}); Object.assign(SPECS.suv3, {chrome: true}); Object.assign(SPECS.sedanM, {chrome: true}); Object.assign(SPECS.minivan, {chrome: true});
SPECS.sedanM.face = 'sedan';
for (const S of Object.values(SPECS)) if (S.windows[0][0] > .02 && !S.slab) S.windows = [[.014, S.windows[0][1]], ...S.windows.slice(1)]; // slim windscreen pillars
SPECS.police = {...SPECS.suv3, label: 'patrol SUV', rails: false, steel: true, chrome:false};
// Match the police sim's existing footprint, axles, wheel contact and collision class.
// A long-hood four-door sedan body is visually distinct; the roof is lower.
SPECS.policeSedan = {...SPECS.sedanM, label:'patrol sedan', len:4.98,width:1.99,height:1.53,wb:2.96,over:.92,
  wheelR:.385,tyre:.255,rim:.27,steel:true,chrome:false,rails:false,sill:.235,
  top:[[0,.81],[.25,.86],[1.34,1.025],[2.15,1.035],[3.65,1.06],[4.48,1.08],[4.98,1.045]],
  cowl:1.34,header:2.11,tail:3.66,glassEnd:4.43,seams:[1.45,2.58,3.67],face:'slim',tailStyle:'bar',
  windows:[[.014,.40],[.435,.79],[.82,.95]]};
SPECS.taxi = {...SPECS.sedanM, label: 'taxi sedan'};
// Original unbadged designs. Longitudinal stations are measured from the nose.
// Power and handling are game tuning, not manufacturer specifications.
const tour = (label, mass, power, maxSpeed, grip, accel) => ({
  label, tune:{mass,power:power*1000,maxSpeed,grip,accel,brake:9.3*grip,soft:1/grip,drag:.305}
});
SPECS.regent = {...SPECS.sedanM,...tour('Merceden-Benz E350',1770,185,59,1.02,4.9),
  len:5.02,width:1.91,height:1.48,wb:2.98,over:.91,rim:.26,
  top:[[0,.76],[.23,.85],[1.48,.958],[3,.99],[4.53,1.04],[5.02,.98]],
  cowl:1.47,header:2.29,tail:3.62,glassEnd:4.52,seams:[1.53,2.62,3.72],face:'crest',tailStyle:'slim'};
SPECS.regentS = {...SPECS.regent,...tour('Merceden-Benz E63 AMG-X',1820,412,78,1.17,7.1),
  height:1.436,rim:.279,tyre:.27,chrome:false,face:'blade',tailStyle:'bar',aero:'lip'};
SPECS.summit = {...SPECS.sedanC,...tour('BMV 330i',1510,154,58,1.04,5.1),
  len:4.73,width:1.835,height:1.43,wb:2.85,over:.82,chrome:true,
  top:[[0,.71],[.25,.8],[1.33,.92],[2.4,.94],[4.3,.99],[4.73,.95]],
  cowl:1.42,header:2.13,tail:3.48,glassEnd:4.23,seams:[1.44,2.46,3.45],face:'twin',tailStyle:'slim'};
SPECS.summitR = {...SPECS.summit,...tour('BMV M3 Competition',1610,365,75,1.19,7.5),
  width:1.92,height:1.395,rim:.271,tyre:.27,chrome:false,face:'twinR',aero:'lip',tailStyle:'corner'};
SPECS.seneca = {...SPECS.sedanC,...tour('Porsen 911 Carrera S',1460,285,73,1.17,6.6),
  len:4.48,width:1.88,height:1.306,wb:2.47,over:.98,wheelR:.34,tyre:.27,rim:.263,sill:.19,
  top:[[0,.663],[.28,.756],[.98,.858],[1.8,.836],[2.83,.866],[3.52,.94],[4.48,.83]],
  cowl:1.19,header:1.89,tail:2.74,glassEnd:4.19,windows:[[.014,.57],[.607,.89]],seams:[1.34,2.73],face:'oval',tailStyle:'bar'};
SPECS.senecaRS = {...SPECS.seneca,...tour('Porsen 911 GT3 RS',1390,383,83,1.28,8.2),
  width:1.94,tyre:.298,rim:.275,height:1.277,aero:'wing'};
SPECS.strada = {...SPECS.sedanC,...tour('Lambardini Huracano V10',1500,445,87,1.23,8.3),
  len:4.58,width:1.96,height:1.205,wb:2.65,over:1.04,wheelR:.336,tyre:.294,rim:.272,sill:.19,
  top:[[0,.56],[.3,.646],[1.04,.814],[1.62,.806],[2.55,.855],[3.35,.977],[4.58,.918]],
  cowl:.84,header:2.07,tail:2.78,glassEnd:3.49,windows:[[.014,.67],[.71,.863]],seams:[1.44,2.79],face:'wedge',tailStyle:'slim',aero:'vent'};
SPECS.stradaSV = {...SPECS.strada,...tour('Lambardini Aventador SV-X',1550,545,93,1.29,8.9),
  len:4.83,width:2.02,wb:2.78,over:1.07,tyre:.309,rim:.28,glassEnd:3.55,
  top:[[0,.58],[.27,.65],[1.07,.83],[1.6,.805],[2.6,.88],[3.5,.98],[4.83,.91]],aero:'wing',tailStyle:'bar'};
// Model keys, not badges or row order, identify saved cars. Sizes and performance
// are gameplay targets. Each row sets a donor, L/W/H/wheelbase (cm), kW and traffic weight.
const ranges = [
 ['Merceden-Benz','blade','bar',[
 ['c300','C300', 'regent',475,182,144,287,190,38],['g63','G63 AMG-X','offroad',486,198,189,290,430,2],['gle','GLE 450','suv3',493,196,177,299,280,22],['s580','S580','regent',527,193,150,321,365,8]]],
 ['BMV','twin','corner',[
 ['m5','M5 CS','summitR',501,195,145,300,475,4],['x5','X5 40i','crossoverB',494,200,175,298,280,30],['x3','X3 30i','crossover',472,190,166,286,185,48]]],
 ['Porsen','oval','bar',[
 ['cayman','Caymen GT4','senecaRS',443,181,127,248,305,3],['taycan','Taykan Turbo','regentS',497,197,139,290,510,4,'slim'],['cayenne','Cayen S','crossCoupe',491,198,168,290,344,15,'wide']]],
 ['Lambardini','wedge','slim',[
 ['urus','Urusso S','crossCoupe',511,201,164,300,480,1,'split'],['revu','Revolto V12','strada',493,204,117,278,690,1]]],
 ['Toyoda','slim','corner',[
 ['camry','Camri SE','sedanM',489,184,144,282,168,280],['corolla','Corola LE','sedanC',463,178,144,270,125,255],['rav','RAV-5','crossoverB',460,186,169,269,150,310],['highland','Highlander X','suv3',496,193,175,285,195,136],['tacoma','Tacomo TRD','midpickup',542,196,188,335,208,190],['tundra','Tundro','pickup',590,204,197,370,290,82],['supra','GR Supria','seneca',439,186,129,247,285,6,'split'],['sienna','Siena XLE','minivan',518,199,177,306,182,66]]],
 ['Hondo','wide','corner',[
 ['civic','Civik Sport','sedanC',467,180,141,274,135,245],['typeR','Civik Type R','hatch',456,189,141,274,235,9],['accord','Acord EX','sedanM',497,186,145,283,150,195],['crv','CR-XV','crossover',470,187,168,270,148,280],['pilot','Pilote','suv3',508,199,180,289,215,92],['odyssey','Odyssei','minivan',521,200,177,300,207,80]]],
 ['Forde','bold','box',[
 ['f150','F-155 XLT','pickup',589,203,195,369,290,390],['raptor','F-155 Raptor R','pickupB',594,213,202,369,520,19],['ranger','Rangr','midpickup',536,192,186,327,202,110],['mustang','Mustangue GT','summitR',481,192,138,272,360,35,'bold'],['bronco','Bronko','offroad',481,193,187,295,228,52],['explorer','Explor XLT','suv3',505,200,178,302,224,157],['escape','Escapade','crossover',460,188,166,271,135,138]]],
 ['Chevrolett','split','box',[
 ['silver','Silverado 1550','pickup',589,206,193,375,265,315],['colorado','Colorada','midpickup',541,191,181,333,228,104],['tahoe','Tahoe LT-X','suvXL',535,206,193,307,265,90],['equinox','Equinex','crossover',466,185,168,273,130,190],['malibu','Malibu LT-X','sedanM',492,185,146,283,120,94],['camaro','Camero SS','summitR',478,190,135,281,338,20,'slim'],['vette','Corvetta C8','strada',464,194,123,272,370,9,'wedge']]],
 ['GMCX','xl','box',[['sierra','Sierra 1550','pickup',591,206,195,375,315,192],['yukon','Yukon Denali X','suvXL',534,206,195,307,315,54],['terrain','Terrain X','crossoverB',465,184,167,273,131,69]]],
 ['Ramm','truckB','box',[['ram15','1500 Rebel X','pickupB',593,208,198,367,310,255],['ram25','2500 Hemi X','pickup',605,209,202,379,320,60]]],
 ['Dodje','slim','bar',[['charger','Charger RT-X','regentS',505,192,147,305,275,49],['hellcat','Challenger Hellkat','summitR',503,199,145,295,535,10,'bold'],['durango','Durango RT-X','suv3',509,194,181,305,268,57]]],
 ['Jeepe','round','box',[['wrangler','Wranglr Rubicon','offroad',479,190,186,301,213,141],['cherokee','Grand Cheroki','crossoverB',493,197,180,296,220,166,'bold'],['gladiator','Gladiator X','midpickup',553,188,189,349,215,46],['compass','Kompass','crossover',441,182,165,264,145,81,'bold']]],
 ['Chryslar','wide','slim',[['c300s','300 S','regent',504,191,149,305,225,34],['pacifica','Pacifica S','minivan',518,202,177,309,216,61]]],
 ['Nissin','hex','corner',[['altima','Altima SR-X','sedanM',490,185,145,282,141,148],['sentra','Sentro','sedanC',464,182,144,271,118,104],['rogue','Rouge SV','crossoverB',465,184,169,271,150,175],['gtr','GT-R35','summitR',471,190,137,278,422,4],['z400','Z 400','seneca',439,185,132,255,298,7,'wide']]],
 ['Subara','hex','corner',[['wrx','WR-X STI','summitR',466,183,145,267,232,45],['outback','Outbak XT','wagon',487,188,167,275,193,204],['forester','Forestr','crossoverB',465,182,173,267,135,175],['cross','Crosstrek X','wagon',448,180,161,267,130,163],['brz','BR-Z','seneca',428,178,131,258,170,11,'wide']]],
 ['Mazdo','hex','slim',[['mx5','MX-5 Miatta','seneca',401,175,125,232,135,21,'slim'],['maz3','3 Sport','hatch',446,180,144,273,140,88],['cx5','CX-50S','crossover',458,185,168,270,141,138]]],
 ['Hyundia','split','bar',[['elantra','Elantra N-X','sedanC',470,183,142,272,144,122],['sonata','Sonatta','sedanM',491,186,145,284,158,95],['tucson','Tucson X','crossoverB',464,187,167,276,139,146],['ioniq','Ioniq Five','crossCoupe',464,189,161,300,235,35]]],
 ['Kiya','bold','bar',[['k5','K5 GT-X','sedanM',490,186,144,285,216,67],['soul','Soul X','hatch',423,180,158,260,114,120],['sportage','Sportaj','crossover',467,187,166,276,141,123],['telluride','Telluride SX-X','suv3',501,199,175,290,217,74]]],
 ['Volkswagenz','wide','slim',[['golf','Golf GT-X','hatch',429,179,145,263,180,155],['jetta','Jetta GL-X','sedanC',474,180,146,269,117,90],['tiguan','Tiguan S-X','crossover',473,184,168,279,139,64]]],
 ['Audin','hex','corner',[['a4','A4 Quatra','sedanC',476,185,143,282,190,42],['rs6','RS6 Avante','wagon',500,195,149,293,450,4],['q5','Q5 Quatra','crossover',469,189,166,282,195,46],['r8','R8 V10 Plus-X','strada',445,194,124,265,450,2,'wedge']]],
 ['Lexis','hex','slim',[['is','IS 350X','summit',471,184,144,280,231,33],['es','ES 350X','regent',497,187,145,287,226,46],['rx','RX 350X','crossover',489,192,170,285,205,57],['lx','LX 600X','suvXL',510,199,189,285,305,7]]],
 ['Acuro','hex','corner',[['tlx','TL-X Type S','summitR',495,191,143,287,265,23],['mdx','MD-X','suv3',504,200,171,289,215,49],['integra','Integra S-X','hatch',459,183,141,273,210,28]]],
 ['Infinité','wide','corner',[['q50','Q50 Red S','regent',480,182,144,285,298,27],['qx60','QX60 Luxe-X','suv3',503,198,177,290,220,32]]],
 ['Cadillax','bold','post',[['escalade','Escalade V-X','suvXL',539,206,194,307,510,19],['ct5','CT5 Darkwing','regentS',495,189,145,295,495,7],['xt5','XT5 Luxe','crossover',482,190,168,286,231,31]]],
 ['Lincolne','crest','bar',[['navigator','Navigator L-X','suvXL',552,205,194,322,330,15],['aviator','Aviator X','suv3',506,202,177,302,298,16]]],
 ['Buicke','wide','slim',[['encore','Encore GX-S','crossover',443,181,164,266,116,60],['enclave','Enclave X','suv3',518,202,177,307,230,40]]],
 ['Volva','wide','post',[['xc90','XC90 T-X','suv3',495,193,178,298,240,27],['xc60','XC60 T-X','crossover',472,190,166,286,192,36],['v60','V60 Cross X','wagon',478,187,154,287,190,18]]],
 ['Teslo','slim','bar',[['model3','Model III','sedanC',472,185,144,288,235,116],['modely','Model YX','crossCoupe',476,192,163,289,270,127],['plaid','Model S Plaide','regentS',502,199,144,296,685,8]]],
 ['Rivion','round','bar',[['r1t','R1-T','midpickup',551,201,188,345,445,12],['r1s','R1-S','suvXL',510,201,195,307,445,12]]],
 ['Range Rovera','xl','slim',[['range','Vogue P530X','suvXL',505,205,187,300,390,12],['defender','Defendr 110','offroad',495,200,194,302,295,16]]],
 ['Jaguaro','wide','slim',[['ftype','F-Type R-X','seneca',447,192,131,262,425,3],['fpace','F-Pace S-X','crossCoupe',475,194,166,287,290,10]]],
 ['Mitsuboshi','split','corner',[['evo','Lancer Evo XI','summitR',457,181,148,265,225,9],['outlander','Outlandr','suv3',472,186,175,271,138,52]]],
 ['Genesys','hex','slim',[['g70','G70T','summit',468,185,140,284,270,15],['gv80','GV80T','crossoverB',494,198,172,296,278,15]]],
 ['Minni','round','box',[['cooper','Cooper S-X','hatch',395,176,144,250,149,68],['countryman','Countryman X','crossoverB',444,184,166,269,180,24]]],
 ['Ferraro','slim','corner',[['f8','F8 Tributa','strada',461,198,122,265,530,2],['sf90','SF90 Strado','stradaSV',470,197,121,266,650,1],['roma','Roma GT-X','seneca',466,197,131,267,456,2]]],
 ['McLarenne','split','slim',[['720','720-X','strada',454,193,120,267,535,2],['p1','P-1 GTR','stradaSV',465,197,119,267,680,1]]],
 ['Bugattié','oval','bar',[['chiron','Chiron X','strada',455,204,123,271,850,1,'crest'],['veyron','Veyronne','strada',448,200,123,271,740,1,'crest']]],
 ['Aston Marten','wide','slim',[['db12','DB-12 GT','seneca',476,195,130,281,500,2],['vantage','Vantaj','seneca',449,194,128,270,480,2]]],
 ['Bentleigh','crest','slim',[['continental','Continental GT-X','regentS',485,197,140,285,480,3],['bentayga','Bentayga S-X','crossoverB',513,200,174,300,405,3]]],
 ['Rolls-Royse','blade','slim',[['phantom','Phantom VIII-X','regent',557,202,162,345,415,1],['cullinan','Cullinan X','suvXL',535,200,184,329,421,2]]],
 ['Maseratti','blade','corner',[['ghibli','Ghibli S-X','regent',497,195,146,300,316,6],['levante','Levante X','crossCoupe',499,198,169,300,335,5]]],
 ['Alfa Roméo','hex','corner',[['giulia','Giulia Quadra','summitR',464,187,143,282,375,10],['stelvio','Stelvio X','crossover',469,191,168,282,208,13]]]
];
const keyed=new Map(), pools={};
const codeOf=text=>[...text].reduce((v,c)=>Math.imul(v^c.charCodeAt(0),16777619)>>>0,2166136261);
const paints=[0x294e75,0xac1918,0xadb8bd,0x343941,0xdce0df,0x295444,0x24458e,0x864130];
for(const [make,nose,tail,models] of ranges) for(const [id,model,base,L,W,H,B,kw,weight,custom] of models){
  const d=SPECS[base],len=L/100,width=W/100,height=H/100,wb=B/100;
  const kind=d.bed?'pickup':base==='hatch'?'hatch':d.rear==='hatch'?'suv':'sedan';
  const x=n=>n*len/d.len, y=n=>n*height/d.height;

  const exotic=base.startsWith('strada'),coupe=['mustang','camaro','hellcat','gtr','continental'].includes(id);
  const electric=['Teslo','Rivion'].includes(make)||id==='ioniq';
  // Curb mass estimate from the body envelope in cubic metres.
  const density=kind==='pickup'?99:kind==='suv'?113:kind==='hatch'?109:121;
  const mass=Math.round(len*width*height*density+(electric?315:0)+(kw>=300?98:0));
  const ratio=kw/mass;
  const face=custom||(kind==='pickup'&&!['Jeepe','Rivion'].includes(make)?d.face:nose);
  const tune=tour(make+' '+model,mass,kw,Math.round(Math.min(kind==='pickup'?56:kind==='suv'?78:106,35+ratio*163)),
    Math.min(1.33,(kind==='suv'?.85:kind==='pickup'?.82:.94)+ratio*1.24),
    Math.min(electric?10:9.2,1.65+ratio*(electric?36:29)));
  tune.tune.drag=kind==='pickup'?.48:kind==='suv'?.405:electric?.235:.305;
  const code=codeOf(id);
  if(SPECS[id]||keyed.has(code))throw Error('Duplicate model '+id);
  const s={...d,...tune,make,model,kind,weight,code,face,base,electric,len,width,height,wb,
    over:(len-wb)*d.over/(d.len-d.wb),bed:d.bed?.map(x),top:d.top.map(([a,b])=>[x(a),y(b)]),
    cowl:x(d.cowl),header:x(d.header),tail:x(d.tail),glassEnd:x(d.glassEnd),seams:d.seams.map(x),
    tailStyle:d.bed?'post':tail,chrome:kw<300&&!electric&&d.chrome,
    rim:Math.min(d.wheelR-.056,d.rim+(kw>290?.015:0)),tyre:d.tyre*(kw>290?1.05:1),
    paint:exotic?0xd51b16:paints[code%paints.length]};
  if(coupe){
    s.cowl+=.11;s.header+=.09;s.tail-=.31;s.glassEnd-=.12;
    s.windows=[[.014,.60],[.65,.91]];s.seams=[s.cowl+.11,s.cowl+1.54];
  }
  if(['wrx','evo','typeR','gtr'].includes(id))s.aero='wing';
  if(['f8','sf90','chiron','veyron','720','revu'].includes(id))s.aero='vent';
  if(['g63','defender'].includes(id))s.spare=true;
  if(['mx5','brz','supra','z400','roma','db12','vantage','ftype'].includes(id)){
    s.cowl+=.19;s.header+=.15;s.tail+=.12;s.glassEnd-=.16;
    s.seams=s.seams.map(v=>v+.18);
  }
  SPECS[id]=s; keyed.set(code,id);
  const pool=pools[kind]??={sum:0,entries:[]};
  pool.sum+=weight;pool.entries.push([pool.sum,s]);
}
for(const [name,make] of Object.entries({regent:'Merceden-Benz',regentS:'Merceden-Benz',summit:'BMV',summitR:'BMV',seneca:'Porsen',senecaRS:'Porsen',strada:'Lambardini',stradaSV:'Lambardini'})){
  const s=SPECS[name];s.kind='sedan';s.make=make;s.model=s.label.slice(make.length+1);
}
// Reserve numbers beyond all old uint32 variants. The low byte keeps wheel and plate variety.
const encoded=(s,seed)=>4294967296+s.code*256+(seed&255);
export function fleetVariant(kind,id){
  const seed=trafficVariant(id),pool=pools[kind];
  if(!pool||SPECS[bodyFor(kind,seed)]?.tune||seed%5===0)return seed;
  const n=trafficVariant(seed^0x9e3779b9)%pool.sum;
  return encoded(pool.entries.find(([end])=>n<end)[1],seed);
}

export const BODIES = {...SPECS};
// Municipal plow truck: a big conventional cab with the same doors, glass and lamps, plus dump box and blade (heavy()).
SPECS.plow = {label: 'plow truck', len: 6.60, width: 2.36, height: 2.72, wb: 3.95, over: 1.25, wheelR: .52, tyre: .30, rim: .29, sill: .78, clad: true, rails: false, steel: true, heavy: true, chrome: false,
  top: [[0, 1.60], [.15, 1.70], [1.4, 1.86], [2.1, 1.82], [3.2, 1.82], [6.60, 1.50]], cowl: 1.55, header: 1.95, tail: 3.10, glassEnd: 3.20, rear: 'bed', bed: [3.34, 6.5],
  windows: [[.02, .90]], privacy: 9, seams: [1.72, 2.96], face: 'truckB', tailStyle: 'box', boxy: true};
// Game kind -> bodies with relative weights (an estimate inside each DMV body type).
export const STYLES = {suv: [['crossover', 5], ['crossoverB', 5], ['crossCoupe', 2], ['suv3', 3], ['wagon', 2], ['suvXL', 1], ['offroad', 1], ['minivan', 1]], sedan: [['sedanM',4585],['sedanC',4010],['regent',620],['summit',500],
    ['summitR',105],['regentS',80],['seneca',65],['senecaRS',25],['strada',7],['stradaSV',3]], hatch: [['hatch', 20]],
  pickup: [['pickup', 8], ['pickupB', 7], ['midpickup', 5]], van: [['van', 20]], police: [['police', 10],['policeSedan',10]], taxi: [['taxi', 20]]};
// Mix the entire spawn id so adjacent traffic slots don't share trims.
export function trafficVariant(id) {
  let x=Math.imul(id ^ (id>>>16),0x7feb352d);
  x=Math.imul(x ^ (x>>>15),0x846ca68b);
  return (x ^ (x>>>16))>>>0;
}
const weights=Object.fromEntries(Object.entries(STYLES).map(([k,l])=>[k,l.reduce((n,[,w])=>n+w,0)]));
export function bodyFor(kind, variant = 0) {
  if(kind==='police')return (variant>>>0)&1?'policeSedan':'police';
  if(variant>=4294967296){
    const id=keyed.get(Math.floor((variant-4294967296)/256));
    if(id&&SPECS[id].kind===kind)return id;
  }
  const list = STYLES[kind]; if (!list) return null;
  let n = Math.abs(Math.imul((variant | 0) + 7, 2654435761 | 0) >>> 8) % weights[kind];
  for (const [name, w] of list) if ((n -= w) < 0) return name;
  return list[0][0];
}

// --- mesh builder: triangles by material, smoothed across materials with a crease angle ---------------------
class Mesh {
  constructor() { this.tris = []; this.set = 0; this.door=0; }
  tri(a, b, c, hint, mat, color, uv) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], L = Math.hypot(...n);
    if (L < 1e-8) return; // collapsed (a level clamped to the wheel arch, a fan's centre)
    const flip = hint && n[0] * hint[0] + n[1] * hint[1] + n[2] * hint[2] < 0;
    this.tris.push({p: flip ? [a, c, b] : [a, b, c], uv: uv ? (flip ? [uv[0], uv[2], uv[1]] : uv) : null, n: flip ? n.map(x => -x) : n, L, mat, color, set: this.set, door:this.door});
  }
  quad(a, b, c, d, hint, mat, color, uv) {
    this.tri(a, b, c, hint, mat, color, uv && [uv[0], uv[1], uv[2]]); this.tri(a, c, d, hint, mat, color, uv && [uv[0], uv[2], uv[3]]);
  }
  // Both sides of the car.
  quad2(a, b, c, d, h, mat, color) {
    this.quad(a, b, c, d, h, mat, color); const m = p => [-p[0], p[1], p[2]]; this.quad(m(a), m(b), m(c), m(d), h && m(h), mat, color);
  }
  box(cx, cy, cz, sx, sy, sz, mat, color, {taper = 0, lean = 0} = {}) { // taper: narrower top; lean: top shifted in z
    this.set++; const P = (i, j, k) => [cx + i * sx / 2 * (j > 0 ? 1 - taper : 1), cy + j * sy / 2, cz + k * sz / 2 + (j > 0 ? lean : 0)];
    for (const s of [-1, 1]) {
      this.quad(P(s, -1, -1), P(s, 1, -1), P(s, 1, 1), P(s, -1, 1), [s, 0, 0], mat, color);
      this.quad(P(-1, s, -1), P(1, s, -1), P(1, s, 1), P(-1, s, 1), [0, s, 0], mat, color);
      this.quad(P(-1, -1, s), P(1, -1, s), P(1, 1, s), P(-1, 1, s), [0, 0, s], mat, color);
    }
  }
  // Rounded blob (superellipsoid) for mirrors and headrests.
  blob(cx, cy, cz, sx, sy, sz, mat, color, n = 10, e = .55) {
    this.set++; const f = (v, k) => Math.sign(v) * Math.abs(v) ** k;
    const P = (a, b) => [cx + sx / 2 * f(Math.cos(b), e) * f(Math.cos(a), e), cy + sy / 2 * f(Math.sin(b), e), cz + sz / 2 * f(Math.cos(b), e) * f(Math.sin(a), e)];
    const A = range(0, Math.PI * 2, n), B = range(-Math.PI / 2, Math.PI / 2, Math.max(4, n >> 1));
    for (let j = 0; j < B.length - 1; j++) for (let i = 0; i < n; i++) { const q = [P(A[i], B[j]), P(A[i + 1], B[j]), P(A[i + 1], B[j + 1]), P(A[i], B[j + 1])];
      this.quad(...q, [0, 1, 2].map(k => q.reduce((s, p) => s + p[k], 0) / 4 - [cx, cy, cz][k]), mat, color); }
  }
  // {material: {position, normal, uv, color}} as flat arrays.
  build(crease = 38, doorFlags=false) {
    const cos = Math.cos(crease * Math.PI / 180), at = new Map(), key = (p, s) => s + ':' + Math.round(p[0] * 5e3) + ',' + Math.round(p[1] * 5e3) + ',' + Math.round(p[2] * 5e3);
    for (const t of this.tris) for (const p of t.p) { const k = key(p, t.set); (at.get(k) || at.set(k, []).get(k)).push(t); }
    const out = {};
    for (const t of this.tris) {
      const o = out[t.mat] ||= {position: [], normal: [], uv: [], color: []};
      if(doorFlags)(o.doorZones||=[]).push(t.door||0);
      t.p.forEach((p, i) => {
        let x = 0, y = 0, z = 0;
        for (const q of at.get(key(p, t.set))) if ((q.n[0] * t.n[0] + q.n[1] * t.n[1] + q.n[2] * t.n[2]) / (q.L * t.L) > cos) { x += q.n[0]; y += q.n[1]; z += q.n[2]; }
        const L = Math.hypot(x, y, z) || 1; o.position.push(...p); o.normal.push(x / L, y / L, z / L); o.uv.push(...(t.uv ? t.uv[i] : [0, 0])); o.color.push(...(t.color || [1, 1, 1]));
      });
    }
    for (const o of Object.values(out)) for (const k of Object.keys(o)) o[k] = k==='doorZones'?new Uint8Array(o[k]):new Float32Array(o[k]);
    return out;
  }
}

// Vertex colours (linear) for the shared plastics and metal materials.
const C = {black: [.012, .012, .013], plastic: [.022, .023, .024], seam: [.006, .006, .006], tyre: [.016, .016, .017], cabin: [.03, .03, .032], seat: [.045, .044, .043], liner: [.16, .155, .15],
  well: [.007, .007, .007], silver: [.5, .51, .52], chrome: [.72, .73, .75], dark: [.045, .047, .05], disc: [.26, .26, .27], bedliner: [.018, .018, .018], lens: [.02, .022, .025], white: [.72, .73, .74], redLens: [.16, .006, .008]};

// Half plan outline, front centre -> corner -> side -> corner -> rear centre. `sides`: fractions along the side.
function outline({F, B, W, wF, wR, bowF, bowR, rF, rR, flank}, nEnd, nCorner, sides) {
  const pts = [], xa = wF - rF, xb = wR - rR, bez = (a, c, b, t) => [0, 1].map(i => (1 - t) ** 2 * a[i] + 2 * t * (1 - t) * c[i] + t * t * b[i]);
  const end = (Z, s, bow, x0, w, r) => { // s = +1 front, -1 rear
    const za = Z - s * bow, c = [w, za - s * 2 * bow / x0 * r], e = [w, c[1] - s * r * 1.15];
    return {face: range(0, 1, nEnd).map(t => [x0 * t, Z - s * bow * t * t]), corner: range(0, 1, nCorner).slice(1).map(t => bez([x0, za], c, e, t)), e};
  };
  const f = end(F, 1, bowF, xa, wF, rF), r = end(B, -1, bowR, xb, wR, rR), side = [];
  for (const t of sides) { const z = lerp(f.e[1], r.e[1], t), x = t < .5 ? W - (W - wF) * (1 - 2 * t) ** 2 : W - (W - wR) * (2 * t - 1) ** 2; side.push([x-(flank?flank(z)*Math.sin(Math.PI*t)**.4:0), z]); }
  const inner = side.filter((_, i) => sides[i] > 1e-6 && sides[i] < 1 - 1e-6);
  for (const p of [...f.face, ...f.corner, ...inner, ...r.corner.slice().reverse(), ...r.face.slice().reverse()]) pts.push(p);
  const n = pts.length, front = nEnd + nCorner, rear = n - 1 - front;
  return {pts: pts.map(([x, z], i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; let nx = -(b[1] - a[1]), nz = b[0] - a[0];
    if (i === 0) { nx = 0; nz = 1; } if (i === n - 1) { nx = 0; nz = -1; } const L = Math.hypot(nx, nz) || 1; return {x, z, nx: nx / L, nz: nz / L};
  }), nEnd, nCorner, front, rear, zSide: [f.e[1], r.e[1]]};
}

// Lower-body section shapes: [height fraction, inset from the outline].
const SECTION = {
  side: curve([[0, .075], [.10, .03], [.20, .004], [.28, .010], [.42, .021], [.60, .013], [.72, .0], [.755, .005], [.79, .021], [.90, .025], [.96, .037], [1, .062]]),
  sideBoxy: curve([[0, .05], [.08, .018], [.2, .002], [.28, .008], [.45, .016], [.62, .011], [.72, .0], [.755, .004], [.79, .016], [.9, .019], [.965, .03], [1, .052]]),
  front: curve([[0, .085], [.12, .02], [.34, .0], [.5, .008], [.62, .022], [.82, .045], [.92, .065], [.97, .09], [1, .13]]),
  wedge: curve([[0,.036],[.10,.004],[.28,0],[.49,.038],[.62,.056],[.76,.11],[.97,.218],[1,.242]]),
  frontBoxy: curve([[0, .07], [.12, .01], [.32, .0], [.40, .03], [.9, .045], [.96, .07], [1, .12]]),
  rear: curve([[0, .09], [.14, .02], [.36, .0], [.44, .035], [.58, .055], [.92, .045], [.97, .055], [1, .085]]),
  rearDeck: curve([[0, .10], [.14, .02], [.42, .0], [.54, .035], [.75, .05], [.93, .012], [.97, .012], [1, .05]]),
};
const LEVELS = [0, .05, .1, .15, .2, .25, .32, .4, .47, .55, .63, .69, .72, .755, .79, .84, .9, .94, .97, .985, 1], LEVELS_LO = [0, .1, .2, .42, .72, .79, .97, 1];

// Original hand-directed vehicle surfaces, not scans or copies. The first
// four bodies have independent section/plan/hood/cockpit designs. All lengths,
// axles, driver placement and door pivots remain those of the registered car.
// Values: front/rear corner radii in metres; bow; corner-width reductions;
// vertical tumble adjustment, side scallop and hood crown; fascia authoring.
export const HAND_CAR_ART = Object.freeze({
  sedanM:{plan:[.335,.275,.170,.097,.082,.061],tumble:.026,waist:.040,shoulder:.016,hood:.038,crease:.022,roof:.031,
    face:{hx:.545,out:.56,mid:[.76,.875],h:.151,sq:.28,grille:[.43,.31,.73,.15,5],intake:[.59,.08,.25,.10]}, trim:'executive', wheels:5, upholstery:[.105,.076,.050]},
  crossover:{plan:[.29,.22,.126,.077,.052,.038],tumble:-.012,waist:.029,shoulder:.017,hood:.032,crease:.016,roof:.029,
    face:{hx:.48,out:.64,mid:[.75,.88],h:.176,sq:.31,grille:[.46,.43,.79,.073,5],intake:[.64,.11,.32,.16]}, trim:'outdoor', wheels:6, upholstery:[.049,.056,.062]},
  pickup:{plan:[.175,.115,.068,.041,.032,.018],tumble:-.008,waist:.024,shoulder:.013,hood:.057,crease:.023,roof:.026,
    face:{hx:.60,out:.29,mid:[.73,.78],h:.27,sq:.88,grille:[.56,.39,.88,.027,4],intake:[.45,.15,.25,-.02]},trim:'utility',wheels:6,upholstery:[.073,.064,.049]},
  hatch:{plan:[.27,.23,.143,.095,.068,.043],tumble:.011,waist:.035,shoulder:.010,hood:.026,crease:.014,roof:.031,
    face:{hx:.47,out:.54,mid:[.77,.87],h:.162,sq:.20,grille:[.43,.65,.81,.05,2],intake:[.65,.13,.49,.11]},trim:'sport',wheels:5,upholstery:[.038,.045,.050]}
});
export const VEHICLE_ART=Object.freeze({...INDIVIDUAL_CAR_ART,...HAND_CAR_ART,
  policeSedan:{plan:[.31,.24,.144,.083,.062,.047],tumble:.021,waist:.029,shoulder:.019,hood:.046,crease:.018,roof:.032,
    face:{hx:.52,out:.59,mid:[.77,.89],h:.132,sq:.52,grille:[.45,.39,.77,.045,4],intake:[.62,.09,.28,.10]},trim:'sport',wheels:5,upholstery:[.055,.058,.063]}
});
function artFor(name) { return VEHICLE_ART[name] || null; }

// Interior is a closed and curved, cross-sectioned dash with layered switches,
// inset vents, instrument binnacle, centre stack and seat cushions. Existing
// door skin still owns its animation; every fixed instrument remains fixed.
function authoredCockpit(m,S,A,topAt,Z,fy,xi,roofAt,z0,z1,clamp,hi) {
  if(!A||!hi)return;
  const compact=!!A.catalog, luxury=['luxury','executive'].includes(A.trim), electric=A.trim==='electric',dashY=topAt(Z(S.cowl))-.035,dz=Z(S.cowl+.59),
    leather=A.upholstery, plastic=[.031,.036,.041], satin=[.18,.19,.20],
    dark=[.006,.009,.012],lit=[.36,.43,.48],stripe=luxury?[.24,.128,.057]:satin;
  const dashX=xi-.08;
  // Each lateral station has a crowned stitched dash with rounded passenger
  // fascia, slightly lower passenger knee pad and a sculpted instrument brow.
  const xs=[-dashX,-dashX*.86,-dashX*.54,-dashX*.2,0,dashX*.21,dashX*.47,dashX*.79,dashX];
  const section=x=>{const edge=Math.abs(x)/dashX,k=Math.max(0,1-Math.abs(x-.37)/.29);
    return [[x,dashY+.07+.035*k-.028*edge,dz+.25],[x,dashY+.086+.075*k-.02*edge,dz+.09],
      [x,dashY+.04+.044*k-.005*edge,dz-.14],[x,dashY-.055,dz-.20],[x,dashY-.135,dz-.12],[x,dashY-.165,dz+.18],[x,dashY+.07+.035*k-.028*edge,dz+.25]];};
  m.set++;const grid=xs.map(section);for(let j=0;j<grid.length-1;j++)for(let k=0;k<6;k++)
    m.quad(grid[j][k],grid[j+1][k],grid[j+1][k+1],grid[j][k+1],[0,k<2?1:k===4?-1:0,k>=2&&k<=4?-1:1],'interior',k===3?plastic:[.052,.056,.061]);
  // Bright fascia trim, defroster slit, four readable rectangular vents.
  m.box(0,dashY-.042,dz-.207,dashX*1.85,.014,.012,luxury?'interior':'metal',stripe);
  for(const x of [-dashX*.78,-.13,.13,dashX*.78]){
    m.box(x,dashY+.006,dz-.201,.16,.055,.022,'interior',dark);
    for(let j=-1;j<=1;j++)m.box(x,dashY+.006+j*.014,dz-.216,.139,.004,.009,'metal',satin);
  }
  const bx=.37,by=dashY+.06,bz=dz-.225;
  m.blob(bx,by+.022,bz,.39,.145,.13,'interior',plastic,8,.42);
  m.box(bx,by+.006,bz-.061,.30,.095,.012,'interior',dark);
  // Two analogue instrument faces, tick marks and needles (all original).
  if(electric){m.box(bx,by+.012,bz-.072,.276,.065,.01,'gloss',[.012,.042,.062]);
      for(let j=-1;j<=1;j++)m.box(bx+j*.083,by+.012,bz-.079,.058,.006,.004,'interior',lit);
    }else for(const sx of [-1,1]){
    const cx=bx+sx*.079, cy=by+.012,r=.034;
    m.set++;for(let j=0;j<12;j++){
      const a=j*Math.PI/6,b=(j+1)*Math.PI/6, P=(t,v)=>[cx+v*Math.cos(t),cy+v*Math.sin(t),bz-.071];
      m.quad(P(a,r),P(b,r),P(b,r-.004),P(a,r-.004),[0,0,-1],'metal',satin);
      const u=a+.07;m.tri(P(u,r-.007),P(u+.03,r-.007),P(u,r-.011),[0,0,-1],'interior',lit);
    }
    m.set++;m.tri([cx-.001,cy-.002,bz-.072],[cx+.002,cy+.001,bz-.072],[cx+.013,cy+.018,bz-.072],[0,0,-1],'interior',[.52,.035,.016]);
  }
  // Oblique, rounded leather wheel and complete hub with sculpted spokes.
  const sy=topAt(Z(S.cowl))+.04,sz=Z(S.cowl+.86),cx=.37;
  const path=(theta,r,tube=0)=>[cx+r*Math.cos(theta),sy+r*Math.sin(theta)*.92,sz+r*Math.sin(theta)*.38+tube];
  m.set++;const A0=range(0,Math.PI*2,compact?20:28),B0=range(0,Math.PI*2,compact?5:6);
  const tor=(a,b)=>path(a,.174+.015*Math.cos(b),.017*Math.sin(b));
  for(let i=0;i<A0.length-1;i++)for(let j=0;j<B0.length-1;j++){
    const aa=A0[i],ab=A0[i+1],ba=B0[j],bb=B0[j+1];
    m.quad(tor(aa,ba),tor(ab,ba),tor(ab,bb),tor(aa,bb),[Math.cos(aa)*Math.cos(ba),Math.sin(aa)*Math.cos(ba),Math.sin(ba)],'interior',[.022,.025,.028]);
  }
  m.blob(cx,sy,sz,.150,.105,.076,'interior',plastic,10,.53);
  for(const theta of [.17,Math.PI-.17,Math.PI*1.5]){
    const P=(r,o,z)=>{const p=path(theta,r,z);return [p[0]-Math.sin(theta)*o,p[1]+.92*Math.cos(theta)*o,p[2]+.38*Math.cos(theta)*o]};
    m.set++;m.quad(P(.055,-.032,-.024),P(.055,.032,-.024),P(.165,.018,-.011),P(.165,-.018,-.011),[0,.4,-1],'interior',plastic);
    m.quad(P(.069,-.022,-.026),P(.069,.022,-.026),P(.15,.010,-.012),P(.15,-.010,-.012),[0,.4,-1],'metal',satin);
  }
  // Original centre console screen and shallow bin, gear selector and cup wells.
  const conZ=Z(S.cowl+1.06), conY=fy+.23;
  m.box(0,dashY-.06,dz-.23,.235,.155,.047,'interior',plastic,{taper:.07});
  m.box(0,dashY-.021,dz-.258,.184,.087,.011,'gloss',[.011,.042,.062]);
  for(let i=0;i<3;i++)m.box(-.049+i*.049,dashY-.105,dz-.257,.029,.012,.012,'metal',satin);
  m.box(0,conY-.04,conZ,.20,.155,.79,'interior',plastic,{taper:.1});
  m.box(0,conY+.042,conZ+.16,.115,.025,.16,'metal',satin);
  if(!electric)m.blob(0,conY+.085,conZ+.175,.052,.085,.052,'interior',dark,compact?6:8,.6);
  for(const z of [conZ-.1,conZ-.25]){
    m.set++;for(let i=0,n=compact?10:12;i<n;i++){const theta=i*Math.PI*2/n,phi=(i+1)*Math.PI*2/n,P=(a,r)=>[r*Math.cos(a),conY+.039,z+r*Math.sin(a)];
      m.quad(P(theta,.042),P(phi,.042),P(phi,.032),P(theta,.032),[0,1,0],'metal',satin);}
    m.box(0,conY+.035,z,.062,.01,.062,'interior',dark);
  }
  // Door cards, armrests, silver pull and window switch cluster remain part
  // of the animated door shell rather than floating on the fixed cockpit.
  const zA=Z(S.seams[0]+.1),zB=Z(S.seams[1]-.1),doorZ=(zA+zB)/2,doorY=topAt(doorZ)-.14;
  m.door=1;
  for(const side of [-1,1]){
    const x=side*(xi-.025);
    m.blob(x,doorY-.085,doorZ,.05,.27,Math.max(.24,zA-zB-.06),'interior',leather,compact?6:8,.48);
    m.blob(x-side*.027,doorY+.005,doorZ-.04,.085,.055,.47,'interior',plastic,compact?6:8,.45);
    m.box(x-side*.064,doorY+.058,doorZ+.11,.012,.053,.18,luxury?'interior':'metal',stripe,{taper:.12});
    m.box(x-side*.071,doorY+.056,doorZ+.11,.008,.023,.105,'interior',dark);
    for(let j=0;j<3;j++)m.box(x-side*.058,doorY+.035,doorZ-.18+j*.05,.047,.01,.026,'interior',dark);
  }
  m.door=0;
  // Overhead rear-view mirror and two folded visors; no extra object/material.
  const mirrorZ=Z(S.cowl+.29), mirrorY=Math.min(S.height-.16,roofAt(clamp(mirrorZ,z1,z0))-.13);
  m.box(0,mirrorY+.035,mirrorZ,.025,.078,.030,'interior',plastic);
  m.box(0,mirrorY,mirrorZ-.018,.22,.064,.024,'interior',plastic);
  m.box(0,mirrorY,mirrorZ-.032,.20,.047,.004,'gloss',[.095,.132,.155]);
}

// Build one car body. detail 1 = near, 0 = far/Low. Returns {groups, wheel, wheels, dims, lamps, plates, bar, name}.
export function buildCar(name, {detail = 1, photoAppearance = true} = {}) {
  if (name === 'bus') return buildBus(detail);
  const A=artFor(name),spec=SPECS[name];if(!spec)throw Error('no car body '+name);
  // Tail roof/glass changes stay strictly behind the front seating/hinges.
  // A photo-traced exterior only; the occupant/door zone and axles retain the native spec.
  const photo=name==='sedanM'&&photoAppearance;
  const native=A?.roofShift?{...spec,tail:Math.min(spec.glassEnd-.10,Math.max(spec.header+.48,spec.tail+A.roofShift[0])),glassEnd:Math.min(spec.len-.04,Math.max(spec.tail+.10,spec.glassEnd+A.roofShift[1]))}:spec;
  // Side-view contour samples from CC0 Sardaka, adjusted to the existing wheelbase.
  // Cowl and cabin constraints are deliberately preserved to avoid changing the cockpit.
  const S=native;
  const m = new Mesh(), hi = detail > 0, N = S.len / 2, Z = d => N - d, half = S.width / 2, R = S.wheelR, arch = R + (S.boxy ? .06 : .042);
  const axles = [Z(S.over), Z(S.over + S.wb)], nativeTop = curve(S.top.map(([d, y]) => [Z(d), y])), boxy = !!S.boxy;
  // Fit only the two exterior caps, leaving the entire cabin and all existing
  // door and occupant geometry byte-for-byte equivalent at their source positions.
  const photoCap=photo?curve([[0,0],[.133,.722-nativeTop(Z(.133))],[.523,.844-nativeTop(Z(.523))],[.938,.921-nativeTop(Z(.938))],[1.15,0],[4.46,0],[4.60,1.046-nativeTop(Z(4.60))],[4.89,0]]):null;
  const topAt=z=>{const d=N-z;return nativeTop(z)+(photoCap&&(d<1.15||d>4.46)?photoCap(d):0);};
  const sec = {side: boxy ? SECTION.sideBoxy : SECTION.side, front: boxy ? SECTION.frontBoxy : SECTION.front, rear: S.rear === 'deck' ? SECTION.rearDeck : SECTION.rear};
  const body = {F: N, B: -N, W: half, wF: half - (boxy ? .035 : .065), wR: half - (boxy ? .02 : .05), bowF: boxy ? .10 : .15, bowR: boxy ? .035 : .085, rF: boxy ? .2 : .30, rR: boxy ? .1 : .24};
  // Each family has its own footprint. The outline also drives seams and lenses.
  const fastback=S.face==='oval'||S.base==='seneca'||S.base==='senecaRS', wedge=S.face==='wedge'||S.base?.startsWith('strada'), sport=S.face.startsWith('twin');
  if(fastback)Object.assign(body,{rF:.39,rR:.33,bowF:.196,bowR:.134,wF:half-.105});
  if(wedge)sec.front=SECTION.wedge;
  if(wedge)Object.assign(body,{rF:.175,rR:.118,bowF:.202,bowR:.037,wR:half-.016});
  if(sport)Object.assign(body,{rF:.23,rR:.164,bowF:.116,bowR:.056});
  if(A){const [rF,rR,bowF,bowR,f,r]=A.plan;Object.assign(body,{rF,rR,bowF,bowR,wF:half-f,wR:half-r});}
  const nEnd = hi ? 8 : 3, nCorner = hi ? 7 : S.code ? 2 : 3;
  // side columns: dense round the wheel arches, sparse along the doors
  const probe = outline(body, 2, 2, [0, 1]).zSide, frac = z => (z - probe[0]) / (probe[1] - probe[0]), cols = new Set([0, 1]);
  for (const a of axles) for (const t of range(0, Math.PI, hi ? 20 : 8)) cols.add(frac(a + arch * Math.cos(t)));
  for (const t of range(0, 1, hi ? 14 : 4)) cols.add(t);
  const raw = [...cols].filter(t => t >= 0 && t <= 1).sort((a, b) => a - b), exact = new Set(axles.flatMap(a => range(0, Math.PI, hi ? 20 : 8).map(t => frac(a + arch * Math.cos(t)))));
  const sides = raw.filter((t, i) => exact.has(t) || t === 0 || t === 1 || !raw.some((u, j) => j !== i && exact.has(u) && Math.abs(u - t) < .012));
  // Pinch the door panels between the two fender crowns; not a wider collision box.
  if(A)body.flank=(z)=>{const d=Math.min(Math.abs(z-axles[0]),Math.abs(z-axles[1]));
    return Math.max(0, A.waist*.60*smooth(arch*.42,arch*1.6,d));};
  const O = outline(body, nEnd, nCorner, sides), bottom = (p) => S.sill + (p.nz > 0 ? -.02 : .05) * p.nz * p.nz;
  // Section insets, straight between the mesh's own levels, so trim laid on the wall never sinks into it.
  const L = hi ? LEVELS : LEVELS_LO, flatL = f => { const e = L.map(f); return v => { let k = 0; while (k < L.length - 2 && v > L[k + 1]) k++; return lerp(e[k], e[k + 1], (v - L[k]) / (L[k + 1] - L[k])); }; };
  for (const k of Object.keys(sec)) sec[k] = flatL(sec[k]);
  const sculpt=(p,v)=>{if(!A)return 0;
    const longitudinal=smooth(.18,.36,(N-p.z)/S.len)*(1-smooth(.69,.88,(N-p.z)/S.len));
    const flank=A.waist*longitudinal*(smooth(.27,.43,v)-smooth(.61,.8,v));
    const shoulder=A.shoulder*(smooth(.74,.81,v)-smooth(.88,.975,v));
    return (flank+shoulder)*p.nx*p.nx;
  };
  const sculptAt=(p,v)=>{let k=0;while(k<L.length-2&&v>L[k+1])k++;return lerp(sculpt(p,L[k]),sculpt(p,L[k+1]),(v-L[k])/(L[k+1]-L[k]));};
  const inset = (p, v) => p.nx * p.nx * sec.side(v) + p.nz * p.nz * (p.nz > 0 ? sec.front(v) : sec.rear(v)) + (A?sculptAt(p,v):0);
  // Surface point of the lower body at outline point p and height y (NaN-free above and below the wall).
  const wall = (p, y, off = 0) => {
    const topIn = inset(p, 1), T = topAt(p.z - p.nz * topIn), b = bottom(p), v = clamp((y - b) / (T - b)), d = inset(p, v) - off;
    return [p.x - p.nx * d, y, p.z - p.nz * d];
  };
  const topOf = p => topAt(p.z - p.nz * inset(p, 1));
  const archY = z => { for (const a of axles) if (Math.abs(z - a) < arch) return R + Math.sqrt(arch * arch - (z - a) ** 2); return 0; };
  const inArch = p => p.nx > .9 && archY(p.z) > 0;

  // lower wall
  m.set++; const bodySet = m.set;
  const ring = O.pts.map(p => { const T = topOf(p), b = bottom(p), a = p.nx > .6 ? archY(p.z) : 0; return L.map(v => wall(p, Math.max(lerp(b, T, v), a))); });
  for (let i = 0; i < O.pts.length - 1; i++) { const p = O.pts[i], q = O.pts[i + 1], h = [p.nx + q.nx, 0, p.nz + q.nz];
    m.door=p.nx>.65&&q.nx>.65?1:0;
    for (let k = 0; k < L.length - 1; k++) m.quad2(ring[i][k], ring[i + 1][k], ring[i + 1][k + 1], ring[i][k + 1], h, 'paint'); }

  m.door=0;
  // cabin outlines (base at the belt, top at the roof), matching point for point
  const baseW = half - (boxy ? .055 : .085), tumble = fastback ? .255 : wedge ? .239 : S.slab ? .10 : boxy ? .13 : S.height < 1.5 ? .20 : .17, roofW = half - (boxy ? .055 : .085) - tumble - (A?.tumble||0);
  const wins = S.windows, cabCols = [...new Set([0, 1, ...wins.flat(), ...range(0, 1, hi ? 16 : 4).filter(t => !wins.flat().some(w => Math.abs(w - t) < .025))])].sort((a, b) => a - b);
  const deck = S.rear === 'deck', bed = S.rear === 'bed';
  const base = outline({F: Z(S.cowl), B: Z(S.glassEnd), W: baseW, wF: baseW - .03, wR: baseW - (deck ? .13 : boxy ? .0 : .045), bowF: S.boxy && !S.slab ? .16 : .24, bowR: bed || S.slab ? .02 : deck ? .16 : .07, rF: .075, rR: bed || S.slab ? .07 : .12}, nEnd, nCorner, cabCols);
  const [r0, r1] = [Z(S.header) - .2, Z(S.tail) + .15], [b0, b1] = base.zSide, roofT = []; // side fractions along the roof: end pillars rake, centre pillars stand
  for (const t of cabCols) { const up = clamp((r0 - (lerp(b0, b1, t) - .05)) / (r0 - r1)), w = smooth(.08, .36, t) * (1 - smooth(.74, .97, t)); roofT.push(t <= 0 ? 0 : t >= 1 ? 1 : Math.min(.999, Math.max(lerp(t, up, w), (roofT.at(-1) || 0) + .004))); }
  const roof = outline({F: Z(S.header), B: Z(S.tail), W: roofW, wF: roofW - .05, wR: roofW - (deck ? .06 : boxy ? .0 : .05), bowF: .10, bowR: bed || S.slab ? .015 : .05, rF: .075, rR: bed || S.slab ? .07 : .12}, nEnd, nCorner, roofT);
  const z0 = Z(S.header), z1 = Z(S.tail), nativeRoofAt = fastback ? curve([[z1,S.height-.117],[lerp(z0,z1,.65),S.height-.029],[lerp(z0,z1,.29),S.height],[z0,S.height-.038]]) :
    wedge ? curve([[z1,S.height-.048],[lerp(z0,z1,.70),S.height],[z0,S.height-.023]]) :
    S.slab || bed ? curve([[z1, S.height - .02], [lerp(z0, z1, .5), S.height - .005], [z0, S.height - .06]]) : curve([[z1, S.height - (deck ? .065 : .07)], [lerp(z0, z1, .62), S.height - .012], [lerp(z0, z1, .28), S.height], [z0, S.height - .055]]);
  // Photo side silhouette: from windscreen crown through roof peak to the
  // descending C-pillar. Axle-line rectified profile, bounded by existing cabin.
  const roofAt=photo?curve([[z1,1.352],[Z(3.17),1.403],[Z(2.627),1.418],[Z(2.27),1.402],[z0,1.372]]):nativeRoofAt;
  const rail = photo?.027:.045, cabin = (i, v, off = 0) => {
    const a = base.pts[i], b = roof.pts[i], ya = topAt(a.z) - .025, yb = roofAt(b.z) - rail, bulge = (S.slab ? .02 : .035) * 4 * v * (1 - v) + off, nx = lerp(a.nx, b.nx, v), nz = lerp(a.nz, b.nz, v);
    return [lerp(a.x, b.x, v) + nx * bulge, lerp(ya, yb, v), lerp(a.z, b.z, v) + nz * bulge * .6];
  };
  const VW = photo?(hi?[0,.045,.2,.4,.6,.8,.96,1]:[0,.045,.5,.96,1]):hi ? [0, .06, .2, .4, .6, .8, .92, 1] : [0, .06, .5, .92, 1], last = base.pts.length - 1;
  const cabMat = i => { // material of the cabin column between points i and i + 1: [glass?, material]
    if (i < base.nEnd) return 'glass';
    if (i >= last - base.nEnd) return bed ? 'privacy' : S.slab ? 'paint' : S.privacy < 9 ? 'privacy' : 'glass';
    if(i<base.front) {
      // The old painted corner occupied the entire wrap and looked like a
      // 20 cm-wide A-pillar. A real windshield wraps around the cowl into the
      // near corner; leave only the narrow structural outer pillar.
      return A&&i<base.front-1?'glass':'paint';
    }
    if(i>=base.rear){
      // Preserve the broad rear quarter pillar of a sedan, but fit a narrower
      // rear quarter/glass transition for hatch and tailgate bodies.
      return A&&!bed&&!S.slab&&(!deck||photo)&&i>base.rear?(S.privacy<9?'privacy':'glass'):'paint';
    }
    const t = (cabT[i - base.front] + cabT[i - base.front + 1]) / 2, k = wins.findIndex(([a, b]) => t > a && t < b);
    if (k >= 0) return k >= S.privacy ? 'privacy' : 'glass';
    return !S.slab && t > wins[0][1] - .001 && t < wins.at(-1)[0] + .001 ? 'pillar' : 'paint';
  };
  const cabT = cabCols, railRing = base.pts.map((_, i) => { const p = roof.pts[i], y = roofAt(p.z), s = (k, d) => [p.x - p.nx * k, y - d, p.z - p.nz * k];
    return hi ? [cabin(i, 1), s(.012, photo?.015:.026), s(.035, photo?.006:.010), s(.075, 0)] : [cabin(i, 1), s(.03, photo?.008:.012), s(.075, 0)]; });
  m.set++; const cabinSet = m.set, inner = [];
  for (let i = 0; i < last; i++) {
    const a = base.pts[i], b = base.pts[i + 1], h = [a.nx + b.nx, .3, a.nz + b.nz], mat = cabMat(i), side = i >= base.front && i < base.rear;
    m.door=side?2:0;
    for (let k = 0; k < VW.length - 1; k++) {
      const v = (VW[k] + VW[k + 1]) / 2, q = [cabin(i, VW[k]), cabin(i + 1, VW[k]), cabin(i + 1, VW[k + 1]), cabin(i, VW[k + 1])];
      const glassy = mat === 'glass' || mat === 'privacy', edge = v < (photo?.045:.06) || v > (photo?.96:.92);
      if (mat === 'paint' || (glassy && v > (photo?.96:.92) && side)) m.quad2(...q, h, 'paint');
      else if (glassy && !edge) { m.quad2(...q, h, mat); continue; }
      else m.quad2(...q, h, 'gloss', C.black);
      inner.push([q, h,m.door]);
    }
    m.door=0; // roof sill/rail always stays on the fixed body
    for (let k = 0; k < railRing[0].length - 1; k++) { const q = [railRing[i][k], railRing[i + 1][k], railRing[i + 1][k + 1], railRing[i][k + 1]]; m.quad2(...q, [h[0], 2, h[2]], 'paint'); inner.push([q.map(p => [p[0], p[1] - .012, p[2]]), [h[0], 2, h[2]]]); }
  }

  // Crowned top between a closed ring of outer points: a Coons patch from the ring to the centre line.
  const cap = (pts, o, height, keep, mat, set, both = null, lines = null) => {
    const M = o.nEnd + (o.nCorner >> 1), i0 = M, i1 = pts.length - 1 - M, rows = i1 - i0, xc = [pts[i0], pts[i1]], grid = [];
    m.set = set;
    for (let r = 0; r <= rows; r++) {
      const s = pts[i0 + r], row = [], tz = (s[2] - xc[0][2]) / (xc[1][2] - xc[0][2]), cz = lerp(pts[0][2], pts[pts.length - 1][2], tz);
      for (let k = 0; k <= M; k++) {
        const f = pts[k], b = pts[pts.length - 1 - k], u = lerp(f[0] / xc[0][0], b[0] / xc[1][0], tz);
        const x = u * s[0] + (1 - tz) * (f[0] - u * xc[0][0]) + tz * (b[0] - u * xc[1][0]);
        const z = (1 - u) * cz + u * s[2] + (1 - tz) * (f[2] - ((1 - u) * pts[0][2] + u * xc[0][2])) + tz * (b[2] - ((1 - u) * pts[pts.length - 1][2] + u * xc[1][2]));
        row.push(k === M ? s : r === 0 ? f : r === rows ? b : [x, height(z, u), z]);
      }
      grid.push(row);
    }
    if (lines) lines(grid);
    for (let r = 0; r < rows; r++) for (let k = 0; k < M; k++) { const q = [grid[r][k], grid[r][k + 1], grid[r + 1][k + 1], grid[r + 1][k]]; if (keep && !keep(q)) continue; m.quad2(...q, [0, 1, 0], mat); both?.(q); }
  };
  const crown = z => (photo?.022:.035+(A?.hood||0)*.5) * smooth(0, .3, N - z) * smooth(0, .25, z + N), zc = Z(S.cowl) - .10, ze = Z(S.glassEnd) + .1;
  const crease = u => (A?.crease||.010) * (smooth(.42,.65,u)-smooth(.80,.99,u));
  // Pressed hood panels: raised centre, two rounded shoulder creases, taper
  // into nose and cowl. The edge remains exactly on the fitted shut line.
  const hoodPress=(z,u)=>!A?0:(photo?.022:A.hood)*smooth(0,.22,N-z)*smooth(0,.28,z-zc)*
    ((1-u*u)**2*.50 + (.43*(smooth(.42,.61,u)-smooth(.69,.93,u)))); // raised hood edges
  cap(ring.map(r => r[r.length - 1]), O, (z, u) => topAt(z) + crown(z) * (1 - u * u) + (z > zc ? crease(u)*smooth(0,.25,N-z)+hoodPress(z,u):0),
    q => { const z = q.reduce((s, p) => s + p[2], 0) / 4, x = q.reduce((s, p) => s + p[0], 0) / 4;
      if (bed && z < Z(S.bed[0]) && z > Z(S.bed[1]) && x < half - .13) return false;
      return !(q.every(p => p[2] < zc - .2 && p[2] > ze) && x < baseW - .12); }, 'paint', bodySet, null, hi && (grid => { // bonnet shut lines
      const keep = m.set, k = nEnd - 1; m.set = -1; for (let r = 1; r < grid.length - 1; r++) { const a = grid[r][k], b = grid[r + 1][k]; if (b[2] < zc - .02) break; const l = (p, d) => [p[0] + d, p[1] + (A?.006:.003), p[2]]; m.quad2(l(a, -.004), l(a, .004), l(b, .004), l(b, -.004), [0, 1, 0], 'trim', C.seam); } m.set = keep; }));
  const roofQuads = [];
  cap(railRing.map(r => r[r.length - 1]), roof, (z, u) => roofAt(z) + (photo?.027:A?.roof||.028) * (1 - u * u), null, 'paint', cabinSet, q => roofQuads.push(q));

  // Evaluate the wall anywhere: q = distance along the half outline from the nose; negative q = the other side.
  const fine = O.pts, arc = [0]; for (let i = 1; i < fine.length; i++) arc.push(arc[i - 1] + Math.hypot(fine[i].x - fine[i - 1].x, fine[i].z - fine[i - 1].z));
  const total = arc[arc.length - 1], at = (q, y, off = 0) => {
    const s = Math.sign(q) || 1, d = clamp(Math.abs(q), 0, total); let lo = 0, up = arc.length - 1; while (up - lo > 1) { const c = (lo + up) >> 1; arc[c] <= d ? lo = c : up = c; }
    const t = (d - arc[lo]) / (arc[up] - arc[lo] || 1), a = fine[lo], b = fine[up], nx = lerp(a.nx, b.nx, t), nz = lerp(a.nz, b.nz, t), l = Math.hypot(nx, nz), p = {x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), nx: nx / l, nz: nz / l}, w = wall(p, y, off);
    return {p: [w[0] * s, w[1], w[2]], n: [p.nx * s, 0, p.nz], b: bottom(p)};
  };
  const cross = (from, step, get, want) => { let i = from; while (fine[i + step] && get(fine[i + step]) < want) i += step; const a = fine[i], b = fine[i + step]; if (!b) return arc[i]; return lerp(arc[i], arc[i + step], clamp((want - get(a)) / (get(b) - get(a) || 1))); };
  const qF = x => cross(0, 1, p => p.x, x), qR = x => cross(fine.length - 1, -1, p => p.x, x), qS = z => cross(nEnd, 1, p => -p.z, -z);
  // A patch lying on the wall between two q values and two heights (functions of 0..1 along it).
  const patch = (q0, q1, lo, up, mat, color, {n = 6, rows = 1, off = .004, mirror = true, uv = false} = {}) => {
    if (!hi) { n = Math.max(1, Math.round(n / 3)); rows = 1; }
    m.set++; const f = v => typeof v === 'function' ? v : () => v, a = f(lo), b = f(up), one = s => {
      // sample at the mesh's own columns too, or a straight strip would cut through a rounded corner
      const T = range(0, 1, n), d = q1 - q0; for (const c of arc) for (const e of [c, -c]) { const t = (e - q0) / d; if (t > .002 && t < .998 && !T.some(u => Math.abs(u - t) < .004)) T.push(t); }
      T.sort((x, y) => x - y); let tall = 0;
      const ends = T.map(t => { const q = s * lerp(q0, q1, t), y0 = lo === null ? at(q, 1).b + .001 : a(t), y1 = b(t); tall = Math.max(tall, y1 - y0); return [q, y0, y1]; }), k = Math.max(rows, hi ? Math.ceil(tall / .05) : rows);
      const g = ends.map(([q, y0, y1]) => range(0, 1, k).map(r => at(q, lerp(y0, y1, r), off)));
      for (let i = 0; i < T.length - 1; i++) for (let r = 0; r < k; r++) m.quad(g[i][r].p, g[i + 1][r].p, g[i + 1][r + 1].p, g[i][r + 1].p, g[i][r].n, typeof uv==='string'?'photoOptic':mat, color, uv && [[T[i], r / k], [T[i + 1], r / k], [T[i + 1], (r + 1) / k], [T[i], (r + 1) / k]].map(([u,v])=>{
        if(typeof uv!=='string')return [u,v];
        const [x,y,w,h]=uv==='head'?[8,8,384,96]:uv==='tail'?[8,120,384,96]:[8,232,128,128];
        return [(x+.5+u*(w-1))/512,1-(y+.5+(1-v)*(h-1))/512];
      }));
    };
    one(1); if (mirror) one(-1);
  };
  const frontH = topAt(N), rearH = topAt(-N), sill = S.sill, c = half * .5;

  // wheel arches: lip, well and (crossovers, trucks) black cladding
  for (const a of axles) {
    m.set++; const t0 = Math.asin(clamp((sill - .005 - R) / arch, -.3, .2)), T = range(t0, Math.PI - t0, hi ? 24 : 8), w = S.clad ? .062 : .022, lift = S.clad ? .014 : .006;
    const P = (t, r, off) => { const z = a + r * Math.cos(t), y = Math.max(R + r * Math.sin(t), sill - .01); const e = at(qS(z), y, off); return [e.p[0], y, z]; };
    for (let i = 0; i < T.length - 1; i++) {
      const [t, u] = [T[i], T[i + 1]], o = [.8, Math.sin(t) * .1, Math.cos(t) * .1], mat = S.clad ? 'trim' : 'paint', col = S.clad ? C.plastic : undefined;
      m.quad2(P(t, arch - .004, lift), P(u, arch - .004, lift), P(u, arch + w * .75, lift), P(t, arch + w * .75, lift), o, mat, col);
      m.quad2(P(t, arch + w * .75, lift), P(u, arch + w * .75, lift), P(u, arch + w, -.002), P(t, arch + w, -.002), o, mat, col);
      const I = (s, r) => { const p = P(s, r, lift); return [p[0] - .06, p[1], p[2]]; };
      m.quad2(P(t, arch - .004, lift), P(u, arch - .004, lift), I(u, arch - .004), I(t, arch - .004), [0, -Math.sin(t), -Math.cos(t)], mat, col);
    }
    m.set++; for (const [t, u] of T.slice(0, -1).map((t, i) => [t, T[i + 1]])) { // the dark well behind the wheel
      const W = (s, x) => [x, R + (arch + .004) * Math.sin(s), a + (arch + .004) * Math.cos(s)], xo = half - .05, xi = half - .42;
      m.quad2(W(t, xo), W(u, xo), W(u, xi), W(t, xi), [0, -Math.sin(t), -Math.cos(t)], 'trim', C.well);
      m.quad2(W(t, xi), W(u, xi), [xi, R, a], [xi, R, a], [1, 0, 0], 'trim', C.well);
    }
  }
  // floor, so the road never shows through the arches
  m.set++; m.quad([-half + .16, sill + .03, N - .3], [half - .16, sill + .03, N - .3], [half - .16, sill + .03, -N + .25], [-half + .16, sill + .03, -N + .25], [0, -1, 0], 'trim', C.well);

  // lower cladding: rockers and bumper undersides
  const between = [axles[0] - arch - .03, axles[1] + arch + .03], lowH = S.clad ? .15 : .055;
  patch(qS(between[0]), qS(between[1]), sill + .001, sill + lowH, 'trim', C.plastic, {n: 6, rows: 2, off: S.clad ? .012 : .005});
  patch(0, qS(axles[0] + arch + (S.clad ? .05 : .02)), null, sill + lowH + .02, 'trim', C.plastic, {n: 14, rows: 2, off: .006});
  patch(qS(axles[1] - arch - (S.clad ? .05 : .02)), total, null, sill + lowH + (S.clad ? .12 : .1), 'trim', C.plastic, {n: 14, rows: 2, off: .006});

  // shut lines: doors, fuel door, bonnet edge, boot
  const gap = (z, y0, y1, lean = 0) => { m.set++; const rows = hi ? 8 : 3, w = .0045, e = range(y0, y1, rows).map(y => { const zz = z + lean * smooth(y0, y1, y); return [at(qS(zz + w), y, .0025).p, at(qS(zz - w), y, .0025).p]; });
    for (let i = 0; i < rows; i++) m.quad2(e[i][0], e[i][1], e[i + 1][1], e[i + 1][0], [1, 0, 0], 'trim', C.seam); };
  const beltY = z => topAt(z) - .02, rearArchTop = z => Math.max(sill + lowH, archY(z) + (S.clad ? .075 : .03));
  m.door=1;
  S.seams.forEach((d, i) => gap(Z(d), rearArchTop(Z(d)), beltY(Z(d)), i === 0 ? -.03 : i === 2 && !S.slab ? -.06 : 0));
  if (hi) { patch(qS(Z(S.seams[0])), qS(Z(S.seams.at(-1))), sill + lowH + .035, sill + lowH + .041, 'trim', C.seam, {n: 8, off: .0025});
    const fd = Z(S.seams.at(-1) + .42), fy = beltY(fd) - .17; for (const [q0, q1, a, b] of [[fd + .085, fd - .085, fy - .08, fy - .075], [fd + .085, fd - .085, fy + .075, fy + .08], [fd + .087, fd + .081, fy - .08, fy + .08], [fd - .081, fd - .087, fy - .08, fy + .08]]) patch(qS(q0), qS(q1), a, b, 'trim', C.seam, {n: 2, off: .0025, mirror: false}); }
  // handles
  const doors = S.slab ? [S.seams[1] - .16] : S.seams.slice(1, 3).map((d, i) => d - .12 - .02 * i);
  for (const d of doors) { const z = Z(d), y = beltY(z) - (boxy ? .13 : .115);
    if(photo){const round=t=>Math.sin(Math.PI*t);patch(qS(z+.107),qS(z-.102),t=>y-.018*round(t),t=>y+.012*round(t),'gloss',C.dark,{n:8,off:.003});
      patch(qS(z+.103),qS(z-.098),t=>y-.002*round(t),t=>y+.014*round(t),'paint',undefined,{n:8,off:.016});}
    else {patch(qS(z + .12), qS(z - .08), y - .03, y + .022, 'gloss', C.black, {n: 3, off: .003}); patch(qS(z + .115), qS(z - .075), y - .008, y + .02, 'paint', undefined, {n: 3, off: .026});} }

  m.door=0;
  // --- face: grille, intake, lamps. Clear lamps: dark housing, silver reflector, round projectors, a thin running
  // light and the amber side marker US cars carry. Shapes follow the classes seen on Rochester street photos.
  const disc = (q, y, r, mat, col, off, n = 16) => { m.set++; const past = q => Math.abs(q) > total ? -Math.sign(q) * (2 * total - Math.abs(q)) : q, c0 = at(q, y, off), e = range(0, Math.PI * 2, hi ? n : 6).map(t => at(past(q + Math.sign(q || 1) * r * Math.cos(t)), y + r * Math.sin(t), off).p); for (let i = 0; i < e.length - 1; i++) m.tri(c0.p, e[i], e[i + 1], c0.n, mat, col); };
  const discs = (q, ...a) => { disc(q, ...a); disc(-q, ...a); };
  const yF = f => lerp(sill, frontH, f), baseFace = A?.face || {
    //        lamp inner x, wrap, mid height in/out, height, squareness, grille [x, lo, hi, taper, bars], intake [x, lo, hi, taper]
    crest: {hx:.515,out:.50,mid:[.73,.89],h:.215,sq:.36,grille:[.50,.32,.82,.1,3],intake:[.64,.06,.23,.04]},
    blade: {hx:.54,out:.57,mid:[.79,.88],h:.13,sq:.36,grille:[.50,.26,.84,.09,0],intake:[.69,.04,.23,-.04]},
    twin: {hx:.43,out:.39,mid:[.75,.81],h:.19,sq:.46,grille:[.41,.51,.84,.05,0],intake:[.53,.09,.36,.07]},
    twinR: {hx:.43,out:.42,mid:[.75,.81],h:.17,sq:.33,grille:[.39,.08,.84,.12,0],intake:null},
    oval: {hx:.54,out:.28,mid:[.77,.84],h:.16,sq:.3,grille:[.31,.17,.35,0,2],intake:[.77,.09,.29,.05]},
    wedge: {hx:.415,out:.74,mid:[.625,.91],h:.23,sq:.18,grille:[.26,.1,.25,0,0],intake:[.79,.08,.44,.26]},
    wide:   {hx: .50, out: .56, mid: [.77, .87], h: .19, sq: .15, grille: [.46, .56, .86, .09, 6], intake: [.60, .10, .36, .05]},
    hex:    {hx: .50, out: .50, mid: [.83, .87], h: .13, sq: .35, grille: [.47, .44, .82, .16, 7], intake: [.52, .10, .30, .04]},
    split:  {hx: .46, out: .60, mid: [.86, .92], h: .085, sq: .3, grille: [.52, .30, .62, -.08, 6], intake: [.50, .10, .22, .03]},
    sedan:  {hx: .53, out: .62, mid: [.80, .91], h: .125, sq: .2, grille: [.50, .30, .78, .14, 7], intake: [.40, .06, .20, .02]},
    slim:   {hx: .47, out: .60, mid: [.80, .90], h: .13, sq: .15, grille: [.44, .74, .85, .02, 2], intake: [.64, .12, .52, .15]},
    bold:   {hx: .56, out: .50, mid: [.82, .86], h: .17, sq: .55, grille: [.53, .46, .90, .06, 5], intake: [.60, .12, .32, .05]},
    xl:     {hx: .62, out: .26, mid: [.76, .76], h: .25, sq: .95, grille: [.60, .50, .90, .02, 3], intake: [.62, .14, .30, .03]},
    truck:  {hx: .64, out: .26, mid: [.76, .76], h: .28, sq: .95, grille: [.62, .44, .90, .02, 4], intake: [.46, .13, .27, 0]},
    truckB: {hx: .62, out: .24, mid: [.74, .74], h: .32, sq: 1, grille: [.60, .40, .90, .03, 6], intake: [.46, .13, .27, 0]},
    round:  {hx: .50, out: .16, mid: [.72, .72], h: .26, sq: 1, grille: [.40, .54, .88, 0, 0], intake: null},
  }[S.face];
  const F=photo?{...baseFace,hx:.42,out:.60,mid:[.80,.885],h:.22,sq:.38,grille:[.43,.78,.90,0,0],intake:null}:A?.catalog?{...baseFace,mid:[baseFace.mid[0],Math.min(.94,baseFace.mid[1]+A.sweep)],
    out:Math.max(.16,baseFace.out+A.sweep*.8),h:baseFace.h}:baseFace;
  const HX = F.hx * half / .93, lampOut = qS(N - F.out), H0 = frontH - sill, amber = [.55, .17, .012], silver = C.silver.map(v => v * .62);
  const lampH = t => F.h * H0 * lerp(smooth(-.45, .5, t) * (1 - .5 * smooth(.62, 1, t)), 1, F.sq), mid = t => yF(lerp(F.mid[0], F.mid[1], t));
  const lampLo = t => mid(t) - lampH(t) * .5, lampHi = t => mid(t) + lampH(t) * .5;
  const strip = (x, y0, y1, mat, col, off, taper = 0) => patch(-qF(x), qF(x), t => y0 + taper * H0 * Math.abs(2 * t - 1) ** 3, t => y1 + (taper < 0 ? taper * H0 * Math.abs(2 * t - 1) ** 3 * .6 : 0), mat, col, {n: 16, rows: 2, off, mirror: false,uv:mat==='photoOptic'?'grille':false});
  const [gx, g0, g1, gt, gb] = F.grille, GX = gx * half / .93;
  if(S.electric){
    patch(0,qF(half*.82),yF(.72),yF(.756),'head',undefined,{n:10,off:.024});
  }else if(photo) {
    // The real photo's narrow upper opening and wide, tapered lower opening,
    // mounted to the existing curved bumper. No copied manufacturer's emblem.
    strip(GX,yF(.78),yF(.90),'gloss',C.black,.006);
    const q=qF(half*.735),curveSide=t=>Math.abs(2*t-1)**3;
    patch(-q,q,t=>yF(.125+.055*curveSide(t)),t=>yF(.67-.22*curveSide(t)),'photoOptic',undefined,{n:16,rows:3,off:.012,mirror:false,uv:'grille'});
    patch(-q,q,t=>yF(.112+.055*curveSide(t)),t=>yF(.14+.055*curveSide(t)),'metal',C.dark,{n:14,off:.022,mirror:false});
    patch(-q,q,t=>yF(.65-.22*curveSide(t)),t=>yF(.675-.22*curveSide(t)),'metal',C.dark,{n:14,off:.014,mirror:false});
  }else if (S.face !== 'round') {
    strip(GX, yF(g0), yF(g1), 'gloss', C.black, .006, gt);
    { const n = !hi ? (S.chrome ? 2 : 0) : S.face === 'xl' || S.face === 'truck' ? gb : gb + 2, col = S.chrome && S.face !== 'sedan' ? silver : C.dark; // slats, cut to the grille's shape
      for (let i = 1; i <= n; i++) { const y = lerp(yF(g0), yF(g1), i / (n + 1)), low = (y - yF(g0)) / (Math.abs(gt) * H0 || 1), x = GX * (gt > 0 ? Math.min(.97, Math.max(0, low) ** (1 / 3)) : .97) - .012; if (x > .08) patch(-qF(x), qF(x), y - (S.chrome ? .009 : .006), y + (S.chrome ? .009 : .006), 'metal', col, {n: 10, off: .014, mirror: false}); }
      if (hi && S.chrome && S.face !== 'slim') { patch(-qF(GX), qF(GX), yF(g1) - .004, yF(g1) + .014, 'metal', C.chrome, {n: 12, off: .012, mirror: false}); if (gt >= 0) patch(-qF(GX), qF(GX), t => yF(g0) + gt * H0 * Math.abs(2 * t - 1) ** 3 - .014, t => yF(g0) + gt * H0 * Math.abs(2 * t - 1) ** 3 + .004, 'metal', C.chrome, {n: 14, off: .012, mirror: false}); }
      if (hi&&!photo) disc(.0001, lerp(yF(g0), yF(g1), S.face === 'slim' ? .5 : .55), S.face === 'slim' ? .034 : .052, 'metal', C.chrome, .02, 20); if (hi&&!photo) disc(.0001, lerp(yF(g0), yF(g1), S.face === 'slim' ? .5 : .55), S.face === 'slim' ? .025 : .042, 'gloss', C.dark, .023, 20); } // blank emblem
  } else { // one wide dark opening with two body-colour bars between round lamps
    strip(GX, yF(g0), yF(g1), 'gloss', C.black, .006); for (const f of [.36, .68]) patch(-qF(GX - .02), qF(GX - .02), lerp(yF(g0), yF(g1), f) - .017, lerp(yF(g0), yF(g1), f) + .017, 'paint', undefined, {n: 8, off: .016, mirror: false});
  }
  if (F.intake) { const [x, a, b, t] = F.intake; strip(x * half / .93, yF(a), yF(b), 'gloss', C.black, S.face.startsWith('truck') ? .022 : .008, t); if (hi && b - a > .15) for (const f of [.35, .7]) { const X = x * half / .93 * (t > .1 ? .72 : .9), y = lerp(yF(a), yF(b), f); patch(-qF(X), qF(X), y - .006, y + .006, 'gloss', C.plastic, {n: 8, off: .014, mirror: false}); } }
  if (S.face.startsWith('truck') || S.face === 'round') { patch(0, qS(N - .26), yF(.10), yF(S.face === 'round' ? .30 : .35), S.chrome ? 'metal' : 'trim', S.chrome ? C.chrome : C.plastic, {n: 14, rows: 2, off: .02}); // steel bumper
    if (hi) for (const s of [-1, 1]) m.box(s * .52, sill + .05, N + .02, .05, .07, .10, 'trim', [.09, .006, .006]); } // tow hooks
  const q0 = qF(HX), lamp = (a, b, f0, f1, mat, col, off, n = 6) => patch(lerp(q0, lampOut, a), lerp(q0, lampOut, b), t => lerp(lampLo(lerp(a, b, t)), lampHi(lerp(a, b, t)), f0), t => lerp(lampLo(lerp(a, b, t)), lampHi(lerp(a, b, t)), f1), mat, col, {n, off,uv:mat==='photoOptic'?'head':false});
  if (sport || S.face==='blade') {
    if(sport){
      strip(.043,yF(g0-.012),yF(g1+.014),'paint',undefined,.035);
      for(const f of [g0,g1])patch(qF(.045),qF(GX),t=>yF(f+(f===g0?gt*t**3:0))-.009,
        t=>yF(f+(f===g0?gt*t**3:0))+.009,'metal',S.chrome?C.chrome:C.dark,{off:.031});
    }
    if(hi)for(let j=1;j<9;j++){
      const x=GX*j/9;
      patch(qF(x-.007),qF(x+.007),yF(g0+gt*(x/GX)**3),yF(g1),'metal',S.chrome?C.silver:[.138,.14,.142],{n:1,off:.022});
    }
  }
  if(S.face==='oval'){
    const q=qF(half*.684),y=yF(.756);
    discs(q,y,.117,'gloss',C.black,.009,24);
    discs(q,y,.101,'metal',C.chrome,.016,22);
    discs(q,y,.084,'gloss',C.lens,.021,18);
    for(const k of [-1,1])for(const j of [-1,1])discs(q+.038*j,y+k*.04,.017,'head',undefined,.026,8);
  } else if (S.face === 'round') {
    const q = qF(half * .66), y = yF(.73), r = .098; discs(q, y, r + .014, 'gloss', C.black, .007, 24); discs(q, y, r, 'metal', C.silver, .010, 24); discs(q, y, r * .56, 'head', undefined, .014, 20);
    patch(qS(axles[0] + .10), qS(axles[0] - .02), R + arch + .012, R + arch + .045, 'gloss', amber, {n: 2, off: .022});
  } else if(photo) {
    // Actual projector lens and reflector surfaces on the original curved lamp.
    lamp(0,1,0,1,'photoOptic',undefined,.008,hi?14:7);
    // Small functional native running-light mesh retains brake/night detection.
    lamp(.12,.83,.055,.12,'head',undefined,.013,hi?12:5);
  } else {
    lamp(0, 1, 0, 1, 'gloss', C.lens, .007, hi ? 14 : 7);
    lamp(.10, .80, .16, .84, 'metal', silver, .010, hi ? 10 : 3); // reflector bowl
    const boxyLamp = F.sq > .9, at2 = boxyLamp ? [[.34, .72], [.34, .28]] : S.face === 'split' ? [[.45, .5]] : [[.36, .5], [.60, .5]];
    for (const [t, f] of at2) { const y = lerp(lampLo(t), lampHi(t), f), r = Math.min(.046, lampH(t) * (boxyLamp ? .20 : .36)), q = lerp(q0, lampOut, t); if (hi) discs(q, y, r * 1.28, 'gloss', C.black, .012, 18); discs(q, y, r, 'head', undefined, .015, 16); }
    const low = S.face === 'hex' || S.face === 'wide'; lamp(.04, .86, low ? .04 : .88, low ? .14 : .97, 'head', undefined, .013, hi ? 12 : 5); // running light
    if (boxyLamp && hi) lamp(.03, .075, .05, .95, 'head', undefined, .013, 1);
    lamp(.83, .96, .18, .82, 'gloss', amber, .012, 2);
  }
  if(sport){
    for(const a of [.07,.37]){
      lamp(a,a+.21,.07,.23,'head',undefined,.026,4);
      lamp(a,a+.035,.20,.62,'head',undefined,.026,2);
    }
  }
  if(S.face==='crest'||S.face==='blade'){
    lamp(.16,.77,.11,.24,'head',undefined,.023);
    lamp(.73,.79,.19,.84,'head',undefined,.024,2);
  }
  if(S.face==='wedge'){
    lamp(.04,.51,.42,.56,'head',undefined,.024,4);
    for(const dir of [-1,1])patch(lerp(q0,lampOut,.49),lerp(q0,lampOut,.89),
      t=>mid(.49+t*.4)+dir*t*.034-.007,t=>mid(.49+t*.4)+dir*t*.034+.007,'head',undefined,{off:.025,n:4});
  }
  // Manufacturer signatures are cut onto the sampled body surface at close range.
  if(hi){
    if(S.make==='Lambardini'&&wedge){
      patch(qF(half*.42),qS(N-.36),t=>yF(.04+.03*t),t=>yF(.1+.4*Math.sin(t*2.9)),'gloss',C.black,{off:.036,n:12});
      patch(qF(half*.55),qF(half*.89),t=>yF(.07+.26*t),t=>yF(.13+.26*t),'paint',undefined,{off:.052});
    }
    if(S.make==='Jeepe' || S.make==='Ramm' || S.make==='Merceden-Benz'&&S.boxy){
      const slots=S.make==='Jeepe'?4:7;
      for(let j=0;j<slots;j++){
        const x=(j+.5)*half*.48/slots,w=.16*half/slots;
        patch(qF(x-w),qF(x+w),yF(.44),yF(.88),'gloss',C.black,{off:.028,n:2});
      }
    }
    if(['Audin','Lexis','Acuro','Cadillax','Volva'].includes(S.make)){
      for(let i=0;i<5;i++)lamp(.09+i*.119,.155+i*.119,.22,.62,'head',undefined,.025,2);
      if(S.make==='Cadillax')patch(qF(half*.86),qF(half*.895),yF(.31),yF(.78),'head',undefined,{off:.032,n:2});
    }
    if(S.make==='Rivion'||S.make==='Minni')for(let j=0;j<14;j++){
      const angle=j*Math.PI/7;
      discs(qF(half*.66)+.081*Math.cos(angle),yF(.73)+.085*Math.sin(angle),.021,'head',undefined,.025,6);
    }
    if(S.make==='Porsen'&&fastback){
      patch(qF(half*.51),qF(half*.84),yF(.13),t=>yF(.4-.076*t),'gloss',C.black,{off:.022});
      for(const f of [.21,.28])patch(qF(half*.56),qF(half*.81),yF(f),yF(f+.022),'metal',C.dark,{off:.031});
    }
    if(wedge&&S.make!=='Lambardini'){
      patch(qF(half*.39),qF(half*.9),t=>yF(.09+.04*t),t=>yF(.16+.34*t),'gloss',C.black,{off:.028,rows:2});
      patch(qF(half*.56),qF(half*.87),t=>yF(.14+.24*t),t=>yF(.17+.24*t),'paint',undefined,{off:.036});
    }
    if(S.make==='Forde'&&bed)lamp(.08,.2,.04,.9,'head',undefined,.03);
  }
  // bumper corners: a dark pocket with a fog lamp; the bumper joint; a silver skid plate under crossovers
  if(photo){
    patch(qF(half*.78),qS(N-.39),t=>yF(.25+.22*t),t=>yF(.46+.16*t),'gloss',C.black,{n:10,off:.013});
    patch(qF(half*.81),qS(N-.37),t=>yF(.30+.19*t),t=>yF(.385+.19*t),'metal',C.silver,{n:7,off:.018});
  }else if (S.face !== 'round') { const y = yF(S.boxy ? .20 : .36), q = qF(half * .80); if (!S.face.startsWith('truck')) patch(qF(half * .70), qS(N - .40), t => y - .035 + .02 * t, t => y + .05 - .035 * t, 'gloss', C.black, {n: 6, off: .006});
    if (hi) { discs(q, y + .004, .034, 'metal', C.silver, S.face.startsWith('truck') ? .026 : .012, 14); discs(q, y + .004, .024, 'gloss', C.lens, S.face.startsWith('truck') ? .03 : .015, 14); } }
  if (hi) { const y = lampLo(1) - .01; patch(lampOut, qS(axles[0] + arch + .012), y, y + .005, 'trim', C.seam, {n: 3, off: .003}); }
  if (S.clad && !S.face.startsWith('truck') && S.face !== 'round') strip(half * .5, sill + .012, sill + .07, 'metal', silver, .016);

  if(S.aero){
    patch(-qF(half*.81),qF(half*.81),sill-.011,sill+.032,'gloss',C.black,{n:10,off:.022,mirror:false});
    const length=S.wb-arch*2-.12;
    for(const side of [-1,1])m.box(side*(half-.036),.183,(axles[0]+axles[1])/2,.11,.047,length,'gloss',C.black);
    const z=-N+.22,h=topAt(z);
    if(S.aero==='wing'){
      for(const side of [-1,1]){
        m.box(side*.48,h+.106,z,.04,.286,.125,'trim',C.dark,{lean:-.075});
        m.box(side*.86,h+.26,z-.04,.024,.158,.33,'gloss',C.black);
      }
      m.box(0,h+.248,z-.04,1.73,.047,.265,'gloss',C.black);
    }else m.box(0,h+.021,z,1.52,.074,.154,'gloss',C.black);
    if(hi)for(let j=-3;j<=3;j++)m.box(j*.135,.233,-N+.115,.02,.115,.24,'trim',C.black);
  }
  if(S.face==='wedge'||S.base?.startsWith('strada')){
    patch(qS(Z(S.len*.602)),qS(Z(S.len*.682)),t=>.51-t*.145,t=>.64+t*.151,'gloss',C.black,{n:3,off:.014});
    if(hi)for(let j=0;j<5;j++){
      const z=Z(S.glassEnd+(.13+j*.155)*(S.len-S.glassEnd)/1.13);
      m.box(0,topAt(z)+.013,z,1.24,.043,.102,'gloss',C.black);
    }
  }
  // --- tail: lamps, plate recess, badge bar, exhaust-side reflectors
  const yR = f => lerp(sill, rearH, clamp(f+(A?.tailLift||0)*smooth(.45,.75,f))), TS = S.tailStyle, tl = {corner: [.58, .64, .93], bar: [.60, .76, .92], slim: [.44, .73, .90], post: [.80, .50, .93], box: [.80, .56, .80]}[TS], post = TS === 'post' || TS === 'box';
  const qOut = qS(-N + (post ? .10 : TS === 'corner' ? .46 : .36)), qIn = qR(half * tl[0]), tall = (tl[2] - tl[1]) * (rearH - sill);
  // outer edge t = 0 (on the wing) to inner t = 1: corner lamps are wedges, slim ones thin out towards the middle
  const tLo = t => yR(tl[1]) + tall * (post ? 0 : TS === 'corner' ? .30 * (1 - smooth(0, .4, t)) + .52 * smooth(.42, 1, t) : .32 * (1 - smooth(0, .3, t)) + .30 * smooth(.5, 1, t)), tHi = t => yR(tl[2]) - (TS === 'corner' ? .10 * tall * t : 0);
  const led = (a, b, f0, f1, n = 6, mat = 'tail', col, off = .013) => patch(lerp(qOut, qIn, a), lerp(qOut, qIn, b), t => { const u = lerp(a, b, t); return lerp(tLo(u), tHi(u), f0); }, t => { const u = lerp(a, b, t); return lerp(tLo(u), tHi(u), f1); }, mat, col, {n, off,uv:mat==='photoOptic'?'tail':false});
  led(0, 1, 0, 1, hi ? 14 : 6, photo?'photoOptic':'gloss', C.redLens, .009);
  if(photo){led(.06,.91,.055,.13,hi?10:4);}
  else if(hi&&['mustang','camaro','gtr','f8','sf90','roma','z400'].includes(name)){
    if(name==='mustang'||name==='camaro'){
      for(const t of [.33,.54,.75])led(t,t+.124,.1,.95,3);
    }else{
      for(const x of [.51,.739]){
        const q=qR(half*x),y=yR(.79);
        discs(q,y,.079,'gloss',C.black,.025,18);
        discs(q,y,.066,'tail',undefined,.031,18);
        discs(q,y,.042,'gloss',C.redLens,.035,16);
      }
    }
  }else if(wedge){
    // Two broken swept blades per side, with a vent below the light cluster.
    led(.01,.99,0,1,10,'gloss',C.black,.014);
    for(const a of [.16,.55]){
      const u=t=>a+.35*t, h=t=>lerp(tLo(u(t)),tHi(u(t)),.17+.63*t);
      patch(lerp(qOut,qIn,a),lerp(qOut,qIn,a+.35),t=>h(t)-.012,t=>h(t)+.012,'tail',undefined,{off:.024});
      led(a+.14,a+.35,.72,.91,4,'tail',undefined,.024);
    }
    patch(qR(half*.89),total,t=>yR(.43+.11*t),yR(.668),'gloss',C.black,{off:.016,n:10});
    if(hi)for(const f of [.57,.62])patch(qR(half*.86),total,yR(f),yR(f+.013),'trim',C.dark,{off:.02});
  } else if(fastback){
    led(.015,1,.60,.78,9);
    led(.17,.95,.22,.36,8);
    if(hi)for(let j=0;j<6;j++)led(.36+j*.09,.39+j*.09,.37,.57,1);
  } else if(sport){
    led(.05,.93,.07,.27,9);led(.17,.28,.23,.85,3);led(.17,.74,.73,.89);
  } else if(S.face==='crest'||S.face==='blade'){
    for(let j=0;j<3;j++)led(.12+.09*j,.96-.08*j,.10+.32*j,.24+.32*j,8);
  } else if (TS === 'box') { led(.2, .8, .55, .9, 2); led(.2, .8, .12, .38, 2, 'metal', C.white); }
  else if (post) { led(.12, .88, .60, .92, 2); led(.12, .88, .08, .30, 2); led(.16, .84, .36, .54, 2, 'metal', C.white); }
  else { led(.05, .93, .82, .93); led(.06, .60, .08, .20); led(.05, .11, .12, .86, 1); if (hi) led(.18, .56, .34, .70, 6, 'gloss', [.30, .012, .014], .012); led(.66, .90, .34, .70, 3, 'metal', C.white, .012); } // a C of light round a deeper red, and the clear reverse lamp
  if (TS === 'bar' && !wedge) { patch(qIn, total, yR(.835), yR(.92), 'gloss', C.redLens, {n: 6, off: .009}); patch(qIn, total, yR(.865), yR(.89), 'tail', undefined, {n: 6, off: .013}); }
  if (TS === 'slim' && !wedge && !sport) patch(qIn, total, yR(photo?.821:.80), yR(photo?.84:.86), photo?'metal':'gloss', photo?C.silver:C.black, {n: 6, off: .008});
  { const y = S.clad && !bed ? sill + .16 : yR(.22); patch(qR(half * .84), qR(half * .62), y, y + .035, 'gloss', C.redLens, {n: 2, off: .018}); } // bumper reflectors
  if (hi && !bed && !S.slab && !S.boxy) { if (S.clad) patch(qR(half * .56), total, sill + .05, sill + .125, 'metal', silver, {n: 6, off: .018}); // skid plate and tail pipe
    if(S.electric){ patch(qR(half*.83),total,sill+.008,sill+.058,'gloss',C.black,{off:.02}); }else if(S.tune){
      const outlets=wedge?[.137,.265]:fastback?(S.aero?[.079]:[.59]):S.aero?[.50,.636]:[.607];
      for(const x of outlets){
        const q=qR(x),y=sill+(wedge?.157:.087),r=wedge?.063:.053;
        discs(q,y,r,'metal',C.chrome,.026,16);
        discs(q,y,r-.012,'trim',C.well,.031,16);
      }
    }else for (const s of S.chrome ? [-1, 1] : [-1]) { m.blob(s * half * .62, sill + .085, -N + .13, .11, .06, .16, 'metal', C.chrome, 12, .8); m.blob(s * half * .62, sill + .085, -N + .065, .085, .04, .05, 'trim', C.well, 10, .8); } }
  if (hi) { const y = yR(deck ? .84 : bed ? .62 : TS === 'bar' ? .70 : .80); disc(total - .0001, y, .045, 'metal', C.chrome, .013, 18); disc(total - .0001, y, .035, 'gloss', C.dark, .016, 18); } // blank emblem
  if (bed) patch(qR(half * .9), total, sill - .04, yR(.17), S.chrome ? 'metal' : 'trim', S.chrome ? C.chrome : C.plastic, {n: 8, rows: 2, off: .03}); // step bumper
  if (S.chrome && hi) { const [za, zb] = [Z(S.cowl + .55), Z(Math.min(S.len - .35, S.glassEnd - .1))]; patch(qS(za), qS(zb), t => topAt(lerp(za, zb, t)) - .030, t => topAt(lerp(za, zb, t)) - .016, 'metal', C.chrome, {n: 12, off: .004}); } // bright window line
  if (S.spare) { m.set++; const T = range(0, Math.PI * 2, hi ? 28 : 10), z = -N - .16, y = 1.12, ring3 = (r, d) => T.map(t => [r * Math.cos(t), y + r * Math.sin(t), z + d]), prof = [[R * .97, .11], [R, .05], [R, -.08], [R * .93, -.12], [S.rim, -.11], [S.rim * .9, -.07], [.001, -.085]].map(([r, d]) => ring3(r, d));
    for (let k = 0; k < prof.length - 1; k++) for (let i = 0; i < T.length - 1; i++) { const t = (T[i] + T[i + 1]) / 2; m.quad(prof[k][i], prof[k][i + 1], prof[k + 1][i + 1], prof[k + 1][i], k < 2 ? [Math.cos(t), Math.sin(t), 0] : [0, 0, -1], k > 3 ? 'metal' : 'trim', k > 3 ? C.silver : C.tyre); } }
  if (S.rear === 'hatch' || bed) gapRing(yR(.45)); else gapRing(yR(.60));
  function gapRing(y) { patch(qR(half * .86), total, y, y + .007, 'trim', C.seam, {n: 8, off: .003}); for (const x of [.86]) patch(qR(half * (x + .006)), qR(half * x), y, yR(.985), 'trim', C.seam, {n: 1, rows: 6, off: .003}); }

  // --- plates (NY requires one at each end): quads with their own material
  const plate = (z, y, s) => ({y, z: z + s * .012, s}), midF = at(0, 0).p; void midF;
  const pf = yF(S.face.startsWith('truck') || S.face === 'round' ? .22 : .28), pr = S.spare ? sill + .08 : yR(S.rear === 'deck' ? .40 : bed ? .10 : S.slab ? .24 : .56), plates = [plate(at(0, pf, S.face.startsWith('truck') || S.face === 'round' ? .025 : .01).p[2] + .012, pf, 1), plate(at(total, pr, bed ? .035 : .012).p[2] - .008, pr, -1)];
  for (const p of plates) { m.set++; m.box(0, p.y, p.z - p.s * .008, .33, .175, .012, 'trim', C.black); m.set++; const w = .152, h = .076, x = p.s; m.quad([-x * w, p.y - h, p.z], [x * w, p.y - h, p.z], [x * w, p.y + h, p.z], [-x * w, p.y + h, p.z], [0, 0, p.s], 'plate', undefined, [[0, 0], [1, 0], [1, 1], [0, 1]]); }

  // mirrors, wipers, aerial fin, roof rails, spoiler
  const mz = Z(S.cowl + (S.boxy ? .58 : .62)), my = topAt(mz) + (boxy ? .15 : .105), mh = boxy ? .24 : .15;
  for (const s of [-1, 1]) {
    const x=s*(half+.075);
    if(A){
      // Original oval-trapezoidal rear lens recessed inside a curved shell.
      m.set++;const T=range(0,Math.PI*2,hi?(A.catalog?12:16):8),pow=(v)=>Math.sign(v)*Math.abs(v)**.72;
      const P=(t,k,d)=>[x+.108*pow(Math.cos(t))*k,my+mh*.47*pow(Math.sin(t))*k+s*.014*Math.cos(t)*k,mz+d];
      const rings=hi?[[-.066,.83],[-.052,.98],[-.012,1],[.030,.90],[.059,.65],[.067,.03]]:[[-.066,.83],[-.025,1],[.055,.62],[.067,.02]];
      for(let j=0;j<rings.length-1;j++)for(let i=0;i<T.length-1;i++){
        const a=T[i],b=T[i+1],q=(a,[d,k])=>P(a,k,d);
        m.quad(q(a,rings[j]),q(b,rings[j]),q(b,rings[j+1]),q(a,rings[j+1]),[Math.cos(a),Math.sin(a),j>=rings.length-2?1:0],'paint');
      }
      m.set++;for(let i=0;i<T.length-1;i++){const a=T[i],b=T[i+1];m.quad(P(a,.83,-.0665),P(b,.83,-.0665),P(b,.70,-.064),P(a,.70,-.064),[0,0,-1],'gloss',C.black);
        m.tri(P(a,.70,-.064),P(b,.70,-.064),[x,my,mz-.066],[0,0,-1],'metal',[.44,.48,.52]);}
    }else{
      m.blob(x,my,mz,.22,mh,.13,'paint',undefined,hi?14:6);
      m.set++;m.quad([x-.09,my-mh*.36,mz-.0665],[x+.09,my-mh*.36,mz-.0665],[x+.09,my+mh*.36,mz-.0665],[x-.09,my+mh*.36,mz-.0665],[0,0,-1],'metal',C.chrome);
    }
    m.box(s*(half-.03),my-.055,mz+.005,.13,.035,.07,'trim',C.black);
  }
  if(A&&hi){ // two narrow true windscreen-mounted wiper strips, surface evaluated
    m.set++;
    for(let i=1;i<base.nEnd;i++){
      const v0=.068+.012*i,v1=.068+.012*(i+1),p=cabin(i,v0,.009),q=cabin(i+1,v1,.009);
      const p1=cabin(i,v0+.014,.010),q1=cabin(i+1,v1+.014,.010);
      m.quad2(p,q,q1,p1,[.08,.5,1],'trim',C.black);
    }
  }
  if (!bed && !S.slab) m.box(0, roofAt(z1 + .22) + .055, z1 + .22, .035, .055, .13, 'paint', undefined, {taper: .5, lean: -.03});
  if (S.rails) for (const s of [-1, 1]) { const x = s * (roofW - .09), a = z0 - .28, b = z1 + .22, k = hi ? 8 : 4, zs = range(a, b, k); m.set++;
    for (let i = 0; i < k; i++) { const Q = z => { const e = Math.min(1, Math.min(a - z, z - b) / .1); return roofAt(z) + .012 + .042 * e; }, w = .017, [u, v] = [zs[i], zs[i + 1]];
      m.quad([x - w, Q(u), u], [x + w, Q(u), u], [x + w, Q(v), v], [x - w, Q(v), v], [0, 1, 0], 'trim', C.plastic); for (const e of [-1, 1]) m.quad([x + e * w, Q(u), u], [x + e * w, Q(v), v], [x + e * w, Q(v) - .028, v], [x + e * w, Q(u) - .028, u], [e, 0, 0], 'trim', C.plastic); } }
  if (S.rear === 'hatch' && !S.slab) { // spoiler: grows out of the roof, following its crown and curved rear edge
    m.set++; const w = roofW - .11, n = hi ? 10 : 4, U = range(-1, 1, n), y = roofAt(z1) - .012, P = (u, d, dy) => { const z = z1 + d + .05 * (1 - u * u) * -1 + .05; return [u * w, roofAt(Math.max(z, z1)) + .028 * (1 - (u * w / roofW) ** 2) + dy, z]; };
    for (let i = 0; i < n; i++) { const [u, v] = [U[i], U[i + 1]], strip = (p, q, hint, mat, col) => m.quad(P(u, ...p), P(v, ...p), P(v, ...q), P(u, ...q), hint, mat, col);
      strip([.16, -.004], [.03, .008], [0, 1, 0], 'paint'); strip([.03, .008], [-.12, -.012], [0, 1, 0], 'paint'); strip([-.12, -.012], [-.108, -.042], [0, 0, -1], 'gloss', C.black); strip([-.108, -.042], [.05, -.05], [0, -1, 0], 'gloss', C.black); }
    m.box(0, y + .004, z1 - .122, .22, .012, .008, 'tail'); }

  if (S.heavy) { // steel dump box, cab shield, blade on its frame, beacons, stack: a municipal plow truck
    const [a, b] = [Z(3.28), -N - .02], mz = (a + b) / 2, L = a - b, w = S.width - .02, steel = [.20, .21, .22], org = [.62, .16, .012];
    m.box(0, 1.98, mz, w, .92, L, 'gloss', org, {taper: -.03}); m.box(0, 2.46, mz, w + .08, .10, L + .06, 'gloss', org); m.box(0, 2.50, mz, w - .16, .06, L - .16, 'trim', C.seam);
    m.box(0, 2.86, a + .55, w - .1, .06, 1.25, 'gloss', org, {lean: 0}); m.box(0, 2.66, a + .02, w - .1, .42, .06, 'gloss', org);
    if (hi) for (const s of [-1, 1]) for (let i = 0; i < 6; i++) m.box(s * (w / 2 + .03), 1.98, lerp(a - .12, b + .12, i / 5), .07, .92, .09, 'gloss', org);
    m.box(0, 1.42, mz, w - .5, .24, L, 'trim', C.well); m.box(0, 1.0, -N + .05, w - .3, .5, .25, 'trim', C.well);
    for (const s of [-1, 1]) { m.box(s * .55, 2.95, a + .75, .22, .10, .16, 'gloss', [.9, .36, .01]); m.box(s * (w / 2 - .16), 2.66, a + 1.12, .2, .16, .12, 'gloss', C.black); m.box(s * (w / 2 - .16), 2.66, a + 1.19, .16, .11, .02, 'head'); }
    m.blob(-w / 2 + .12, 2.35, a + .16, .14, 1.5, .14, 'metal', C.chrome, 12, .9);
    const B = hi ? 12 : 4, bw = 1.72, prof = range(0, 1, B).map(t => [.16 + 1.02 * t, .34 * (2 * t - 1) ** 2 - .06]), turn = .22, P = (x, [y, d]) => { const z = N + .92 + d; return [x * Math.cos(turn) - (z - N - .9) * Math.sin(turn), y, N + .9 + x * Math.sin(turn) + (z - N - .9) * Math.cos(turn)]; };
    m.set++; for (let i = 0; i < B; i++) { m.quad(P(-bw, prof[i]), P(bw, prof[i]), P(bw, prof[i + 1]), P(-bw, prof[i + 1]), [0, 0, 1], 'gloss', org); const q = [P(-bw, prof[i]), P(bw, prof[i]), P(bw, prof[i + 1]), P(-bw, prof[i + 1])].map(p => [p[0], p[1], p[2] - .03]); m.quad(...q, [0, 0, -1], 'trim', steel); }
    m.set++; m.quad(P(-bw, [.05, .30]), P(bw, [.05, .30]), P(bw, [.20, .27]), P(-bw, [.20, .27]), [0, 0, 1], 'metal', steel); // cutting edge
    for (const s of [-1, 1]) { m.box(s * .45, .62, N + .42, .12, .16, 1.0, 'trim', C.black); m.box(s * bw * .97, 1.45, N + .9 + s * bw * .97 * Math.sin(turn), .03, .7, .03, 'gloss', org); } // push arms, blade markers
  }
  // bed of a pickup: liner floor, inner walls, rail caps
  if (bed) { m.set++; const [a, b] = [Z(S.bed[0]), Z(S.bed[1])], x = half - .13, f = sill + .38, y = z => topAt(z) + .004, col = C.bedliner;
    m.quad([-x, f, a], [x, f, a], [x, f, b], [-x, f, b], [0, 1, 0], 'trim', col);
    for (const s of [-1, 1]) m.quad([s * x, f, a], [s * x, f, b], [s * x, y(b), b], [s * x, y(a), a], [-s, 0, 0], 'trim', col);
    m.quad([-x, f, a], [x, f, a], [x, y(a) + .03, a], [-x, y(a) + .03, a], [0, 0, -1], 'trim', col); m.quad([-x, f, b], [x, f, b], [x, y(b) + .03, b], [-x, y(b) + .03, b], [0, 0, 1], 'trim', col);
    for (const s of [-1, 1]) m.box(s * (x + .035), y((a + b) / 2) + .004, (a + b) / 2, .085, .022, a - b, 'trim', C.plastic);
    for (const s of [-1, 1]) m.box(s * (x - .1), f + .1, axles[1], .2, .2, .9, 'trim', col, {taper: .05});
    if(A&&hi){
      // Original pressed longitudinal bed ribs, tailgate inset handle and
      // small load tie-down pockets, all in the existing trim batch.
      for(let k=A.catalog?2:3,j=-k;j<=k;j++)m.box(j*x*.22,f+.007,(a+b)/2,.019,.014,a-b-.075,'trim',[.029,.030,.031],{taper:.15});
      const q0=qR(.105),yy=yR(.78);patch(q0,total,yy-.03,yy+.025,'gloss',C.black,{n:3,rows:1,off:.012});
      patch(qR(.074),total,yy-.004,yy+.013,'metal',C.dark,{n:2,off:.021});
    }
  }

  // interior: seen through the glass (seats, dash, headliner)
  m.set++; const fy = A&&hi?Math.max(sill+.13,topAt(Z(S.cowl+.9))-.46):topAt(Z(S.cowl+.9))-.22, zf = Z(S.cowl + .1), zb = Z(S.glassEnd - .08), xi = baseW - .03;
  m.quad([-xi, fy, zf], [xi, fy, zf], [xi, fy, zb], [-xi, fy, zb], [0, 1, 0], A&&hi?'interior':'trim', C.cabin);
  if(A&&hi){
    // Fixed carpeted threshold closes the gap from the cabin floor to the
    // outer rocker. The animated door may move; the floor cannot move with it.
    m.door=0;const za=Z(S.seams[0]-.02),zb=Z(S.seams[1]+.02),parts=range(za,zb,3);
    const section=z=>{const outer=Math.min(half-.04,at(qS(z),fy,.0).p[0]-.025),inner=Math.min(xi,outer-.015);
      return [[inner,fy+.005,z],[outer,fy+.005,z],[outer,sill+.035,z]];};
    for(let i=0;i<parts.length-1;i++){const a=section(parts[i]),b=section(parts[i+1]);
      m.quad2(a[0],b[0],b[1],a[1],[0,1,0],'interior',[.032,.036,.038]);
      m.quad2(a[1],b[1],b[2],a[2],[1,0,0],'interior',[.025,.028,.03]);}
  }
  m.door=1;
  for (const s of [-1, 1]) m.quad([s * xi, fy, zf - .1], [s * xi, fy, zb], [s * xi, topAt(zb) - .01, zb], [s * xi, topAt(zf) - .01, zf - .1], [-s, 0, 0], 'trim', C.cabin);
  m.door=0;
  if(!A||!hi)m.box(0, topAt(Z(S.cowl)) - .06, Z(S.cowl + .52), 2 * xi - .1, .16, .55, 'trim', C.cabin, {taper: .02, lean: -.02});
  const row = (d,xs,w,drop=0)=>{const z=Z(d),y=topAt(z)-.06-drop,roomy=roofAt(clamp(z,z1,z0))-y-drop;
    for(const x of xs){
      if(A&&hi){
        const c=A.upholstery,edge=c.map(v=>v*.75),cushion=fy+.105,hh=Math.min(.44,Math.max(.25,roomy+.13));
        m.blob(x,cushion,z+.23,w*.87,.15,.48,'interior',c,A.catalog?8:10,.46);
        for(const side of [-1,1]){
          m.blob(x+side*w*.34,cushion+.035,z+.23,w*.22,.13,.44,'interior',edge,A.catalog?6:8,.57);
          m.blob(x+side*w*.34,y-.025,z+.025,w*.24,hh,.20,'interior',edge,A.catalog?6:8,.57);
        }
        m.blob(x,y-.025,z,w*.74,hh,.14,'interior',c,A.catalog?8:10,.48);
        m.blob(x,y+Math.min(.36,roomy-.155),z-.075,w*.46,.14,.105,'interior',edge,A.catalog?8:10,.50);
      } else{
        m.box(x,y+.02,z,w,.5,.13,'trim',C.seat,{taper:.12,lean:-.1});
        m.blob(x,y+Math.min(.40,roomy-.16),z-.1,.25,.17,.1,'trim',C.seat,hi?8:4);
      }
    }};

  // Keep head restraints under the roof before the backlight slopes down.
  row(fastback ? S.tail-.24 : S.cowl+1.42, [-.37,.37], .5);
  if (!S.slab && S.seams.length>2) row(S.tune ? S.tail-.21 : S.cowl+2.32, [-.36,.36], .56, S.tune ? .055 : 0);
  if (['suv3', 'police', 'minivan'].includes(name)) row(S.cowl + 3.05, [-.32, .32], .5);
  if (hi&&!A) { m.set++; const sx = .37, sy = topAt(Z(S.cowl)) + .04, sz = Z(S.cowl + .86), T = range(0, Math.PI * 2, 32), P = (t, r, k) => [sx + r * Math.cos(t), sy + r * Math.sin(t) * .92, sz + r * Math.sin(t) * .38 + k];
    for (let i = 0; i < 32; i++) { m.quad(P(T[i], .165, 0), P(T[i + 1], .165, 0), P(T[i + 1], .19, 0), P(T[i], .19, 0), [0, .4, -1], 'trim', C.black); m.quad(P(T[i], .165, 0), P(T[i + 1], .165, 0), P(T[i + 1], .19, 0), P(T[i], .19, 0), [0, -.4, 1], 'trim', C.black); } }
  authoredCockpit(m,S,A,topAt,Z,fy,xi,roofAt,z0,z1,clamp,hi);
  m.set++; for (const [q, h,zone] of inner) { m.door=zone||0;const k = q.map(p => [p[0] * .985, p[1], p[2]]); m.quad2(...k,h.map(v=>-v),A&&hi?'interior':'trim',C.liner); }
  m.door=0;
  // In far/Low vehicles only, the ceiling is never a playable camera (the
  // driven vehicle always uses detail 1). Retain the full external roof and
  // a curved low-poly inner ceiling instead of duplicating every cap face.
  if(A?.catalog&&!hi&&['suv3','suvXL','offroad'].includes(name)){
    const rr=roofW-.02,midZ=(z0+z1)/2;
    for(const [a,b] of [[z0,z0*.5+midZ*.5],[z0*.5+midZ*.5,midZ],[midZ,z1*.5+midZ*.5],[z1*.5+midZ*.5,z1]]){
      m.quad2([0,roofAt(a)-.022,a],[rr,roofAt(a)-.047,a],[rr,roofAt(b)-.047,b],[0,roofAt(b)-.022,b],[0,-1,0],'trim',C.liner);
    }
  }else for(const q of roofQuads)m.quad2(...q.map(p=>[p[0],p[1]-.02,p[2]]),[0,-1,0],A&&hi?'interior':'trim',C.liner);

  const wheels = []; for (const z of axles) for (const s of [1, -1]) wheels.push({x: s * (half - S.tyre / 2 - .022), y: R, z, s});
  const on = (q, y, off = .016) => { const e = at(q, y, off); return e.p; };
  const doorPanel = [Z(S.seams[0]) - .03, Z(S.seams[1]) + .03];
  const frontIndex=base.front+Math.max(0,cabCols.indexOf(wins[0][0]));
  const rearIndex=base.front+Math.max(0,cabCols.indexOf(wins[0][1]));
  const belt=(topAt(doorPanel[0])+topAt(doorPanel[1]))*.5;
  const doorProfile={width:S.width,bottom:sill+lowH+.005,belt,top:Math.max(nativeRoofAt(roof.pts[frontIndex].z),nativeRoofAt(roof.pts[rearIndex].z))-.035,
    front:doorPanel[0],rear:doorPanel[1],frontTop:roof.pts[frontIndex].z+.024,rearTop:roof.pts[rearIndex].z-.035};
  return {name, label: S.label, groups: m.build(38,hi), wheels, axles, dims: {len: S.len, width: S.width, height: S.height, wheelR: R}, plates,
    lamps: {turnF: on(lerp(q0, lampOut, .86), (lampLo(.86) + lampHi(.86)) / 2, .02), turnR: on(lerp(qOut, qIn, .35), lerp(tLo(.35), tHi(.35), .5)), reverse: on(lerp(qOut, qIn, post ? .5 : .78), lerp(tLo(post ? .5 : .78), tHi(post ? .5 : .78), post ? .45 : .5)), headZ: N, headY: (lampLo(.3) + lampHi(.3)) / 2},
    roof: {y: roofAt(lerp(z0, z1, .3)), z: lerp(z0, z1, .3), half: roofW},
    // A lettering panel on the side: rows of points, bottom to top, front to back (left side; mirror x for the right).
    panel: (za, zb, y0, y1, n = 6, rows = 4, off = .006) => range(0, 1, n).map(t => range(0, 1, rows).map(r => { const z = lerp(za, zb, t), y = lerp(y0, y1, r);
      if (y < topAt(z) - .02) return at(qS(z), y, off).p; const tt = clamp((z - base.zSide[0]) / (base.zSide[1] - base.zSide[0])); let i = base.front; while (i < base.rear - 1 && cabT[i - base.front + 1] < tt) i++;
      const f = clamp((tt - cabT[i - base.front]) / (cabT[i - base.front + 1] - cabT[i - base.front] || 1)), yb = roofAt(z) - rail, ya = topAt(z) - .025, v = clamp((y - ya) / (yb - ya)); return [lerp(cabin(i, v, off)[0], cabin(i + 1, v, off)[0], f), y, z]; })),
    eye: [.37, Math.min(topAt(Z(S.cowl) - 1.28) + .34, S.height - .22), Z(S.cowl) - 1.14], doorPanel, doorProfile, belt: topAt};
}

// City bus, modelled on the 40 ft low-floor buses Rochester's transit service runs (street photos, April 2026): blue over
// lime with a white line, big dark windows, kerb-side doors front and middle, a long roof fairing. Our own lettering only.
export const BUS = {label: '40 ft low-floor bus', len: 12.2, width: 2.55, height: 3.12, wheelR: .49, tyre: .30, rim: .29, front: 2.45, wb: 7.1};
function buildBus(detail) {
  const m = new Mesh(), hi = detail > 0, N = BUS.len / 2, half = BUS.width / 2, R = BUS.wheelR, arch = R + .09, axles = [N - BUS.front, N - BUS.front - BUS.wb];
  const blue = [.006, .105, .235], lime = [.20, .52, .012], white = [.75, .77, .77];
  const plan = {F: N, B: -N, W: half, wF: half - .03, wR: half - .01, bowF: .16, bowR: .03, rF: .30, rR: .12}, nEnd = hi ? 8 : 3, nCorner = hi ? 7 : 3, ends = outline(plan, 2, 2, [0, 1]).zSide, frac = z => (z - ends[0]) / (ends[1] - ends[0]);
  const doors = [[N - .50, N - 1.72], [.75, -.75]], win = [[4.05, 2.78], [2.68, 1.18], [1.08, -.42], [-.52, -2.02], [-2.12, -3.45], [-3.55, -4.55]], curbWin = win.filter(([a, b]) => a < 0 || b > .8).map(([a, b]) => [a < 1.5 && a > -.8 ? -.85 : a, b]);
  const cuts = [...doors, ...win, ...curbWin].flat().flatMap(z => [z]), cols = [0, 1, ...cuts.map(frac), ...axles.flatMap(a => range(0, Math.PI, hi ? 18 : 8).map(t => frac(a + arch * Math.cos(t))))].filter(t => t >= 0 && t <= 1).sort((a, b) => a - b).filter((t, i, l) => !i || t - l[i - 1] > 1e-5);
  const O = outline(plan, nEnd, nCorner, cols), L = [.34, .44, .62, .85, 1.02, 1.17, 1.23, 1.32, 1.42, 1.9, 2.34, 2.42, 2.50, 2.72, 2.92];
  const archY = z => { for (const a of axles) if (Math.abs(z - a) < arch) return R + Math.sqrt(arch * arch - (z - a) ** 2); return 0; };
  const slope = p => p.nz > 0 ? p.nz * p.nz * .30 : p.nz * p.nz * .05, P = (p, y) => { const d = slope(p) * smooth(1.05, 3.1, y) + (y < .5 ? .03 * (.5 - y) / .16 : 0); return [p.x - p.nx * d, y, p.z - p.nz * d]; };
  const within = (z, list) => list.some(([a, b]) => z < a + 1e-4 && z > b - 1e-4), hits = (z, list, k) => list.some(([a, b]) => z < a && z > b && Math.min(a - z, z - b) < k);
  for (const s of [1, -1]) { m.set++; const M = p => [p[0] * s, p[1], p[2]];
    for (let i = 0; i < O.pts.length - 1; i++) { const p = O.pts[i], q = O.pts[i + 1], nz = (p.nz + q.nz) / 2, z = (p.z + q.z) / 2, side = Math.abs(nz) < .5, ap = p.nx > .9 ? archY(p.z) : 0, aq = q.nx > .9 ? archY(q.z) : 0;
      for (let k = 0; k < L.length - 1; k++) { const y = (L[k] + L[k + 1]) / 2; let mat = 'gloss', col = y < 1.17 ? lime : y < 1.23 ? white : blue;
        if (side && s < 0 && within(z, doors) && y > .44 && y < 2.42) { mat = 'privacy'; col = undefined; }
        else if (side && within(z, s < 0 ? curbWin : win) && y > 1.32 && y < 2.42) { mat = 'privacy'; col = undefined; }
        else if (nz > .5 || nz > .25 && y > 1.32) { if (y > 1.23 && y < 2.5) { mat = 'glass'; col = undefined; } else if (y > 2.5) col = C.black; }
        else if (nz < -.8 && y > 1.32 && y < 2.72 || nz < -.8 && y < .85 && y > .44) col = C.plastic;
        m.quad(M(P(p, Math.max(L[k], ap))), M(P(q, Math.max(L[k], aq))), M(P(q, Math.max(L[k + 1], aq))), M(P(p, Math.max(L[k + 1], ap))), [(p.nx + q.nx) * s, 0, p.nz + q.nz], mat, col); } }
    // roof: a rounded edge, then flat to the centre line
    const top = O.pts.map(p => { const e = P(p, 2.92), at = (d, y) => [e[0] - p.nx * d, y, e[2] - p.nz * d]; return [e, at(.03, 3.0), at(.10, 3.07), at(.22, 3.11), [0, 3.13, e[2] - p.nz * .22]]; });
    for (let i = 0; i < top.length - 1; i++) for (let k = 0; k < 4; k++) m.quad(M(top[i][k]), M(top[i + 1][k]), M(top[i + 1][k + 1]), M(top[i][k + 1]), [k < 2 ? O.pts[i].nx * s : 0, 1, k < 2 ? O.pts[i].nz : 0], 'gloss', blue);
    // window and door frames, wheel wells
    const bar = (z, y0, y1, w, off = .006, col = C.black) => { const x = s * (half + off - (Math.abs(z) > 5 ? .002 : 0)); m.quad([x, y0, z - w], [x, y0, z + w], [x, y1, z + w], [x, y1, z - w], [s, 0, 0], 'gloss', col); };
    if (hi) { m.set = -2; for (const [a, b] of s < 0 ? curbWin : win) { bar((a + b) / 2, 2.05, 2.075, (a - b) / 2 - .02); for (const z of [a, b]) bar(z, 1.32, 2.42, .025); }
      if (s < 0) for (const [a, b] of doors) { for (const z of [a, (a + b) / 2, b]) bar(z, .44, 2.42, .035); bar((a + b) / 2, .44, .52, (a - b) / 2); bar((a + b) / 2 + .1, 1.0, 1.6, .012, .03, [.85, .6, .02]); bar((a + b) / 2 - .1, 1.0, 1.6, .012, .03, [.85, .6, .02]); }
      for (const z of [3.4, .2, -3.0, -5.3]) bar(z, .62, .67, .05, .008, z > 3 ? [.55, .17, .012] : C.redLens); }
    m.set++; for (const a of axles) { const T = range(-.25, Math.PI + .25, hi ? 20 : 8), W = (t, x, r = arch) => [s * x, Math.max(.34, R + r * Math.sin(t)), a + r * Math.cos(t)];
      for (let i = 0; i < T.length - 1; i++) { const [t, u] = [T[i], T[i + 1]]; m.quad(W(t, half - .01), W(u, half - .01), W(u, half - .5), W(t, half - .5), [0, -Math.sin(t), -Math.cos(t)], 'trim', C.well); m.tri(W(t, half - .5), W(u, half - .5), [s * (half - .5), R, a], [s, 0, 0], 'trim', C.well);
        if (hi) m.quad(W(t, half + .008), W(u, half + .008), W(u, half + .008, arch + .05), W(t, half + .008, arch + .05), [s, 0, 0], 'trim', C.black); } }
    // lamps: round pairs in a dark lens at the front corners, stacked round lamps at the tail
    const F = (x, y) => { let i = 0; while (O.pts[i + 1].x < x) i++; const [a, b] = [O.pts[i], O.pts[i + 1]], t = (x - a.x) / (b.x - a.x || 1); return {z: lerp(a.z, b.z, t), y}; }, round = (x, y, z, r, d, mat, col, n = hi ? 16 : 6) => { m.set++; const T = range(0, Math.PI * 2, n); for (let i = 0; i < n; i++) m.tri([s * x, y, z], [s * x + r * Math.cos(T[i]), y + r * Math.sin(T[i]), z], [s * x + r * Math.cos(T[i + 1]), y + r * Math.sin(T[i + 1]), z], [0, 0, d], mat, col); };
    for (const [x, r] of [[.70, .085], [.90, .085]]) { const z = F(x + .08, .8).z; m.box(s * x, .86, F(x - .08, .8).z - .02 - (x > .8 ? .03 : 0), .21, .23, .10, 'gloss', C.lens); round(x, .86, F(x - .08, .8).z + .032 - (x > .8 ? .03 : 0), r, 1, 'metal', C.silver); round(x, .86, F(x - .08, .8).z + .036 - (x > .8 ? .03 : 0), r * .62, 1, 'head'); void z; }
    for (const [y, mat, col] of [[1.02, 'gloss', [.55, .17, .012]], [1.24, 'tail'], [1.46, 'tail'], [.80, 'metal', C.white]]) round(half - .17, y, -N - .012, .085, -1, mat, col);
    // mirrors on arms
    m.box(s * (half + .13), 2.30, N - .28, .30, .035, .05, 'trim', C.black); m.blob(s * (half + .24), 2.02, N - .22, .20, .46, .13, 'trim', C.black, hi ? 12 : 6);
  }
  // bumpers, wipers, destination box, roof fairing, engine grille, plate
  m.box(0, .46, N - .03, 1.95, .24, .18, 'trim', C.plastic, {taper: .04}); m.box(0, .46, -N - .02, 2.3, .22, .12, 'trim', C.plastic);
  m.box(0, 3.24, 1.0, 2.0, .30, 8.2, 'gloss', blue, {taper: .10}); m.box(0, 3.20, -4.3, 1.7, .20, 1.5, 'gloss', blue, {taper: .12});
  if (hi) { for (const x of [-.55, .35]) m.box(x, 1.55, N - .035, .02, .75, .02, 'trim', C.black, {lean: -.07}); for (let i = 0; i < 9; i++) m.box(0, .56 + i * .034, -N - .004, 1.5, .012, .02, 'trim', C.well); }
  m.quad([-half + .2, .36, N - .4], [half - .2, .36, N - .4], [half - .2, .36, -N + .2], [-half + .2, .36, -N + .2], [0, -1, 0], 'trim', C.well);
  const plates = [{y: .66, z: N + .012, s: 1}, {y: .66, z: -N - .10, s: -1}]; for (const p of plates) { m.set++; const w = .152, h = .076, x = p.s; m.quad([-x * w, p.y - h, p.z], [x * w, p.y - h, p.z], [x * w, p.y + h, p.z], [-x * w, p.y + h, p.z], [0, 0, p.s], 'plate', undefined, [[0, 0], [1, 0], [1, 1], [0, 1]]); }
  // cab: floor, dash, bulkhead behind the driver, seat, wheel
  m.quad([-half + .1, .95, N - .3], [half - .1, .95, N - .3], [half - .1, .95, N - 2.6], [-half + .1, .95, N - 2.6], [0, 1, 0], 'trim', C.cabin); m.quad([-half + .06, .95, N - 2.6], [half - .06, .95, N - 2.6], [half - .06, 2.92, N - 2.6], [-half + .06, 2.92, N - 2.6], [0, 0, 1], 'trim', C.cabin);
  m.box(.55, 1.22, N - .62, 1.0, .22, .45, 'trim', C.cabin); m.box(.62, 1.55, N - 1.62, .52, .85, .16, 'trim', C.seat); m.quad([-half + .1, 2.90, N - .4], [half - .1, 2.90, N - .4], [half - .1, 2.90, N - 2.6], [-half + .1, 2.90, N - 2.6], [0, -1, 0], 'trim', C.liner);
  const wheels = []; for (const z of axles) for (const s of [1, -1]) wheels.push({x: s * (half - BUS.tyre / 2 - .03), y: R, z, s});
  return {name: 'bus', label: BUS.label, groups: m.build(), wheels, axles, dims: {len: BUS.len, width: BUS.width, height: 3.4, wheelR: R}, plates, lamps: {turnF: [half - .10, .86, N - .36], turnR: [half - .17, 1.02, -N - .02], reverse: [half - .17, .80, -N - .02], headZ: N, headY: .86},
    roof: {y: 3.4, z: 0, half}, panel: (za, zb, y0, y1, n = 6, rows = 4) => range(0, 1, n).map(t => range(0, 1, rows).map(r => [half + .008, lerp(y0, y1, r), lerp(za, zb, t)])), eye: [.62, 1.98, N - 1.35], doorPanel: [1, -1], belt: () => 1.32};
}

// Alloy or steel wheel, axle along x, outer face at +x (mirror for the other side). Groups: trim (tyre) and metal.
export function buildWheel(name, {detail = 1, style = 0} = {}) {
  const S = name === 'bus' ? {...BUS, steel: true, bright: true} : SPECS[name], m = new Mesh(), hi = detail > 0, n = hi ? 36 : 14, R = S.wheelR, w = S.tyre / 2, r = S.rim, T = range(0, Math.PI * 2, n);
  const lathe = (prof, mat, col, set = true) => { if (set) m.set++; for (let i = 0; i < n; i++) for (let k = 0; k < prof.length - 1; k++) {
    const P = (t, [x, q]) => [x, q * Math.cos(t), q * Math.sin(t)], [a, b] = [prof[k], prof[k + 1]], t = (T[i] + T[i + 1]) / 2, dx = b[0] - a[0], dr = b[1] - a[1]; // outward = left of the profile direction
    m.quad(P(T[i], a), P(T[i + 1], a), P(T[i + 1], b), P(T[i], b), [dr, -dx * Math.cos(t), -dx * Math.sin(t)], mat, Array.isArray(col[0]) ? col[k] : col); } };
  // tyre from the inner bead round the tread to the outer bead (x decreasing = outward normal away from the axle)
  if (!hi) lathe([[w * .9, r], [w, lerp(r, R, .55)], [w * .85, R], [-w * .85, R], [-w, lerp(r, R, .5)]], 'trim', C.tyre);
  else lathe([[w * .86, r - .004], [w * .98, r + .03], [w, lerp(r, R, .55)], [w * .93, R - .022], [w * .80, R - .004], [w * .30, R], [w * .28, R - .007], [w * .22, R - .007], [w * .2, R], [-w * .2, R], [-w * .22, R - .007], [-w * .28, R - .007], [-w * .3, R], [-w * .8, R - .004], [-w * .93, R - .022], [-w, lerp(r, R, .55)], [-w * .9, r]], 'trim', C.tyre);
  const face = w * .80, black = S.steel || style % 4 === 3, col = S.bright ? [.42, .43, .44] : S.steel ? C.dark : black ? C.dark : style % 4 === 1 ? [.33, .34, .35] : C.silver;
  lathe([[face - .012, r - .016], [face + .008, r - .006], [face + .004, r + .004], [w * .84, r + .004]], 'metal', col);   // rim lip
  lathe([[-w * .7, r - .03], [face - .012, r - .016]], 'metal', C.dark); // barrel
  m.set++; for (let i = 0; i < n; i++) m.tri([-w * .1, 0, 0], [-w * .1, r * .99 * Math.cos(T[i]), r * .99 * Math.sin(T[i])], [-w * .1, r * .99 * Math.cos(T[i + 1]), r * .99 * Math.sin(T[i + 1])], [1, 0, 0], 'trim', C.well);
  if (hi || !S.steel) lathe([[w * .12, r * .30], [w * .12, r * .80], [-w * .08, r * .80]], 'metal', C.disc); // brake disc (a far steel wheel hides it)
  // spokes: tapered, dished towards the hub, with sides
  const spoke = (a, w0, w1, twist = 0) => { m.set++; const seg = hi ? 4 : 1, g = range(0, 1, seg).map(t => { const q = lerp(.035, r - .012, t), th = a + twist * t, hw = lerp(w0, w1, t), x = face - .034 * (1 - t) ** 1.5 - .004, c = Math.cos(th), s = Math.sin(th);
      const at = (o, d) => [x - d, q * c - o * s, q * s + o * c]; return [at(-hw, .006), at(-hw * .55, 0), at(hw * .55, 0), at(hw, .006), at(-hw, .04), at(hw, .04)]; });
    for (let i = 0; i < seg; i++) { const A = g[i], B = g[i + 1], s = [Math.sin(a), Math.cos(a)]; if (!hi) { m.quad(A[0], A[3], B[3], B[0], [1, 0, 0], 'metal', col); continue; } for (let k = 0; k < 3; k++) m.quad(A[k], A[k + 1], B[k + 1], B[k], [1, 0, 0], 'metal', col);
      if (hi) m.quad(A[0], A[4], B[4], B[0], [0, s[0], -s[1]], 'metal', C.dark); if (hi) m.quad(A[3], A[5], B[5], B[3], [0, -s[0], s[1]], 'metal', C.dark); } };
  const A=artFor(name);const k = S.steel ? 0 : A ? (A.wheels===6||A.wheels===7||A.wheels===8?1:A.wheels===10?2:0):style % 3, tau = Math.PI * 2;
  if (S.steel) lathe(hi ? [[face - .035, .0001], [face - .03, r * .34], [face - .045, r * .5], [face - .03, r * .72], [face - .012, r - .012]] : [[face - .035, .0001], [face - .045, r * .5], [face - .012, r - .012]], 'metal', S.bright ? col : C.dark);
  else if (name==='sedanM') for(let i=0;i<15;i++)spoke(i*tau/15,.0075,.012,.016);
  else if (k === 0) for (let i = 0; i < 5; i++) for (const d of [-.16, .16]) spoke(i * tau / 5 + d, .017, .021, d * .25);
  else if (k === 1) for (let i = 0,n=A?.wheels||5;i<n;i++) spoke(i*tau/n,.032,.046);
  else for (let i = 0; i < 10; i++) spoke(i * tau / 10, .015, .022, .12);
  lathe([[face - .02, .062], [face - .008, .052], [face - .002, .034], [face, .0001]].reverse(), 'metal', col);
  if (hi) for (let i = 0; i < 5; i++) { const t = i * tau / 5 + .3; m.box(face - .02, .048 * Math.cos(t), .048 * Math.sin(t), .012, .016, .016, 'metal', C.dark); }
  return m.build(50);
}

// A seated driver (left seat): head, hair, shoulders and arms to the wheel, enough to read through tinted glass.
export function buildDriver(name, look = 0, player=false) {
  const bus = name === 'bus', S = bus ? BUS : SPECS[name], m = new Mesh(), N = S.len / 2, topAt = bus ? null : curve(S.top.map(([d, y]) => [N - d, y])), z = bus ? N - 1.45 : N - S.cowl - 1.28, x = bus ? .62 : .37, head = bus ? 1.98 : Math.min(topAt(z) + .36, S.height - .24);
  const skin = [[.42, .24, .16], [.16, .085, .05], [.55, .35, .25], [.28, .16, .10], [.5, .3, .21], [.45, .28, .2]][look], hair = [[.02, .015, .012], [.01, .01, .01], [.18, .10, .04], [.03, .02, .015], [.3, .29, .28], [.05, .03, .02]][look];
  const coat = player?[.028,.159,.112]:[[.05, .07, .12], [.15, .03, .03], [.09, .09, .1], [.03, .07, .05], [.2, .18, .15], [.06, .06, .07]][look];
  m.blob(x, head, z, .16, .23, .19, 'trim', skin, 12, .85); m.blob(x, head + .045, z - .018, .175, .18, .2, 'trim', hair, 12, .85); m.blob(x, head - .15, z - .01, .11, .14, .11, 'trim', skin, 8, .9);
  m.blob(x, head - .40, z - .03, .44, .42, .24, 'trim', coat, 12, .75);
  for (const s of [-1, 1]) { m.blob(x + s * .19, head - .40, z + .12, .11, .12, .42, 'trim', coat, 8, .8); m.blob(x + s * .15, head - .36, z + .36, .07, .08, .1, 'trim', skin, 8, .9); }
  return m.build(70);
}

// Beyond readable plate distance keep the same wheelbase, roof rake and belt.
// Static tyre discs, tinted windows and bumper inserts share one vertex-colour
// batch. Separate lamp groups still follow the game's time of day.
export function roadShell(name) {
  const S=BODIES[name], m=new Mesh(), N=S.len/2, W=S.width/2, R=S.wheelR;
  const at=curve(S.top), z=d=>N-d, trim='trim';
  const stations=[...new Set([0,.22,S.cowl,S.header,S.tail,S.glassEnd,S.len-.2,S.len])].sort((a,b)=>a-b);
  const side=(d)=>W-(d===0?.16:d===S.len?.11:.023);
  const line=d=>[[side(d)-.05,S.sill,z(d)],[side(d),at(d)-.105,z(d)],[side(d)-.066,at(d),z(d)]];
  for(let i=1;i<stations.length;i++){
    const a=stations[i-1],b=stations[i],p=line(a),q=line(b);
    for(let j=0;j<2;j++)m.quad2(p[j],q[j],q[j+1],p[j+1],[1,j,0],'paint');
    if(b<=S.cowl||a>=S.glassEnd)m.quad2(p[2],q[2],[0,at(b),z(b)],[0,at(a),z(a)],[0,1,0],S.bed&&a>=S.glassEnd?trim:'paint',C.plastic);
  }
  const glass=[.029,.05,.069], roof=W-(S.boxy?.16:.29), h=S.height-.035;
  const pane=(x,d)=>[x,h,z(d)];
  for(const [d,r,s] of [[S.cowl,S.header,1],[S.glassEnd,S.tail,-1]]){
    const p=line(d)[2];
    m.quad2(p,pane(roof,r),pane(0,r),[0,p[1],p[2]],[0,1,s],trim,glass);
  }
  m.quad2(line(S.cowl)[2],line(S.glassEnd)[2],pane(roof,S.tail),pane(roof,S.header),[1,0,0],trim,glass);
  m.quad2(pane(roof,S.header),pane(roof,S.tail),pane(0,S.tail),pane(0,S.header),[0,1,0],'paint');
  for(const s of [-1,1]){
    const d=s>0?0:S.len,p=line(d);
    for(let j=0;j<2;j++)m.quad2(p[j],p[j+1],[0,p[j+1][1],s*N],[0,p[j][1],s*N],[0,0,s],'paint');
    const y=at(d)-.145, end=(x,t)=>[x,t,s*(N+.01)];
    m.quad2(end(W*.48,y),end(W-.135,y),end(W-.135,y+.095),end(W*.48,y+.075),[0,0,s],s===1?'head':'tail');
    m.quad2(end(0,S.sill+.04),end(W*.48,S.sill+.04),end(W*.42,y-.045),end(0,y-.045),[0,0,s],trim,C.black);
  }
  if(S.aero==='wing')m.box(0,at(S.len-.22)+.248,-N+.18,1.73,.06,.26,trim,C.black);
  for(const axle of [S.over,S.over+S.wb]){
    const P=(x,r,i)=>[x,R+r*Math.cos(i*Math.PI/5),z(axle)+r*Math.sin(i*Math.PI/5)];
    for(let i=0;i<10;i++){
      m.quad2(P(W,R,i),P(W,R,i+1),P(W-.22,R,i+1),P(W-.22,R,i),[0,Math.cos((i+.5)*Math.PI/5),Math.sin((i+.5)*Math.PI/5)],trim,C.tyre);
      m.quad2(P(W,R,i),P(W,R,i+1),P(W,S.rim,i+1),P(W,S.rim,i),[1,0,0],trim,C.tyre);
      m.quad2(P(W,0,i),P(W,S.rim,i),P(W,S.rim,i+1),P(W,0,i),[1,0,0],trim,[.13,.14,.15]);
    }
  }
  return m.build();
}

// Test drives are isolated from the normal save and use the same variant
// resolver as a car borrowed on the street.
export function demoCar(name) {
  if(!BODIES[name]?.tune)return null;
  const s=BODIES[name];
  if(s.code!==undefined)return {kind:s.kind,variant:encoded(s,s.code),color:s.paint};
  const palette={regent:0xc7cbd1,regentS:0x36404a,summit:0x1a3865,summitR:0x1458ce,
    seneca:0x96bdca,senecaRS:0xcc1610,strada:0xff5b0a,stradaSV:0xf6c20d};
  for(let variant=0;variant<100000;variant++){
    if(bodyFor('sedan',variant)===name)return {kind:"sedan",variant,color:palette[name]};
  }
  return null;
}

// Run this same versioned module as a background geometry builder. No second
// dependency graph or separate mesh downloads. Livery panels stay on the main thread.
export function carWorker(){
  return new Worker(import.meta.url,{type:'module',name:'roc-car-bodies'});
}
if(typeof DedicatedWorkerGlobalScope!=='undefined' && self instanceof DedicatedWorkerGlobalScope && self.location.href===import.meta.url){
  self.onmessage=({data:{name,far}})=>{
    const {panel,belt,...car}=buildCar(name,{detail:far?0:1});
    const buffers=Object.values(car.groups).flatMap(g=>Object.values(g).map(a=>a.buffer));
    self.postMessage({name,far,car},buffers);
  };
}
