// Unpacks one photographic building away from the main thread, so nothing stutters while the player moves. The same functions run on the page
// when a browser refuses the worker. Format 2 is written by encode() in tools/photoreal/gamepack.py.
async function bytes(url) {                                       // kept in the browser between visits; the address carries a fingerprint of the building
  let box = null, r = null; try { box = await caches.open('roc-buildings-1'); r = await box.match(url); } catch { /* private window or plain http */ }
  if (!r) { r = await fetch(url); if (!r.ok) throw Error(url+' '+r.status); if (box) { try { await box.put(url, r.clone()); await tidy(box, url); } catch { /* full */ } } }
  return new Uint8Array(await r.arrayBuffer());
}
let puts = 0;
async function tidy(box, url) { const path = u => u.split('?')[0]; const keys = await box.keys(); for (const k of keys) if (k.url !== new URL(url, self.location.href).href && path(k.url) === path(new URL(url, self.location.href).href)) await box.delete(k); if (++puts % 20 === 0) for (const k of keys.slice(0, Math.max(0, keys.length-900))) await box.delete(k); }
async function gunzip(b) { return b[0] === 31 && b[1] === 139 ? new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : b; }
export function decode(raw, n, atlas) {
  let at = 0;
  const col = size => { const o = new Int32Array(n); for (let k = 0; k < size; k++) { const s = 8*k; for (let i = 0; i < n; i++) o[i] |= raw[at+i] << s; at += n; } for (let i = 0; i < n; i++) o[i] = (o[i] >>> 1) ^ -(o[i] & 1); return o; };
  const run = size => { const o = col(size); for (let i = 1; i < n; i++) o[i] += o[i-1]; return o; };
  const four = (size, put) => { let v = run(size); for (let i = 0; i < n; i++) put(i*4, v[i]); for (let k = 1; k < 4; k++) { const d = col(size); for (let i = 0; i < n; i++) { v[i] += d[i]; put(i*4+k, v[i]); } } };
  const position = new Float32Array(n*12), uv = new Float32Array(n*8), normal = new Int8Array(n*16), uv1 = new Uint16Array(n*8), extra = new Uint8Array(n*16);
  for (let c = 0; c < 3; c++) four(3, (i, v) => { position[i*3+c] = v/2000; });
  for (let c = 0; c < 2; c++) four(3, (i, v) => { uv[i*2+c] = v/4096; });
  for (let c = 0; c < 3; c++) four(2, (i, v) => { normal[i*4+c] = v; });
  const x = run(3), y = run(3), w = run(3), h = run(3), X = 65535/atlas[0], Y = 65535/atlas[1];
  for (let i = 0; i < n; i++) { const a = (x[i]+.5)*X, b = (x[i]+w[i]-.5)*X, c = (y[i]+.5)*Y, d = (y[i]+h[i]-.5)*Y, o = i*8; uv1[o] = a; uv1[o+1] = c; uv1[o+2] = b; uv1[o+3] = c; uv1[o+4] = b; uv1[o+5] = d; uv1[o+6] = a; uv1[o+7] = d; }
  for (let c = 0; c < 4; c++) four(2, (i, v) => { extra[i*4+c] = v; });
  if (at !== raw.length) throw Error('Building file does not match its index');
  return {position, uv, normal, uv1, extra};
}
export async function loadPart(url, quads, atlas) { const packed = await bytes(url); return {...decode(await gunzip(packed), quads, atlas), size: packed.length}; }
export async function loadShade(url) {                            // baked sky light, one byte per texel instead of four
  const b = await bytes(url), bmp = await createImageBitmap(new Blob([b], {type: 'image/webp'}), {colorSpaceConversion: 'none', premultiplyAlpha: 'none'}), w = bmp.width, h = bmp.height;
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), {width: w, height: h}), g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(bmp, 0, 0); bmp.close?.();
  const d = g.getImageData(0, 0, w, h).data, o = new Uint8Array(w*h); for (let i = 0; i < o.length; i++) o[i] = d[i*4]; return {data: o, width: w, height: h, size: b.length};
}
// ---- pictures packed for the graphics card: an eighth of the memory, so many more fit on a phone. Encoded here, because one file then serves every device.
const inten = [[2, 8], [5, 17], [9, 29], [13, 42], [18, 60], [24, 80], [33, 106], [47, 183]];
export function encodeBC1(px, w, h) {
  const bw = (w+3) >> 2, bh = (h+3) >> 2, out = new Uint8Array(bw*bh*8), v = new DataView(out.buffer), B = new Uint8Array(48); let o = 0;
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++, o += 8) {
    let r0 = 255, g0 = 255, b0 = 255, r1 = 0, g1 = 0, b1 = 0;
    for (let y = 0, k = 0; y < 4; y++) { const Y = Math.min(h-1, by*4+y)*w; for (let x = 0; x < 4; x++, k += 3) { const i = (Y+Math.min(w-1, bx*4+x))*4, r = px[i], g = px[i+1], b = px[i+2]; B[k] = r; B[k+1] = g; B[k+2] = b; if (r < r0) r0 = r; if (r > r1) r1 = r; if (g < g0) g0 = g; if (g > g1) g1 = g; if (b < b0) b0 = b; if (b > b1) b1 = b; } }
    let cr = 0, cb = 0; const mr = (r0+r1) >> 1, mg = (g0+g1) >> 1, mb = (b0+b1) >> 1; for (let k = 0; k < 48; k += 3) { const g = B[k+1]-mg; cr += (B[k]-mr)*g; cb += (B[k+2]-mb)*g; }
    if (cr < 0) { const t = r0; r0 = r1; r1 = t; } if (cb < 0) { const t = b0; b0 = b1; b1 = t; }
    const ir = (r1-r0)/16, ig = (g1-g0)/16, ib = (b1-b0)/16; r0 += ir; r1 -= ir; g0 += ig; g1 -= ig; b0 += ib; b1 -= ib;
    let hi = Math.round(r1*31/255) << 11 | Math.round(g1*63/255) << 5 | Math.round(b1*31/255), lo = Math.round(r0*31/255) << 11 | Math.round(g0*63/255) << 5 | Math.round(b0*31/255), bits = 0;
    if (hi === lo) { v.setUint16(o, hi, true); v.setUint16(o+2, lo, true); continue; } if (hi < lo) { const t = hi; hi = lo; lo = t; }
    const R1 = (hi >> 11)*255/31, G1 = (hi >> 5 & 63)*255/63, B1 = (hi & 31)*255/31, R0 = (lo >> 11)*255/31, G0 = (lo >> 5 & 63)*255/63, B0 = (lo & 31)*255/31, dr = R1-R0, dg = G1-G0, db = B1-B0, q = 3/(dr*dr+dg*dg+db*db);
    for (let i = 0, k = 0; i < 16; i++, k += 3) { let t = ((B[k]-R0)*dr+(B[k+1]-G0)*dg+(B[k+2]-B0)*db)*q+.5; t = t < 0 ? 0 : t > 3 ? 3 : t | 0; bits |= (t === 3 ? 0 : t === 2 ? 2 : t === 1 ? 3 : 1) << (i*2); }
    v.setUint16(o, hi, true); v.setUint16(o+2, lo, true); v.setUint32(o+4, bits >>> 0, true);
  } return out;
}
export function encodeETC(px, w, h) {
  const bw = (w+3) >> 2, bh = (h+3) >> 2, out = new Uint8Array(bw*bh*8), P = new Uint8Array(48), L = new Float32Array(16), clamp = c => c < 0 ? 0 : c > 255 ? 255 : c; let o = 0;
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++, o += 8) {
    const s = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];                       // sums of the four 2x2 corners
    for (let y = 0; y < 4; y++) { const Y = Math.min(h-1, by*4+y)*w; for (let x = 0; x < 4; x++) { const i = (Y+Math.min(w-1, bx*4+x))*4, k = (x*4+y), c = ((y >> 1)*2+(x >> 1))*3; P[k*3] = px[i]; P[k*3+1] = px[i+1]; P[k*3+2] = px[i+2]; s[c] += px[i]; s[c+1] += px[i+1]; s[c+2] += px[i+2]; L[k] = px[i]*.3+px[i+1]*.59+px[i+2]*.11; } }
    let dv = 0, dh = 0; for (let c = 0; c < 3; c++) { dv += Math.abs(s[c]+s[6+c]-s[3+c]-s[9+c]); dh += Math.abs(s[c]+s[3+c]-s[6+c]-s[9+c]); } const flip = dh > dv ? 1 : 0; // split the block where the colours differ more
    const A = flip ? [s[0]+s[3], s[1]+s[4], s[2]+s[5]] : [s[0]+s[6], s[1]+s[7], s[2]+s[8]], C = flip ? [s[6]+s[9], s[7]+s[10], s[8]+s[11]] : [s[3]+s[9], s[4]+s[10], s[5]+s[11]], a5 = A.map(q => Math.round(q/8*31/255)), c5 = C.map(q => Math.round(q/8*31/255)), d = c5.map((q, i) => q-a5[i]), diff = d.every(q => q >= -4 && q <= 3); let ba, bc;
    if (diff) { for (let c = 0; c < 3; c++) out[o+c] = a5[c] << 3 | d[c] & 7; ba = a5.map(q => q << 3 | q >> 2); bc = c5.map(q => q << 3 | q >> 2); } else { const a4 = A.map(q => Math.round(q/8*15/255)), c4 = C.map(q => Math.round(q/8*15/255)); for (let c = 0; c < 3; c++) out[o+c] = a4[c] << 4 | c4[c]; ba = a4.map(q => q*17); bc = c4.map(q => q*17); }
    let msb = 0, lsb = 0; const tab = [0, 0];
    for (let sub = 0; sub < 2; sub++) { const b = sub ? bc : ba, lb = b[0]*.3+b[1]*.59+b[2]*.11; let far = 0, sum = 0; for (let k = 0; k < 16; k++) if ((flip ? k & 3 : k >> 2) >> 1 === sub) { const e = Math.abs(L[k]-lb); sum += e; if (e > far) far = e; }
      const want = far*.8+sum/8*.45; let t = 0; while (t < 7 && inten[t][1] < want) t++; if (t && want-inten[t-1][1] < inten[t][1]-want) t--; tab[sub] = t; const [m, M] = inten[t], mid = (m+M)/2;
      for (let k = 0; k < 16; k++) if ((flip ? k & 3 : k >> 2) >> 1 === sub) { const e = L[k]-lb; if (e < 0) msb |= 1 << k; if (Math.abs(e) > mid) lsb |= 1 << k; } }
    out[o+3] = tab[0] << 5 | tab[1] << 2 | (diff ? 2 : 0) | flip; out[o+4] = msb >> 8; out[o+5] = msb & 255; out[o+6] = lsb >> 8; out[o+7] = lsb & 255;
  } return out;
}
const half = (p, w, h) => { const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), o = new Uint8ClampedArray(W*H*4); for (let y = 0; y < H; y++) { const a = Math.min(h-1, y*2)*w, b = Math.min(h-1, y*2+1)*w; for (let x = 0; x < W; x++) { const l = Math.min(w-1, x*2), r = Math.min(w-1, x*2+1), i = (y*W+x)*4; for (let c = 0; c < 3; c++) o[i+c] = (p[(a+l)*4+c]+p[(a+r)*4+c]+p[(b+l)*4+c]+p[(b+r)*4+c]+2) >> 2; o[i+3] = 255; } } return [o, W, H]; };
export function packPicture(p, w, h, format) { const enc = format === 'etc' ? encodeETC : encodeBC1, mips = []; for (;;) { mips.push({data: enc(p, w, h), width: w, height: h}); if (w <= 4 && h <= 4) break; [p, w, h] = half(p, w, h); } return mips; }
// Same driver round-trip diagnostic that previously ran only on the page.
// A worker may operate on a different GPU; callers must compare the fingerprint
// and fall back to the original canvas path if they cannot verify equivalence.
export function textureProbeFingerprint(g){
  try{const e=g.getExtension('WEBGL_debug_renderer_info');if(!e)return null;
    const vendor=g.getParameter(e.UNMASKED_VENDOR_WEBGL),renderer=g.getParameter(e.UNMASKED_RENDERER_WEBGL),version=g.getParameter(g.VERSION),shader=g.getParameter(g.SHADING_LANGUAGE_VERSION);
    if(!vendor||!renderer||!version||!shader)return null;return JSON.stringify([vendor,renderer,version,shader]);
  }catch{return null;}
}
export function probePackedPicture(format,includePixels=false){
  let g=null;try{
    const n=16,px=new Uint8ClampedArray(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++)px.set([x*16,y*16,255-x*8,255],(y*n+x)*4);
    const c=typeof document==='undefined'?new OffscreenCanvas(n,n):Object.assign(document.createElement('canvas'),{width:n,height:n});
    g=c.getContext('webgl2');const e=g.getExtension(format==='etc'?'WEBGL_compressed_texture_etc':'WEBGL_compressed_texture_s3tc'),f=format==='etc'?e.COMPRESSED_RGB8_ETC2:e.COMPRESSED_RGB_S3TC_DXT1_EXT;
    const fingerprint=textureProbeFingerprint(g);g.bindTexture(g.TEXTURE_2D,g.createTexture());g.compressedTexImage2D(g.TEXTURE_2D,0,f,n,n,0,packPicture(px,n,n,format)[0].data);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);
    const p=g.createProgram();for(const [k,t] of [[g.VERTEX_SHADER,'#version 300 es\nvoid main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; gl_Position = vec4(p, 0., 1.); }'],[g.FRAGMENT_SHADER,'#version 300 es\nprecision highp float; uniform sampler2D t; out vec4 o; void main() { o = texelFetch(t, ivec2(gl_FragCoord.xy), 0); }']]){const q=g.createShader(k);g.shaderSource(q,t);g.compileShader(q);g.attachShader(p,q);}
    g.linkProgram(p);g.useProgram(p);g.viewport(0,0,n,n);g.drawArrays(g.TRIANGLES,0,3);const r=new Uint8Array(n*n*4);g.readPixels(0,0,n,n,g.RGBA,g.UNSIGNED_BYTE,r);let d=0;for(let i=0;i<r.length;i++)d+=Math.abs(r[i]-px[i]);
    const error=g.getError(),meanError=d/r.length;return {good:error===0&&meanError<14,fingerprint,meanError,error,...(includePixels?{pixels:Array.from(r)}:{})};
  }catch{return {good:false,fingerprint:null};}finally{try{g?.getExtension('WEBGL_lose_context')?.loseContext();}catch{}}
}
export async function loadPicture(url, width, format) {
  const r = await fetch(url); if (!r.ok) throw Error(url+' '+r.status); const blob = await r.blob(), opt = {imageOrientation: 'flipY', colorSpaceConversion: 'none', premultiplyAlpha: 'none'}; let bmp = await createImageBitmap(blob, opt); if (width && bmp.width > width) { const h = Math.round(bmp.height*width/bmp.width/4)*4; bmp.close(); bmp = await createImageBitmap(blob, {...opt, resizeWidth: width, resizeHeight: h, resizeQuality: 'high'}); }
  const w = bmp.width & ~3, h = bmp.height & ~3, g = new OffscreenCanvas(w, h).getContext('2d', {willReadFrequently: true}); g.drawImage(bmp, 0, 0, w, h); bmp.close(); return {mips: packPicture(g.getImageData(0, 0, w, h).data, w, h, format), width: w, height: h};
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = async ({data: {n, kind, args}}) => {
  try { const r = await ({part: loadPart, shade: loadShade, picture: loadPicture, trust: probePackedPicture})[kind](...args); self.postMessage({n, r}, [...Object.values(r).filter(v => v?.buffer), ...(r.mips || []).map(m => m.data)].map(v => v.buffer)); } catch (e) { self.postMessage({n, error: e.message}); } };
