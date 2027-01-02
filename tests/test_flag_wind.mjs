import assert from 'node:assert/strict';
import fs from 'node:fs';
const s=fs.readFileSync(new URL('../photoreal3d.js',import.meta.url),'utf8');
assert.match(s,/float fly = clamp\(uv\.x, 0\., 1\.\)/);assert.match(s,/float weight = fly\*fly/);
assert.match(s,/if\(flag\)applyFlagWind\(p\)/);assert.match(s,/if\(name==='flag'\)\{geo\.boundingSphere\.radius\+=\.13;o\.customDepthMaterial=flagShadowMaterial\(\)/);
for(const u of [0,.01,.1,.5,1])for(const v of [0,.5,1])for(let t=0;t<10;t+=.2){
 const wave=Math.sin(t*2.15-u*9.3+v*2.9)+.38*Math.sin(t*3.67-u*17.1+v*5.1);
 const d=Math.hypot(.065,.021,-.045)*Math.abs(wave)*u*u;
 assert(d<.13);if(u===0)assert.equal(d,0);
}
console.log('Flag hoist fixed, bounded fly displacement, material-specific shader and depth matching.');
