import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SOLID_BLOCKS, type SolidBlock } from '../../../../packages/shared/src/arena.js';
import { paint, seeded, stencil, surface } from './surfaces.js';

// Defer materials and map textures until the WebGL renderer is selected.
export function createArenaScene(): THREE.Scene {
const sand = surface('stucco'), masonry = surface('stone'), timber = surface('wood');
const finish = (color: number, map?: THREE.Texture) => new THREE.MeshStandardMaterial({ color, map: map ?? null, roughness: 0.93 });
const wall = finish(0xffffff, sand), stone = finish(0xffffff, masonry), cream = finish(0xffefd6);
const sienna = finish(0xd77e56, sand), lime = finish(0xfffdf5), dark = finish(0x302f2a);
const sea = finish(0x316b6b), teal = finish(0x54918b), rust = finish(0xbb5035);
const wood = finish(0xffffff, timber), beams = finish(0x906749), iron = finish(0x444848);
const markA = stencil('A', '#a73116'), markB = stencil('B', '#115c61'), label = stencil('09', '#fff1c4');
const pi = Math.PI;

// Bake transforms and world-scaled UVs once. Even small details share a draw
// call with the rest of their material, independent of the number of buildings.
class Scenery {
  private pieces = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private frame = new THREE.Matrix4();
  face(x: number, z: number, yaw: number): void {
    this.frame.makeRotationY(yaw).setPosition(x, 0, z);
  }
  add(material: THREE.Material, geo: THREE.BufferGeometry, x: number, y: number, z: number,
      roll = 0, tilt = 0): void {
    geo.rotateX(tilt).rotateZ(roll).translate(x, y, z).applyMatrix4(this.frame);
    if (!this.pieces.has(material)) this.pieces.set(material, []);
    this.pieces.get(material)!.push(geo);
  }
  box(m: THREE.MeshStandardMaterial, x: number, y: number, z: number, w: number, h: number, d: number,
      roll = 0, tilt = 0): void {
    const g = new THREE.BoxGeometry(w, h, d);
    if (m.map) {
      const uv = g.attributes.uv;
      const scale = m === wood ? 2.6 : 4;
      for (let i = 0; i < uv.count; i++) {
        const side = i < 8, cap = i >= 8 && i < 16;
        uv.setXY(i, uv.getX(i) * (side ? d : w) / scale, uv.getY(i) * (cap ? d : h) / scale);
      }
    }
    this.add(m, g, x, y, z, roll, tilt);
  }
  build(scene: THREE.Scene): void {
    for (const [mat, list] of this.pieces) {
      const mesh = new THREE.Mesh(mergeGeometries(list, false), mat);
      mesh.castShadow = !mat.transparent;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate=false;
      scene.add(mesh);
      for (const geo of list) geo.dispose();
    }
  }
}

function cover(s: Scenery, block: SolidBlock): void {
  const {x, z, width: w, depth: d, height: h} = block;
  const cargo = h < 3, center = x === 0 && z === 0;
  s.face(x, z, 0);
  s.box(cargo ? wood : center ? sea : h > 4 ? wall : stone, 0, h/2, 0, w, h, d);
  s.box(cargo ? beams : center ? iron : cream, 0, h-0.09, 0, w+0.12, 0.18, d+0.12);
  s.box(cargo ? iron : stone, 0, 0.24, 0, w+0.04, 0.48, d+0.04);
  for (let i = 0; i < 4; i++) {
    s.face(x, z, i * pi/2);
    const span = i % 2 ? d : w, front = (i % 2 ? w : d)/2;
    const plate = (m: THREE.Material, y: number, size: number) =>
      s.add(m, new THREE.PlaneGeometry(size, size), 0, y, front+0.032);
    if (cargo) {
      for (const edge of [-1, 1]) {
        s.box(beams, edge*(span/2-0.085), h/2, front+0.02, 0.17, h, 0.055);
        s.box(iron, edge*(span/2-0.31), h/2, front+0.022, 0.085, h, 0.052);
      }
      for (let row = 0; row < 2; row++) {
        const y = 0.67 + row*1.3;
        s.box(beams, 0, y, front+0.04, Math.hypot(span-0.34, 1.05), 0.15, 0.08,
          (row ? -1 : 1)*Math.atan2(1.05, span-0.34));
        s.box(beams, 0, y-0.59, front+0.035, span, 0.14, 0.07);
        for (const side of [-1, 1]) s.box(iron, side*(span/2-0.2), y-0.59, front+0.09, 0.42, 0.17, 0.055);
      }
      s.box(cream, 0.31*span, 1.72, front+0.06, 0.4, 0.24, 0.02);
    } else if (center) {
      plate(label, 2.58, 1.98);
      for (const edge of [-1, 1]) s.box(iron, edge*1.26, 2.6, front, 0.23, 5.2, 0.08);
      for (const y of [0.56, 4.2, 4.95]) s.box(cream, 0, y, front, span, 0.1, 0.08);
      for (let j = 0; j < 6; j++) s.box(dark, 0, 0.85+j*0.092, front, 1.64, 0.042, 0.06);
    } else {
      s.box(h > 4 ? beams : cream, 0, h-0.3, front, span, 0.09, 0.06);
      if (h > 4 && i % 2) {
        plate(z < 0 ? markA : markB, 2.1, 2.1);
      } else if (h > 4) {
        s.box(stone, 0, 1.85, front, span, 2.78, 0.055);
        for (let j = -2; j <= 2; j++) s.box(beams, j*0.75, h-0.53, front, 0.16, 0.17, 0.37);
      } else if (span > 5) {
        for (const side of [-1, 1]) {
          s.box(wall, side*(span/2-0.38), h/2, front, 0.54, h, 0.13);
          s.box(cream, side*(span/2-0.38), h-0.16, front, 0.66, 0.22, 0.26);
        }
      }
    }
  }
}

function gate(s: Scenery, x: number): void {
  s.box(wood, x, 1.35, 0, 3.4, 2.7, 0.12);
  s.add(wood, new THREE.CircleGeometry(1.7, 24, 0, pi), x, 2.7, 0.055);
  for (let i = 0; i < 15; i++) {
    const angle = (i + 0.5) * pi/15;
    s.box(i % 2 ? stone : cream, x + Math.cos(angle)*1.86, 2.7+Math.sin(angle)*1.86, 0.09,
      0.36, 0.38, 0.2, angle);
  }
  for (const side of [-1,1]) {
    s.box(stone, x+side*1.85, 1.36, 0.1, 0.4, 2.72, 0.24);
    for (const y of [0.37, 1.85, 2.95]) s.box(iron, x+side*0.84, y, 0.09, 1.59, 0.12, 0.07);
    s.add(iron, new THREE.TorusGeometry(0.1, 0.024, 6, 12), x+side*0.24, 1.36, 0.12);
  }
  s.box(dark, x, 2.17, 0.071, 0.042, 4.34, 0.05);
}

function district(s: Scenery, side: number): void {
  const random = seeded(2390 + side);
  const yaw = side*pi/2;
  s.face(-Math.sin(yaw)*25, -Math.cos(yaw)*25, yaw);
  s.box(wall, 0, 2.5, -0.5, 52, 5, 1);
  s.box(stone, 0, 0.54, 0, 50, 1.08, 0.06);
  s.box(cream, 0, 4.94, -0.44, 51, 0.24, 1.18);
  s.box(beams, 0, 4.7, -0.03, 50, 0.085, 0.16);
  gate(s, side % 2 ? -4 : 2);
  for (const x of [-21, -15, -9, 6, 13, 19, 23]) {
    s.box(stone, x, 2.48, 0.03, 0.42, 4.96, 0.16);
    s.box(cream, x, 4.85, 0.1, 0.59, 0.28, 0.29);
  }
  for (const x of [-18, -12, 10, 16]) {
    const shutter = x < 0 ? sea : beams;
    s.box(iron, x, 2.17, 0.05, 2.58, 2.57, 0.1);
    for (let j = 0; j < 15; j++) s.box(shutter, x, 1.07 + j*0.15, 0.105, 2.36, 0.135, 0.046);
    s.box(x < 0 ? teal : rust, x, 3.69, 0.26, 3.14, 0.085, 0.66, 0, 0.34);
    for (let j = -3; j <= 3; j++) s.box(cream, x+j*0.46, 3.71, 0.26, 0.165, 0.088, 0.67, 0, 0.34);
  }
  for (let i = -3; i <= 3; i++) {
    const x = i*8.4, h = 6.9+random()*5.4, z = -1.2-random()*3;
    const facade = [wall, lime, sienna, stone][(i+side+4)%4];
    s.box(facade, x, h/2, z-3.8, 8.38, h, 7.6);
    s.box(cream, x, h-0.12, z-3.8, 8.54, 0.23, 7.95);
    s.box(beams, x, h-0.41, z, 8.4, 0.12, 0.25);
    for (let y = h-1.98; y > 5.1; y -= 2.85) {
      for (let j = -1; j <= 1; j++) {
        const wx = x+j*2.36;
        s.box(cream, wx, y, z, 1.44, 1.92, 0.16);
        s.box(dark, wx, y, z+0.09, 1.18, 1.66, 0.06);
        s.box(cream, wx, y-0.91, z+0.13, 1.64, 0.14, 0.4);
        const open = random() > 0.4;
        for (const dir of [-1, 1]) {
          const sx = wx+dir*(open ? 0.83 : 0.31);
          s.box(sea, sx, y, z+0.13, open ? 0.4 : 0.57, 1.61, 0.09);
          for (const dy of [-0.57, 0, 0.57]) s.box(teal, sx, y+dy, z+0.18, open ? 0.4 : 0.58, 0.055, 0.05);
        }
      }
      if ((i+side)%2 === 0) {
        s.box(cream, x, y-1.05, z+0.55, 6.88, 0.18, 1.12);
        s.box(iron, x, y-0.13, z+1.07, 6.8, 0.07, 0.07);
        for (let j = -10; j <= 10; j++) s.box(iron, x+j*0.334, y-0.57, z+1.07, 0.038, 0.88, 0.038);
      }
    }
    if (i === 1 || i === -2) {
      s.add(stone, new THREE.CylinderGeometry(2.28, 2.28, 1.55, 24), x, h+0.76, z-3);
      s.add(sea, new THREE.SphereGeometry(2.32, 24, 12, 0, 2*pi, 0, pi/2), x, h+1.53, z-3);
      s.box(iron, x, h+4.23, z-3, 0.075, 1.1, 0.075);
    } else {
      s.box(iron, x-1, h+1.44, z-1.4, 0.06, 3, 0.06);
      for (const y of [2.05, 2.55, 2.86]) s.box(iron, x-1, h+y, z-1.4, 1.1, 0.039, 0.04);
    }
  }
  // Overhead utility wires and cloth pennants remain above every playable route.
  for (const depth of [3, 12]) {
    for (const end of [-1, 1]) {
      s.box(beams, end*25.04, 7.22, depth, 0.14, 4.6, 0.14);
      s.box(iron, end*25.04, 9.05, depth, 0.24, 0.11, 0.6);
    }
    const cable = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-25, 9, depth),
      new THREE.Vector3(0, 3.6, depth+2), new THREE.Vector3(25, 9.5, depth));
    s.add(dark, new THREE.TubeGeometry(cable, 36, 0.022, 5, false), 0, 0, 0);
    if (depth === 12) for (let i = 0; i < 27; i++) {
      const p = cable.getPoint(0.12+i*0.029);
      s.add([rust, sea, cream][i%3], new THREE.ConeGeometry(0.39, 0.68, 3), p.x, p.y-0.31, p.z, pi, 0.17);
    }
  }
}
function createRelayZone(scene: THREE.Scene): THREE.MeshStandardMaterial {
  const ringMaterial = new THREE.MeshStandardMaterial({
    color: 0x63c9c7,
    emissive: 0x1c5655,
    emissiveIntensity: 0.55,
    roughness: 0.45,
    metalness: 0.48,
    transparent: true,
    opacity: 0.88,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(6.18, 0.055, 8, 96), ringMaterial);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.055;
  ring.name = 'relay-zone-ring';
  scene.add(ring);

  const inner = new THREE.Mesh(
    new THREE.RingGeometry(5.72, 5.9, 64),
    new THREE.MeshBasicMaterial({ color: 0xb89a6d, transparent: true, opacity: 0.26, side: THREE.DoubleSide }),
  );
  inner.rotation.x = -Math.PI / 2;
  inner.position.y = 0.025;
  scene.add(inner);

  const beacon = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.25, 0),
    new THREE.MeshStandardMaterial({ color: 0x8be4df, emissive: 0x4bbcb6, emissiveIntensity: 1.65, metalness: 0.3, roughness: 0.22 }),
  );
  beacon.position.set(0, 5.92, 0);
  beacon.name = 'relay-beacon-core';
  scene.add(beacon);

  scene.userData.relayBeacon = beacon;
  scene.userData.relayRing = ring;
  return ringMaterial;
}

