// Private provisional art-direction palette. No reference images, biometric
// scans, pixel samples, or uniquely identifying source textures are stored.
// Shapes are hand-tuned, approximate fictional models for review.
export const CAST_FACE_PROFILES={
 connor:{skin:0xd8aa92,hair:0x352a24,iris:0x63462e,build:'stocky',shape:{cheek:.045,jaw:.012,chinY:.004,chinZ:-.002,noseW:-.18,noseZ:-.004,mouthW:.03,lips:-.0006,smile:.0045,lid:.12,brow:.002,browFull:1.04,crest:.008,fringe:.025,sweep:.008}},
 nico:{bodyVariant:'slim',skin:0xd4a88e,hair:0x302820,iris:0x57412e,beard:false,shape:{cheek:.025,jaw:-.055,chinY:.004,chinZ:-.003,noseW:-.10,noseZ:-.004,mouthW:.045,lips:.0005,smile:.003,lid:.10,brow:.004,browFull:.96,crest:.004,fringe:.024,sweep:-.006}},
 lena:{skin:0xe3b7a0,hair:0x35271f,iris:0x585142,shape:{cheek:.02,jaw:-.07,chinY:.003,chinZ:-.001,noseW:-.09,noseZ:-.002,mouthW:.10,lips:.0016,lid:-.12,brow:.003,browFull:.92,hairLength:.84}},
 rae:{skin:0xd7aa92,hair:0x4a3021,iris:0x543629,shape:{cheek:-.02,jaw:-.09,chinY:0,chinZ:-.001,noseW:-.08,noseZ:.001,mouthW:.11,lips:.0012,lid:-.10,brow:.001,browFull:.88,hairLength:.80,hairWave:.006}},
 wes:{bodyVariant:'broad',glasses:'thin-square',skin:0xd5a287,hair:0x503624,beardColor:0x493020,iris:0x664b33,beard:true,shape:{cheek:.07,jaw:.09,chinY:-.001,chinZ:.002,noseW:.025,noseZ:-.003,mouthW:.05,lid:-.20,brow:.001,browFull:1.03,crest:.014,fringe:.009,beardFull:1.05}},
 broker:{bodyVariant:'slim',skin:0xe0b39b,hair:0x76543c,iris:0x574b38,beard:'mustache',shape:{cheek:-.03,jaw:.04,chinY:-.002,chinZ:.001,noseW:-.09,noseZ:.002,mouthW:.09,lid:-.18,brow:.002,browFull:.83,crest:.018,fringe:-.003,sweep:.001}},
 brick:{bodyVariant:'broad',hatScale:.84,skin:0xd8a38b,hair:0xb77742,beardColor:0x7f3e24,iris:0x657d82,beard:true,shape:{cheek:.02,jaw:.08,chinY:-.003,chinZ:.001,noseW:.02,noseZ:.003,mouthW:.06,lid:-.23,brow:0,browFull:.94,crest:-.011,fringe:0,beardFull:1.08}},
 mick:{bodyVariant:'average',glasses:'slim-smoke',skin:0xcb9476,hair:0x372820,iris:0x61432b,beard:'stubble',shape:{cheek:.04,jaw:-.05,chinY:-.002,chinZ:.001,noseW:-.055,noseZ:.003,mouthW:.02,lips:.0012,lid:-.13,brow:.001,browFull:.96,crest:.029,fringe:.014,sweep:-.009,hairWave:.005}},
 jules:{bodyVariant:'average',glasses:'metal-round',skin:0xc89c7d,hair:0x634a36,iris:0x4a3528,beard:'stubble',shape:{cheek:.04,jaw:.09,chinY:.001,chinZ:.002,noseW:-.06,noseZ:.001,mouthW:.03,lips:.0005,lid:-.20,brow:.002,browFull:.93,crest:.003,fringe:.001}},
 cal:{bodyVariant:'broad',skin:0xd1a486,hair:0x2f2721,iris:0x4e3829,beard:false,shape:{cheek:.055,jaw:.06,chinY:.007,chinZ:-.002,noseW:.09,noseZ:-.001,mouthW:-.02,lid:-.28,brow:.001,browFull:.91,crest:.005,fringe:.011}},
 zeke:{bodyVariant:'average',glasses:'thin-square',skin:0xbe8e72,hair:0x352722,iris:0x3f2e22,beard:false,shape:{cheek:.045,jaw:.055,chinY:.003,noseW:.05,noseZ:-.002,mouthW:-.03,lid:-.19,brow:.001,browFull:.82,crest:.009,fringe:.001}},
 // Described only: user supplied tall/blonde, not facial photos.
 hank:{bodyVariant:'average',hair:0xb38c53,beard:'stubble',beardColor:0x89643d,shape:{cheek:.02,jaw:.02,lid:-.10,crest:.004}},
 noa:{bodyVariant:'average',hair:0xbda67d,shape:{hairLength:.85}},
 // Provisional fictional antagonist, no supplied likeness.
 callahan:{bodyVariant:'average',shape:{cheek:-.03,jaw:.05,lid:-.15,crest:-.002}}
};
// Second-pass individually sculpted lower-face proportions, brows and hairlines.
const SCULPTS={
 connor:{temple:.03,forehead:.005,cheek:.13,cheekbone:.04,mandible:.02,jaw:.045,chinWidth:.08,chinY:.010,chinZ:-.005,lowerLength:.003,noseW:-.23,bridge:-.002,noseTipY:.002,mouthW:.12,lips:-.001,smile:.005,brow:.001,browTilt:-.002,lid:.25,crest:.006,fringe:.023,part:-.018,partHeight:.010,sideFade:.23,hairline:.001,crownDepth:.006},
 nico:{temple:-.04,forehead:.003,cheek:-.035,cheekbone:.075,mandible:-.035,jaw:-.055,chinWidth:.02,chinY:.002,lowerLength:.001,noseW:-.10,bridge:.001,noseTipY:0,mouthW:.075,lips:.0008,brow:.002,browTilt:.001,lid:.21,crest:.013,fringe:.018,part:.020,partHeight:-.009,hairline:.005,sideFade:.38,crownDepth:-.003},
 lena:{temple:.025,forehead:.005,cheek:.075,cheekbone:.14,mandible:-.05,chinWidth:-.09,noseW:-.16,bridge:.001,mouthW:.15,lips:.0024,lid:.22,brow:.003,browTilt:-.002,hairLength:.95},
 rae:{temple:-.045,forehead:.001,cheek:-.075,cheekbone:.08,mandible:-.13,chinWidth:-.18,chinY:-.004,noseW:-.07,bridge:.003,mouthW:.09,lips:.004,brow:.001,browTilt:.002,lid:.15,hairLength:.77,hairWave:.011},
 wes:{temple:.07,cheek:.12,cheekbone:.10,mandible:.18,jaw:.14,chinWidth:.15,chinY:.002,noseW:.08,bridge:.003,mouthW:.11,lowerLength:.004,crest:.021,fringe:.002,sideFade:.29,hairline:.015,part:.009,partHeight:.009,lid:.16},
 broker:{temple:-.09,cheek:-.14,cheekbone:.12,mandible:-.10,jaw:-.09,chinWidth:-.07,chinY:-.008,lowerLength:-.004,noseW:-.13,bridge:.004,noseTipY:-.002,mouthW:.13,crest:.029,sideFade:.40,hairline:.020,part:-.018,partHeight:.011,crownDepth:-.003,lid:.16},
 brick:{temple:.04,cheek:.055,mandible:.17,jaw:.18,chinWidth:.17,chinY:-.003,noseW:.07,bridge:.002,mouthW:.075,lowerLength:-.003,lid:.19},
 mick:{temple:-.04,cheek:-.04,cheekbone:.12,mandible:-.05,chinWidth:.025,chinY:-.006,lowerLength:-.003,noseW:-.055,bridge:.006,mouthW:.08,lips:.0019,crest:.030,fringe:.007,part:-.025,partHeight:.018,hairline:.015,sideFade:.22,crownDepth:.008},
 jules:{temple:.035,cheek:.12,cheekbone:.15,mandible:.16,jaw:.14,chinWidth:.15,chinY:.003,noseW:.025,bridge:.003,mouthW:.07,crest:.001,sideFade:.45,hairline:.017,part:.013,partHeight:-.003,lid:.14},
 cal:{temple:.12,forehead:-.003,cheek:.16,cheekbone:.13,mandible:.17,jaw:.20,chinWidth:.20,chinY:.012,lowerLength:.003,noseW:.22,bridge:-.003,noseTipY:.002,mouthW:-.09,lips:.0015,smile:.006,brow:.002,browTilt:-.002,lid:.24,crest:-.008,fringe:.011,sideFade:.19,hairline:.013,part:.015,partHeight:-.004,crownDepth:-.005},
 zeke:{temple:.07,forehead:.002,cheek:.06,cheekbone:.16,mandible:.09,chinWidth:.03,chinY:.004,noseW:.14,bridge:0,mouthW:-.07,lips:.0022,brow:.002,browTilt:-.002,lid:.22,crest:.008,sideFade:.40,hairline:.015,part:-.012,partHeight:.007},
 // No recognizable photo model is asserted for these descriptions.
 hank:{temple:-.025,cheek:-.015,mandible:.02,jaw:.025,chinWidth:.06,chinY:.002,lowerLength:-.001,noseW:.035,bridge:.001,mouthW:.09,crest:.012,sideFade:.28,hairline:.010,part:-.025,partHeight:.011,fringe:.008,lid:.19},
 noa:{temple:.03,cheek:.05,mandible:-.06,chinWidth:-.08,mouthW:.16,lips:.003,brow:.002,lid:.20,hairLength:.94,hairWave:.008},
 callahan:{temple:-.08,cheek:-.17,cheekbone:.17,mandible:.13,jaw:.09,chinWidth:.12,chinY:-.007,lowerLength:-.005,noseW:.09,bridge:.006,mouthW:-.04,crest:-.009,sideFade:.46,hairline:.025,part:.020,partHeight:-.008}
};
for(const [id,sculpt] of Object.entries(SCULPTS))Object.assign(CAST_FACE_PROFILES[id].shape,sculpt);
// Separate grooming silhouettes, not a single rescaled haircut. Artist-directed
// from supplied references where present. No photo sampling or scan is stored.
const GROOMS={
 connor:{style:'sweep',lift:.019,lean:-.019,front:.006,side:.77,wave:.0037,part:-.018,eyeRelax:-0.348,browWidth:1.3,expression:.24},
 nico:{style:'crop',lift:-.007,lean:.001,front:-.009,side:.84,wave:.0045,part:.012,eyeRelax:-0.228,browWidth:1.24,expression:.20},
 lena:{style:'long',lift:.006,lean:.001,side:1.01,wave:.005,part:-.009,eyeRelax:-0.186,browWidth:1.12,expression:.34},
 rae:{style:'long',lift:.002,lean:-.002,side:.97,wave:.009,part:.001,eyeRelax:-0.204,browWidth:1.05,expression:.36},
 wes:{style:'crew',lift:-.010,lean:.004,front:.012,side:.89,wave:.002,part:.014,eyeRelax:-0.276,browWidth:1.17,expression:.22},
 broker:{style:'sweep',lift:.024,lean:.022,front:.010,side:.82,wave:.005,part:.002,eyeRelax:-0.312,browWidth:1.04,expression:.42},
 brick:{style:'crew',lift:-.013,lean:0,side:.82,wave:.002,part:.012,eyeRelax:-0.312,browWidth:1.16,expression:.25},
 mick:{style:'curl',lift:.024,lean:-.006,front:-.006,side:1.02,wave:.008,part:-.012,eyeRelax:-0.258,browWidth:1.25,expression:.38},
 jules:{style:'crew',lift:-.018,lean:.002,front:.014,side:.75,wave:.001,part:.011,eyeRelax:-0.222,browWidth:1.09,expression:.27},
 cal:{style:'crop',lift:-.010,lean:.009,front:-.006,side:.85,wave:.0030,part:.016,eyeRelax:-0.294,browWidth:1.20,expression:.31},
 zeke:{style:'crop',lift:-.016,lean:-.002,front:.008,side:.81,wave:.0016,part:-.010,eyeRelax:-0.204,browWidth:1.10,expression:.28},
 hank:{style:'sweep',lift:.008,lean:-.016,front:.007,side:.86,wave:.0032,part:-.012,eyeRelax:-0.282,browWidth:1.16,expression:.26},
 noa:{style:'long',lift:.004,lean:.001,side:1.01,wave:.007,part:.006,eyeRelax:-0.18,browWidth:1.05,expression:.28},
 callahan:{style:'crew',lift:-.019,lean:.007,front:.016,side:.79,wave:.001,part:.01,eyeRelax:-0.372,browWidth:1.23,expression:.05}
};
for(const [id,groom] of Object.entries(GROOMS))CAST_FACE_PROFILES[id].groom=groom;
// A few visible individual differences confirmed by the references.
Object.assign(CAST_FACE_PROFILES.connor.shape,{mouthW:.17,chinWidth:.04,chinY:.003,cheek:.095,forehead:.008,noseW:-.09,bridge:.002,brow:.003});
Object.assign(CAST_FACE_PROFILES.nico.shape,{jaw:-.105,chinWidth:-.09,cheek:-.06,mouthW:.10,cheekbone:.12,forehead:.001});
Object.assign(CAST_FACE_PROFILES.mick.shape,{jaw:-.012,chinWidth:-.03,lowerLength:.001,bridge:.004});
// Local face feature directions after reviewing the supplied front and
// three-quarter references. These are illustrative artist controls, not
// measured biometric records or a claim of exact scanned likeness.
const FACE_DETAILS={
 connor:{cheekWidth:.095,jawWidth:.045,chinLift:.0038,noseWidth:.075,bridgeWidth:.035,noseLift:.0005,mouthWidth:.072,eyeSpacing:-.0004,browArch:.0005,browHeight:-.0012},
 nico:{cheekWidth:.075,jawWidth:.015,chinLift:.0045,noseWidth:.035,bridgeWidth:-.025,mouthWidth:.065,eyeSpacing:.0008,browArch:.0011,browHeight:-.0005},
 lena:{cheekWidth:.125,jawWidth:-.055,chinLift:.0031,noseWidth:-.045,bridgeWidth:-.035,mouthWidth:.09,eyeSpacing:.0010,browArch:.0030,browHeight:.0001},
 rae:{cheekWidth:.045,jawWidth:-.065,chinLift:.0014,noseWidth:-.020,bridgeWidth:.035,mouthWidth:.105,eyeSpacing:-.0005,browArch:.0033,browHeight:.0004},
 wes:{cheekWidth:.085,jawWidth:.08,chinLift:.0030,noseWidth:.09,bridgeWidth:.045,mouthWidth:.06,eyeSpacing:.0005,browArch:.0010,browHeight:-.0007,beardLength:.0040},
 broker:{cheekWidth:-.055,jawWidth:-.035,chinLift:.0012,noseWidth:-.035,bridgeWidth:.08,noseLift:-.0012,mouthWidth:.10,eyeSpacing:-.0007,browArch:.0017,browHeight:0,beardLength:.0040},
 mick:{cheekWidth:.035,jawWidth:.015,chinLift:-.0010,noseWidth:.06,bridgeWidth:.09,noseLift:-.0018,mouthWidth:.02,eyeSpacing:.0004,browArch:.0018,browHeight:-.0010,beardLength:.0021},
 jules:{cheekWidth:.065,jawWidth:.055,chinLift:.0032,noseWidth:.05,bridgeWidth:.03,mouthWidth:.045,eyeSpacing:-.0001,browArch:.0015,browHeight:-.0006,beardLength:.0028},
 cal:{cheekWidth:.11,jawWidth:.095,chinLift:.0047,noseWidth:.085,bridgeWidth:.045,mouthWidth:.025,eyeSpacing:.0006,browArch:.0008,browHeight:-.0006},
 zeke:{cheekWidth:.075,jawWidth:.04,chinLift:.0017,noseWidth:.055,bridgeWidth:.02,mouthWidth:.025,eyeSpacing:-.0004,browArch:.0013,browHeight:-.0004},
 brick:{cheekWidth:.08,jawWidth:.105,chinLift:.0014,noseWidth:.055,bridgeWidth:.06,mouthWidth:.045,eyeSpacing:.0007,browArch:.0008,browHeight:-.001,beardLength:.0046}
};
// Additional hand-reviewed, bounded shape direction; account for different
// smiles, camera angles and reference lighting, not photographic biometrics.
Object.assign(FACE_DETAILS.connor,{eyeSpacing:-.0012,cheekWidth:.12});
Object.assign(FACE_DETAILS.nico,{noseWidth:.14,mouthWidth:.14,jawWidth:.045});
Object.assign(FACE_DETAILS.lena,{noseWidth:.065,mouthWidth:.15,jawWidth:.020,eyeSpacing:-.0006});
Object.assign(FACE_DETAILS.rae,{noseWidth:.075,mouthWidth:.15,cheekWidth:-.025});
Object.assign(FACE_DETAILS.broker,{noseWidth:.055,mouthWidth:.15,eyeSpacing:-.0012});
Object.assign(FACE_DETAILS.wes,{cheekWidth:.12,jawWidth:.13,chinLift:.0005});
Object.assign(FACE_DETAILS.cal,{noseWidth:.025,mouthWidth:-.005,eyeSpacing:-.0010,chinLift:.001});
Object.assign(FACE_DETAILS.brick,{eyeSpacing:-.0012,chinLift:.0035,cheekWidth:.03});
Object.assign(FACE_DETAILS.zeke,{noseWidth:-.025,cheekWidth:.12,chinLift:-.0025,eyeSpacing:-.0010});
for(const [id,detail] of Object.entries(FACE_DETAILS))CAST_FACE_PROFILES[id].detail=detail;
 Object.assign(CAST_FACE_PROFILES.connor.shape,{mouthW:.18,cheek:.125,chinY:.001,jaw:.07});
 Object.assign(CAST_FACE_PROFILES.lena.shape,{cheek:.10,chinY:.001,lips:.003,mouthW:.175});
 Object.assign(CAST_FACE_PROFILES.nico.shape,{cheek:.025,chinY:-.001,mouthW:.13});
 Object.assign(CAST_FACE_PROFILES.cal.shape,{chinY:.005,cheek:.18,jaw:.21});
 Object.assign(CAST_FACE_PROFILES.connor.shape,{chinWidth:-.03,smile:.009});
