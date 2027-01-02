import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {NIGHT,SNOW,SEASON} from './weather.js?v=5abae64f22';
import {SEEN,loadSeenFar,seenFar} from './ground_far.js?v=5abae64f22';
import {CELL,TILE,cellId,tileKey,streetHorizonProfile,streetHorizonPlan,decodeStreetFar,horizonHeight,horizonMeshHeight,stitchHorizonCell,chooseHorizonBuildings} from './street_horizon_core.js?v=5abae64f22';

// Separate visual-only street horizon. The flight far landscape, streamed
// detail, collision and region limits do not change. Fetch existing lightweight
// far bundles only near the player's cell, and retain a bounded number.
const palette=[0x77726a,0x696f73,0x8c8170,0x544c42,0x745348,0x555f65].map(c=>new THREE.Color(c));
export function createStreetHorizon({scene,world,low,workstation=false,grass,nearTerrain=()=>null,covered}){
  const root=new THREE.Group();root.name='street-horizon';root.visible=false;scene.add(root);
  const profile=streetHorizonProfile(low,workstation),valid=new Set((world?.chunks||[]).map(c=>typeof c==='string'?c:c.id).filter(id=>id?.startsWith('256:')));
  const tiles=new Map(),listed=new Set(),boxGeo=new THREE.BoxGeometry(1,1,1).translate(0,.5,0);
  const treeGeo=new THREE.IcosahedronGeometry(1,0),treeMat=new THREE.MeshStandardMaterial({roughness:1,color:0x526e39});treeMat.userData.clean=true;const fallTree=new THREE.Color(0x886039),snowTree=new THREE.Color(0xb2b0a7);
  const smallMat=new THREE.MeshStandardMaterial({roughness:.95,metalness:0});
  const tallMat=new THREE.MeshStandardMaterial({roughness:.95,metalness:0,vertexColors:true});
  for(const m of [smallMat,tallMat])m.userData.clean=true;
  let enabled=true,asked=false,index=null,failed=false,loading=0,revision=0,signature='',lastWanted=0,counters={cells:0,small:0,tall:0,triangles:0,draws:0,textureBytes:0};
  const get=f=>fetch('/api/far?file='+f).then(r=>{if(!r.ok)throw Error('far '+f);return r;});
  async function begin(){
    asked=true;loadSeenFar();
    try{
      index=await (await get('index.json')).json();
      if(index.schema!=='roc-far/1'||index.tile!==TILE)throw Error('version');
      for(const [i,j] of index.tiles)listed.add(tileKey(i,j));
      revision++;
    }catch{failed=true;index=null;}
  }
  const makeGroundMaterial=texture=>{
    const m=new THREE.MeshStandardMaterial({roughness:.96,metalness:0});m.userData.clean=true;
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{rocStreetCover:{value:texture},rocStreetGrass:{value:grass},rocStreetNight:NIGHT,rocStreetSnow:SNOW,rocStreetFall:SEASON.fall,...seenFar});
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 rocStreetUV,rocStreetAt;').replace('#include <begin_vertex>','#include <begin_vertex>\nrocStreetUV=uv;rocStreetAt=(modelMatrix*vec4(position,1.)).xz*vec2(1.,-1.);');
      s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      varying vec2 rocStreetUV,rocStreetAt;uniform sampler2D rocStreetCover;uniform vec3 rocStreetGrass;uniform float rocStreetNight,rocStreetSnow,rocStreetFall;float rocStreetPave=0.,rocStreetWet=0.;${SEEN}`)
        .replace('#include <color_fragment>',`#include <color_fragment>
        vec4 cover=texture2D(rocStreetCover,rocStreetUV);
        rocStreetPave=smoothstep(.05,.80,cover.r);rocStreetWet=smoothstep(.18,.75,cover.b);
        vec3 grass=mix(rocStreetGrass,vec3(.09,.09,.045),rocStreetFall*.22);
        vec3 wood=mix(vec3(.042,.072,.028),vec3(.145,.088,.035),rocStreetFall);
        vec3 field=mix(vec3(.09,.135,.05),vec3(.16,.115,.045),smoothstep(.53,.97,cover.a));grass=mix(grass,field,smoothstep(.12,.56,cover.a));
        grass=seenGround(grass,seenAt(rocStreetAt),rocStreetSnow);
        vec3 c=mix(grass,wood,smoothstep(.12,.74,cover.g));
        c=mix(c,vec3(.13,.127,.123),rocStreetPave);
        c=mix(c,vec3(.82,.85,.88),rocStreetSnow*(.75-.58*rocStreetPave));
        diffuseColor.rgb=mix(c,vec3(.034,.05,.055),rocStreetWet);
        `).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        totalEmissiveRadiance+=vec3(1.,.68,.38)*rocStreetNight*rocStreetPave*(1.-rocStreetWet)*.012;`);
    };
    m.customProgramCacheKey=()=> 'roc-street-horizon-ground-v2';return m;
  };
  async function load(key){
    const [i,j]=key.split('_').map(Number),t={key,loading:true,last:lastWanted,group:new THREE.Group()};tiles.set(key,t);loading++;
    try{
      const data=decodeStreetFar(await (await get(key+'.bin')).arrayBuffer(),i,j,profile.cover);
      if(tiles.get(key)!==t)return;
      t.data=data;
      const texture=new THREE.DataTexture(data.cover,data.coverSize,data.coverSize);texture.colorSpace=THREE.NoColorSpace;
      texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearFilter;texture.generateMipmaps=false;texture.needsUpdate=true;
      t.texture=texture;t.groundMat=makeGroundMaterial(texture);root.add(t.group);
      t.group.name='street-horizon-tile-'+key;
    }catch{t.bad=true;}finally{t.loading=false;loading--;revision++;}
  }
  function clearMeshes(t){
    for(const o of [...t.group.children]){t.group.remove(o);if(o.isInstancedMesh)o.dispose();if(o.geometry&&o.geometry!==boxGeo&&o.geometry!==treeGeo)o.geometry.dispose();}
  }
  function drop(t){
    tiles.delete(t.key);clearMeshes(t);root.remove(t.group);t.texture?.dispose();t.groundMat?.dispose();
  }
  const tr=(p,n,uv,c,a,b,d,normal,ua,ub,ud,color)=>{for(const [q,u] of [[a,ua],[b,ub],[d,ud]]){p.push(...q);if(n)n.push(...normal);if(uv)uv.push(...u);if(c)c.push(color.r,color.g,color.b);}};
  function groundMesh(t,cells,near){
    t.seams=new Map();if(!cells.length)return null;
    const d=t.data,ps=[],uv=[],idx=[],step=profile.groundStep;
    for(const c of cells){
      const mesh=stitchHorizonCell(d,c,step,near),offset=ps.length/3;
      for(const [x,y,h] of mesh.verts){ps.push(x,h,-y);uv.push((x-d.x0)/TILE,(y-d.y0)/TILE);}
      for(const i of mesh.indices)idx.push(offset+i);
      if(mesh.adjusted)t.seams.set(c.id,mesh);
    }
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();geo.computeBoundingSphere();
    const mesh=new THREE.Mesh(geo,t.groundMat);mesh.name='street-horizon-ground';return mesh;
  }
  const seamHeight=(t,o)=>t.seams?.get(o.cell)?.heightAt(o.x,o.y);
  function smallMesh(t,objects){
    if(!objects.length)return null;
    const mesh=new THREE.InstancedMesh(boxGeo,smallMat,objects.length),matrix=new THREE.Matrix4(),q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0),pos=new THREE.Vector3(),scale=new THREE.Vector3();
    objects.forEach((o,i)=>{
      pos.set(o.x,(seamHeight(t,o)??horizonHeight(t.data,o.x,o.y))-1,-o.y);q.setFromAxisAngle(up,o.angle);
      scale.set(o.w,o.h+1,o.d);matrix.compose(pos,q,scale);mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,palette[o.seed%palette.length]);
    });
    mesh.computeBoundingSphere();mesh.name='street-horizon-buildings';return mesh;
  }
  function treeMesh(t,objects){
    if(!objects.length)return null;
    const m=new THREE.InstancedMesh(treeGeo,treeMat,objects.length),matrix=new THREE.Matrix4(),p=new THREE.Vector3(),q=new THREE.Quaternion(),scale=new THREE.Vector3();
    objects.forEach((o,i)=>{p.set(o.x,(seamHeight(t,o)??horizonMeshHeight(t.data,o.x,o.y,profile.groundStep))+o.h*.57,-o.y);scale.set(o.r,o.h*.43,o.r);matrix.compose(p,q,scale);m.setMatrixAt(i,matrix);});m.name='street-horizon-trees';m.computeBoundingSphere();return m;
  }
  function tallMesh(t,objects){
    if(!objects.length)return null;
    const p=[],n=[],colors=[],zero=[0,0];
    for(const o of objects){
      let ring=o.ring;let area=0;for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];area+=a[0]*b[1]-b[0]*a[1];}if(area<0)ring=[...ring].reverse();
      const base=seamHeight(t,o)??horizonHeight(t.data,o.x,o.y),z=base+o.h,color=palette[o.seed%palette.length],roof=color.clone().multiplyScalar(.65);
      const at=(v,y)=>[v[0],y,-v[1]];
      for(let i=0;i<ring.length;i++){
        const a=ring[i],b=ring[(i+1)%ring.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.02)continue;
        const normal=[(b[1]-a[1])/len,0,(b[0]-a[0])/len],A=at(a,base-1),B=at(b,base-1),C=at(b,z),D=at(a,z);
        tr(p,n,null,colors,A,B,C,normal,zero,zero,zero,color);tr(p,n,null,colors,A,C,D,normal,zero,zero,zero,color);
      }
      try{for(const f of THREE.ShapeUtils.triangulateShape(ring.map(v=>new THREE.Vector2(...v)),[])){
        let [a,b,c]=f.map(i=>ring[i]);if((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])<0)[b,c]=[c,b];
        tr(p,n,null,colors,at(a,z),at(b,z),at(c,z),[0,1,0],zero,zero,zero,roof);
      }}catch{}
    }
    if(!p.length)return null;
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.computeBoundingSphere();
    const mesh=new THREE.Mesh(geo,tallMat);mesh.name='street-horizon-tall-buildings';return mesh;
  }
  function updateTile(t,cells,objects,near){
    if(!t.data)return;
    const small=objects?.small||[],tall=objects?.tall||[],trees=objects?.trees||[],sig=cells.map(c=>c.id+':'+Array.from({length:9},(_,k)=>{const g=near(c.i+k%3-1,c.j+Math.floor(k/3)-1);return g?g.grid*g.meshStep:0;}).join(',')).join(',')+'|'+small.map(o=>o.x+':'+o.y).join(',')+'|'+tall.map(o=>o.x+':'+o.y).join(',')+'|'+trees.map(o=>o.x+':'+o.y).join(',');
    if(sig===t.signature)return;t.signature=sig;clearMeshes(t);
    for(const m of [groundMesh(t,cells,near),smallMesh(t,small),tallMesh(t,tall),treeMesh(t,trees)])if(m){m.castShadow=false;m.receiveShadow=false;t.group.add(m);}
    t.group.visible=t.group.children.length>0;
  }
  function tick(x,y,chunks,show=true){
    root.visible=enabled&&show&&!failed;
    if(!root.visible||!valid.size)return;
    treeMat.color.set(0x526e39).lerp(fallTree,SEASON.fall.value).lerp(snowTree,SNOW.value*.6);
    if(!asked)begin();if(!index)return;
    const loaded=new Set([...chunks].filter(([,c])=>!!c.group).map(([id])=>id));
    const key=cellId(Math.floor(x/CELL),Math.floor(y/CELL))+'|'+[...loaded].sort().join(',')+'|'+revision;
    if(key===signature)return;signature=key;lastWanted++;
    const plan=streetHorizonPlan(x,y,valid,loaded,profile),wanted=plan.tiles.filter(k=>listed.has(k)),wantSet=new Set(wanted);
    for(const k of wanted){const t=tiles.get(k);if(t)t.last=lastWanted;else if(loading<2)load(k);}
    // Keep a bounded cache; remove inactive GPU meshes instantly, retain only
    // a few decoded neighboring tiles for a quick turn/backtrack.
    for(const t of [...tiles.values()].sort((a,b)=>a.last-b.last)){
      if(wantSet.has(t.key))continue;
      if(tiles.size>profile.cacheTiles)drop(t);
      else if(t.data){clearMeshes(t);t.signature='';t.group.visible=false;}
    }
    const near=(i,j)=>loaded.has(cellId(i,j))?nearTerrain(cellId(i,j)):null;
    const selected=chooseHorizonBuildings(new Map([...tiles].filter(([k])=>wantSet.has(k))),plan,profile,covered),groundByTile=new Map();
    for(const c of plan.cells){if(!groundByTile.has(c.tile))groundByTile.set(c.tile,[]);groundByTile.get(c.tile).push(c);}
    for(const t of tiles.values())if(t.data)updateTile(t,groundByTile.get(t.key)||[],selected.groups.get(t.key),near);
    let triangles=0,draws=0,bytes=0,tall=0,small=0,cells=0,trees=0;
    for(const t of tiles.values()){
      if(!t.data)continue;bytes+=t.data.cover.byteLength+t.data.heights.byteLength;
      cells+=groundByTile.get(t.key)?.length||0;
      for(const o of t.group.children){
        draws++;const tris=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;
        triangles+=tris*(o.isInstancedMesh?o.count:1);
        if(o.isInstancedMesh&&o.name==='street-horizon-buildings')small+=o.count;else if(o.isInstancedMesh&&o.name==='street-horizon-trees')trees+=o.count;else if(o.name==='street-horizon-tall-buildings')tall+=tris;
      }
    }
    counters={cells,small,trees,tallTriangles:tall,triangles,draws,textureBytes:bytes,wantedTiles:wanted.length,pendingTiles:wanted.filter(k=>!tiles.get(k)?.data&&!tiles.get(k)?.bad).length,loadedTiles:[...tiles.values()].filter(t=>t.data).length,activeCells:plan.cells.filter(c=>tiles.get(c.tile)?.data).map(c=>c.id)};
  }
  // Start the tiny catalog request without blocking normal startup; tile
  // payloads are only requested after the player is actually in the world.
  if(valid.size)begin();
  return {root,profile,tick,get ready(){return !!index&&counters.cells>0},get failed(){return failed},stats:()=>({...counters,loading,enabled,visible:root.visible}),setEnabled(v){enabled=!!v;root.visible=enabled;signature='';},refresh(){signature='';}};
}
