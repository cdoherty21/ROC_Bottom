import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {WEAPON_MODELS} from './weapon_config.js?v=5abae64f22';

const directory = new URL('./models/weapons/', import.meta.url);
function asset(name) {
  const url = new URL(name, directory);
  url.search = new URL(import.meta.url).search;
  return url.href;
}

async function readIndex() {
  const response = await fetch(asset('index.json'));
  if (response.status === 404) return null; // Raw static checkout without the build index.
  if (!response.ok) throw Error('Weapon index HTTP ' + response.status);
  return new Set(await response.json());
}

async function decode(file) {
  const response = await fetch(asset(file));
  if (response.status === 404) return null;
  if (!response.ok) throw Error(file + ' HTTP ' + response.status);
  const bytes = await response.arrayBuffer();
  let root;
  if (file.endsWith('.glb')) {
    const {GLTFLoader} = await import('./vendor/three_addons.js?v=5abae64f22');
    root = (await new GLTFLoader().parseAsync(bytes, directory.href)).scene;
  } else {
    const {FBXLoader} = await import('./vendor/FBXLoader.js?v=5abae64f22');
    root = new FBXLoader().parse(bytes, directory.href);
    // FBX UnitScaleFactor is centimetres per file unit. Keep authored transforms intact.
    root.scale.multiplyScalar((root.userData.unitScaleFactor || 1) / 100);
  }
  if (!root?.getObjectByProperty('isMesh', true)) throw Error('No mesh in ' + file);
  return root;
}

export class WeaponAssets {
  constructor(index = readIndex, load = decode) {
    this.index = index;
    this.load = load;
    this.requests = new Map();
  }
  get(stem) {
    if (!this.requests.has(stem)) this.requests.set(stem, this.resolve(stem));
    return this.requests.get(stem);
  }
  async resolve(stem) {
    this.files ??= this.index().catch(error => {
      console.warn('Probing weapons individually', error);
      return null;
    });
    const files = await this.files;
    for (const ext of ['glb','fbx']) {
      const file = stem+'.'+ext;
      if (files && !files.has(file)) continue;
      try {
        const model = await this.load(file);
        if (model) return model;
      } catch (error) {
        console.warn('Cannot load '+file, error);
      }
    }
    return null;
  }
}

function marker(parent, name, xyz) {
  const node = new THREE.Object3D();
  node.name = name;
  node.position.fromArray(xyz);
  parent.add(node);
  return node;
}

export function weaponMount(w, flash, config = WEAPON_MODELS[w.id]) {
  const group = new THREE.Group(), grip = new THREE.Group();
  const slide = new THREE.Group(), mag = new THREE.Group(), trigger = new THREE.Group();
  group.name = 'weapon-'+w.id;
  group.add(grip,slide,mag,trigger);
  grip.position.fromArray(config.positionOffset);
  const muzzlePoint = marker(grip,'MuzzlePoint',config.muzzlePoint);
  const aimPoint = marker(grip,'AimPoint',config.aimPoint);
  flash.position.set(0,0,0);
  muzzlePoint.add(flash);
  const aim = grip.position.clone().add(aimPoint.position);
  return {
    group, grip, aim, aimPoint, muzzlePoint, flash, slide, mag, magRest:new THREE.Vector3(), trigger, config,
    muzzle:-config.muzzlePoint[2], stock:w.stock/1000 || 0, well:(w.well || 0)/1000,
    pump:w.finish==='pump', fixedTube:true, ready:false,
  };
}

export function installWeapon(mount, model) {
  const {group,grip,config} = mount;
  if (!model) {
    const length = -config.muzzlePoint[2];
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(.035,.043,length),
      new THREE.MeshStandardMaterial({color:0x485560,roughness:.8}));
    proxy.name = 'MissingWeapon';
    proxy.position.set(0,config.muzzlePoint[1],-length/2);
    grip.add(proxy);
  } else {
    const correction = new THREE.Group();
    correction.rotation.set(...config.rotationOffset.map(THREE.MathUtils.degToRad));
    correction.scale.setScalar(config.scale);
    grip.add(correction);
    correction.add(model);
    // Only independently authored rigid parts can follow the reload animation.
    group.updateWorldMatrix(true,true);
    for (const [name,carrier] of [['Magazine',mount.mag],['Slide',mount.slide]]) {
      const part = model.getObjectByName(name);
      if (part && part !== model && !part.isSkinnedMesh && !part.isBone) carrier.attach(part);
    }
    mount.fixedTube = !mount.mag.children.length;
    if (!mount.fixedTube) {
      // Authoring origins are at the grip. Carry and spin the magazine about its own centre.
      const part = mount.mag.children[0];
      const bounds = new THREE.Box3().setFromObject(part);
      if (!bounds.isEmpty()) {
        mount.mag.worldToLocal(bounds.getCenter(mount.magRest));
        part.position.sub(mount.magRest);
        mount.mag.position.copy(mount.magRest);
      }
    }
  }
  mount.ready = true;
}