Object.assign(CAST_FACE_PROFILES.connor.detail,{browArch:0,browHeight:-.0002});
Object.assign(CAST_FACE_PROFILES.wes.shape,{jaw:.18,cheek:.16});
 Object.assign(CAST_FACE_PROFILES.broker.groom,{lift:-.003,lean:.014,part:.019});
// V7 anatomical art direction: broad, bounded controls from individually
// reviewed front/oblique references. No raw landmark vectors or photo pixels.
// Width and depth controls apply smoothly to skull and facial structures;
// translations in metres are tapered before the neck bind seam.
const HEAD_FIT={
 connor:{skull:.025,temple:-.045,cheek:.012,jaw:.018,chinWidth:-.08,chinY:.0015,earScale:.00,earY:.001,eyeX:-.0037,eyeY:-.0029,eyeWidth:-.06,noseWidth:.015,noseY:.0025,noseZ:-.0023,lipWidth:.025,lipFull:.09,lipY:.0015,browY:-.0010,foreheadY:-.0010},
 nico:{skull:.025,temple:-.025,cheek:.020,jaw:.045,chinWidth:-.06,chinY:.0038,earScale:.025,earY:.001,eyeX:-.0022,eyeY:-.0015,eyeWidth:-.015,noseWidth:.14,noseY:.0008,noseZ:-.0014,lipWidth:.105,lipFull:.04,lipY:.0012,browY:-.0012,foreheadY:-.0004},
 lena:{noseWidth:.045,noseY:-.0005,noseZ:.0003,lipWidth:.060,lipFull:.025,lipY:.001,chinY:-.0009},
 rae:{noseWidth:.055,noseY:.0003,noseZ:.0012,lipWidth:.075,lipFull:.030,lipY:.0012,chinY:-.0013},
 wes:{skull:.075,temple:-.06,cheek:.045,jaw:.06,chinWidth:-.04,chinY:.0035,earScale:.045,earY:-.001,eyeX:-.0033,eyeY:-.0030,eyeWidth:-.07,noseWidth:-.055,noseY:.0036,noseZ:-.0035,lipWidth:-.075,lipFull:.105,lipY:.0012,browY:.0010,foreheadY:-.0034},
 mick:{skull:.035,temple:-.040,cheek:.020,jaw:.015,chinWidth:-.045,chinY:-.0010,earScale:.035,earY:.0007,eyeX:-.0024,eyeY:-.0028,eyeWidth:-.025,noseWidth:-.085,noseY:.0027,noseZ:-.0026,lipWidth:-.045,lipFull:.035,lipY:.0002,browY:-.0019,foreheadY:-.0015},
 broker:{skull:.035,temple:-.025,cheek:.015,jaw:.035,chinWidth:-.06,chinY:.0019,earScale:.01,earY:.0005,eyeX:.0005,eyeY:-.0016,eyeWidth:-.04,noseWidth:.19,noseY:.0032,noseZ:.0032,lipWidth:.18,lipFull:.115,lipY:.0022,browY:-.0012,foreheadY:-.0013},
 brick:{skull:.01,temple:-.045,cheek:.025,jaw:-.035,chinWidth:-.135,chinY:.0040,earScale:.03,earY:0,eyeX:-.0042,eyeY:-.0033,eyeWidth:-.065,noseWidth:-.005,noseY:.0020,noseZ:-.0046,lipWidth:.065,lipFull:.155,lipY:-.0010,browY:.0023,foreheadY:.0010},
 jules:{skull:.065,temple:-.035,cheek:.035,jaw:.045,chinWidth:-.045,chinY:.0042,earScale:.015,earY:.0005,eyeX:-.0008,eyeY:-.0037,eyeWidth:-.025,noseWidth:-.025,noseY:.0030,noseZ:-.0013,lipWidth:-.09,lipFull:-.02,lipY:.0015,browY:.0002,foreheadY:-.0025},
 cal:{skull:.075,temple:-.035,cheek:.055,jaw:.055,chinWidth:-.025,chinY:.0048,earScale:.045,earY:-.0007,eyeX:-.0031,eyeY:-.0035,eyeWidth:-.045,noseWidth:-.09,noseY:.0040,noseZ:-.0029,lipWidth:-.08,lipFull:-.16,lipY:.0004,browY:-.0025,foreheadY:-.0032},
 zeke:{skull:.045,temple:-.065,cheek:.025,jaw:.020,chinWidth:-.055,chinY:-.0030,earScale:.035,earY:-.0005,eyeX:-.0022,eyeY:-.0035,eyeWidth:-.06,noseWidth:-.095,noseY:.0035,noseZ:-.0048,lipWidth:-.10,lipFull:-.12,lipY:.0015,browY:-.0012,foreheadY:-.0019}
};
for(const [id,fit] of Object.entries(HEAD_FIT))CAST_FACE_PROFILES[id].headFit=fit;
// Distinct reference silhouettes: more swept volume, natural hairline and age.
Object.assign(CAST_FACE_PROFILES.connor.groom,{lift:.016,lean:-.016,front:-.003,wave:.006,part:-.018,browWidth:1.57});
Object.assign(CAST_FACE_PROFILES.nico.groom,{style:'crop',lift:-.007,front:-.007,wave:.008,side:.82});
Object.assign(CAST_FACE_PROFILES.mick.groom,{lift:.026,part:-.007,wave:.011,side:1.08});
Object.assign(CAST_FACE_PROFILES.broker.groom,{lift:.010,lean:.019,front:.005,wave:.006});
Object.assign(CAST_FACE_PROFILES.connor.shape,{chinWidth:-.03,smile:.009});
Object.assign(CAST_FACE_PROFILES.connor.detail,{browArch:0,browHeight:-.0002});
Object.assign(CAST_FACE_PROFILES.wes.shape,{temple:.12,chinWidth:.02});
Object.assign(CAST_FACE_PROFILES.jules.shape,{chinY:.003,chinWidth:.04});
// User-reference wardrobe direction: original CC0 fitted garment geometry,
 // no personal-image texture projection or recreated commercial logos.