function createAmbientDust(scene: THREE.Scene): THREE.Points {
  const count = 115;
  const positions = new Float32Array(count * 3);
  let seed = 0x51f15e;
  const random = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  for (let index = 0; index < count; index += 1) {
    positions[index * 3] = (random() - 0.5) * 48;
    positions[index * 3 + 1] = 0.5 + random() * 5.5;
    positions[index * 3 + 2] = (random() - 0.5) * 48;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xe0d5bb, size: 0.055, transparent: true, opacity: 0.24, depthWrite: false }));
  points.name = 'facility-dust';
  scene.add(points);
  return points;
}

function ground(scene: THREE.Scene): void {
  const paving = surface('flags');
  paving.repeat.set(9, 9);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(52, 52), finish(0xffffff, paving));
  floor.rotation.x = -pi/2;
  floor.position.y = -0.01;
  floor.receiveShadow = true;
  scene.add(floor);

  // A single texture anchors every prop, including on devices without shadow maps.
  const shade = paint(1024, c => {
    const scale = 1024/52;
    c.translate(512, 512);
    c.scale(scale, scale);
    c.fillStyle = '#25170d';
    for (const b of SOLID_BLOCKS) {
      for (const r of [0.82, 0.45, 0.22, 0.12]) {
        c.shadowColor = 'rgba(36,23,16,.4)';
        c.shadowBlur = r*scale;
        c.fillRect(b.x-b.width/2, b.z-b.depth/2, b.width, b.depth);
      }
    }
    c.lineWidth = 1.95;
    c.strokeStyle = '#302115';
    c.shadowBlur = 22;
    c.strokeRect(-26,-26,52,52);
  });
  const ao = new THREE.Mesh(floor.geometry, new THREE.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false, opacity: 0.8 }));
  ao.rotation.x = -pi/2;
  scene.add(ao);

  const projected = paint(1024, c => {
    const scale = 1024/52;
    c.translate(512, 512);
    c.scale(scale, scale);
    c.fillStyle = '#252739';
    for (const b of SOLID_BLOCKS) {
      const x = b.x-b.width/2, z = b.z-b.depth/2, w = b.width, d = b.depth;
      const dx = b.height*0.8, dz = -b.height*0.56;
      c.beginPath();
      c.moveTo(x,z+d); c.lineTo(x,z); c.lineTo(x+dx,z+dz);
      c.lineTo(x+w+dx,z+dz); c.lineTo(x+w+dx,z+d+dz); c.lineTo(x+w,z+d);
      c.fill();
    }
    c.fillRect(-26,-26,5,52); c.fillRect(-26,22.2,52,4);
  });
  const shadeMesh = new THREE.Mesh(floor.geometry, new THREE.MeshBasicMaterial({ map: projected, transparent: true, depthWrite: false, opacity: 0.34 }));
  shadeMesh.rotation.x = -pi/2;
  shadeMesh.position.y = 0.002;
  scene.add(shadeMesh);
  scene.userData.simpleShadows = shadeMesh;
}

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xb6d4e5);
  scene.fog = new THREE.FogExp2(0xedd7bc, 0.009);
  const sky = paint(256, c => {
    const gradient = c.createLinearGradient(0, 0, 0, 140);
    gradient.addColorStop(0, '#315f9d');
    gradient.addColorStop(0.62, '#69a7d6');
    gradient.addColorStop(0.85, '#b4d4e4');
    gradient.addColorStop(1, '#fff0cf');
    c.fillStyle = gradient;
    c.fillRect(0, 0, 256, 256);
  });
  sky.wrapT = THREE.ClampToEdgeWrapping;
  const dome=new THREE.Mesh(new THREE.SphereGeometry(115, 32, 24),
    new THREE.MeshBasicMaterial({ map: sky, side: THREE.BackSide, fog: false, toneMapped: false, depthWrite: false }));
  dome.renderOrder=10; // Draw sky only through the remaining uncovered pixels.
  scene.add(dome);

  scene.add(new THREE.HemisphereLight(0xe2eeff, 0xb69177, 1.55));
  const sun = new THREE.DirectionalLight(0xffecd0, 2.48);
  sun.position.set(-40, 50, 28);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 1, far: 115 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00014;
  sun.shadow.normalBias = 0.031;
  sun.shadow.radius = 1.35;
  scene.add(sun);

  ground(scene);
  const scenery = new Scenery();
  for (let side = 0; side < 4; side++) district(scenery, side);
  for (const solid of SOLID_BLOCKS) cover(scenery, solid);
  scenery.build(scene);
  const relayRingMaterial = createRelayZone(scene);
  const dust = createAmbientDust(scene);
  const relayBeacon = scene.userData.relayBeacon as THREE.Mesh;
  scene.userData.update = (deltaSeconds: number, elapsedSeconds: number, relayProgress = 0): void => {
    const progress = Math.max(-1, Math.min(1, relayProgress));
    relayBeacon.rotation.y += deltaSeconds * 1.35;
    relayBeacon.position.y = 5.92 + Math.sin(elapsedSeconds * 1.7) * 0.11;
    dust.rotation.y += deltaSeconds * 0.008;
    if (progress > 0.035) {
      relayRingMaterial.color.setHex(0xe0a15e);
      relayRingMaterial.emissive.setHex(0x78451c);
      relayRingMaterial.emissiveIntensity = 0.45 + progress * 0.75;
    } else if (progress < -0.035) {
      relayRingMaterial.color.setHex(0x63c9d7);
      relayRingMaterial.emissive.setHex(0x174e70);
      relayRingMaterial.emissiveIntensity = 0.45 + Math.abs(progress) * 0.75;
    } else {
      relayRingMaterial.color.setHex(0x9cb9ac);
      relayRingMaterial.emissive.setHex(0x2b5250);
      relayRingMaterial.emissiveIntensity = 0.35;
    }
  };

  return scene;
}