const REFERENCE_WARDROBES={
 nico:{garmentKit:'sports',hoodie:0x376ca6,jeans:0xa9aaaa,shoe:0xe6e8e5},
 lena:{garmentKit:'pink',hoodie:0xd991a0,jeans:0xc58396,shoe:0xded8cf},
 rae:{garmentKit:'tank',hoodie:0x397d76,jeans:0x252329,shoe:0x302b29},
 wes:{garmentKit:'shirt',hoodie:0x253d57,jeans:0x25272c,shoe:0x252323},
 broker:{garmentKit:'suit',hoodie:0xc5b69c,jeans:0xb6a88e,shoe:0x4a372f},
 brick:{garmentKit:'sports',hoodie:0x292c2e,jeans:0xaeb2b5,shoe:0xe2e2df},
 mick:{garmentKit:'shirt',hoodie:0xd5d1c1,jeans:0x353c45,shoe:0xdeddd3,garmentPattern:'shirt-print',glasses:false},
 jules:{garmentKit:'crew',hoodie:0x335c7f,jeans:0x292d36,shoe:0x4a4542},
 cal:{garmentKit:'sports',hoodie:0xda641f,jeans:0x496581,shoe:0xd5d7d4,garmentPattern:'shorts-print'},
 zeke:{garmentKit:'tee',hoodie:0xe2dfd8,jeans:0x242429,shoe:0xf1f0eb,garmentPattern:'contrast'},
 hank:{garmentKit:'puffer',hoodie:0x625849,jeans:0x373733,shoe:0x38312e},
 noa:{garmentKit:'puffer',hoodie:0x29425e,jeans:0x34343b,shoe:0xc7c4bb},
 callahan:{garmentKit:'puffer',hoodie:0x34383c,jeans:0x292a2c,shoe:0x272829}
};
for(const [id,wardrobe] of Object.entries(REFERENCE_WARDROBES))Object.assign(CAST_FACE_PROFILES[id],wardrobe);
export function castFaceLook(look){const p=CAST_FACE_PROFILES[look.characterId];return p?{...look,...p}:look;}