// The sun and all architectural casters are fixed. Its 2048² depth map persists
// between frames. Restore both the old and the new footprint of moving rigs so
// departures, teleports and respawns cannot leave a shadow behind.
export function trackShadows(scene:THREE.Scene,renderer:THREE.WebGLRenderer) {
  const sun=scene.children.find((obj):obj is THREE.DirectionalLight=>obj instanceof THREE.DirectionalLight)!;
  const shadow=sun.shadow;
  const last=new THREE.Box2(), current=new THREE.Box2(), redraw=new THREE.Box2();
  const point=new THREE.Vector3(), uv=new THREE.Vector2();
  shadow.autoUpdate=false;
  let invalidate=true;
  renderer.domElement.addEventListener('webglcontextrestored',()=>{invalidate=true});
  return ()=>{
    if(!renderer.shadowMap.enabled){invalidate=true;return}
    const map=shadow.map;
    if(invalidate||!map){
      sun.updateMatrixWorld();
      shadow.updateMatrices(sun);
    }
    current.makeEmpty();
    for(const root of scene.children){
      if(!root.visible || !root.userData.operator)continue;
      point.copy(root.position);
      point.y+=1.1;
      point.applyMatrix4(shadow.matrix);
      current.expandByPoint(uv.set(point.x,point.y));
    }
    // Every pose fits inside this sphere, including the extended weapon.
    const span=Math.min(shadow.camera.right-shadow.camera.left,shadow.camera.top-shadow.camera.bottom);
    if(!current.isEmpty())current.expandByScalar(2.1/span);
    redraw.copy(current).union(last);
    last.copy(current);
    shadow.needsUpdate=invalidate || !map || !redraw.isEmpty();
    if(map){
      map.scissorTest=!invalidate && !redraw.isEmpty();
      if(map.scissorTest){
        const x=Math.max(0,Math.floor(redraw.min.x*map.width)-2);
        const y=Math.max(0,Math.floor(redraw.min.y*map.height)-2);
        const right=Math.min(map.width,Math.ceil(redraw.max.x*map.width)+2);
        const top=Math.min(map.height,Math.ceil(redraw.max.y*map.height)+2);
        if(right>x && top>y)map.scissor.set(x,y,right-x,top-y);
        else shadow.needsUpdate=false;
      }
    }
    invalidate=false;
  };
}
