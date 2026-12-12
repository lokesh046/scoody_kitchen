import * as THREE from 'three';
import { ALL_INGREDIENTS } from '../constants/allIngredients';

const ease = (p: number, start: number, end: number) => THREE.MathUtils.smoothstep(p, start, end);

// The front and back share their boundary. A morph target separates the lips
// along the torn edge while the heat-sealed sides remain pinched together.
function pouchPanel(front: boolean, strip: boolean) {
  const geometry = new THREE.PlaneGeometry(2, 2, 80, strip ? 24 : 72);
  const positions = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  const opened = [];
  const side = front ? 1 : -1;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const seam = 0.89 + 0.004*Math.sin(x*63) + 0.002*Math.sin(x*103);
    const v = uv.getY(i);
    const y = strip ? THREE.MathUtils.lerp(seam, 1, v) : THREE.MathUtils.lerp(-1, seam, v);
    const across = Math.max(0, 1-x*x);
    const swell = Math.pow(across, 0.65)*Math.pow(Math.max(0, 1-y*y), 0.56);
    const crease = 0.038*Math.sin(16*x+7*y)*Math.pow(Math.abs(x), 1.8) + 0.012*Math.cos(28*y+7*x);
    const seal = 1 - ease(Math.abs(x), .89, .98);
    const shoulder = 1 - ease(y, .69, .89);
    const ribs = strip ? .005 * Math.sin(v * Math.PI * 12) : 0;
    const z = side * (swell * (.50 * shoulder + .05) * seal + crease * across + ribs * across);
    const notch = .032 * Math.max(0, 1 - Math.abs(y - seam) / .025);
    const roundedCorner = .03 * ease(Math.abs(y), .95, 1);
    const px = x * (.90 - .025*Math.cos(y*3) - notch - roundedCorner);
    positions.setXYZ(i, px, y*1.48, z);
    uv.setY(i, (y+1)/2);
    opened.push(px, y*1.48, z + (strip ? 0 : side*0.39*across*Math.pow(v,5)));
  }
  geometry.morphAttributes.position = [new THREE.Float32BufferAttribute(opened,3)];
  geometry.computeVertexNormals();
  return geometry;
}

export async function createPackScene(host: HTMLElement, labels: HTMLElement[], signal: AbortSignal) {
  const loader = new THREE.TextureLoader();
  const paths = ['/images/pack-reveal/pouch-print.webp', ...ALL_INGREDIENTS.map(i => i.image)];
  const loaded = await Promise.allSettled(paths.map(path => loader.loadAsync(path)));
  const textures = loaded.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
  if (signal.aborted || textures.length !== paths.length) {
    textures.forEach(texture => texture.dispose());
    throw new Error('Pack scene unavailable');
  }
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({alpha:true, antialias:true}); }
  catch (error) { textures.forEach(t => t.dispose()); throw error; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, matchMedia('(max-width: 700px)').matches ? 1.25 : 2));
  host.appendChild(renderer.domElement);
  textures.forEach(t => { t.colorSpace = THREE.SRGBColorSpace; });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(33,1,0.1,60);
  scene.add(new THREE.HemisphereLight(0xfff4da,0xa6ae92,1.8));
  const key = new THREE.DirectionalLight(0xffe7c8,2.1);
  key.position.set(-4,5,5);
  scene.add(key);
  const edge = new THREE.DirectionalLight(0xfff7ed,2.4);
  edge.position.set(4,2,-2);
  scene.add(edge);
  const pack = new THREE.Group(), tear = new THREE.Group();
  scene.add(pack); pack.add(tear);
  const paper = new THREE.MeshStandardMaterial({map:textures[0],roughness:.88,side:THREE.DoubleSide});
  const gold = new THREE.MeshStandardMaterial({color:0xd8a449, metalness:.48, roughness:.39, side:THREE.DoubleSide});
  const foil = new THREE.MeshStandardMaterial({color:0x141414,metalness:0,roughness:.94,side:THREE.DoubleSide});
  const panels: THREE.Mesh[] = [];
  const ribbons: {geometry: THREE.PlaneGeometry; rest: Float32Array}[] = [];
  for (const strip of [false,true]) {
    for (const front of [true,false]) {
      const geometry = pouchPanel(front,strip);
      const material = strip ? gold : (front ? paper : foil);
      const mesh = new THREE.Mesh(geometry, material);
      if (strip) ribbons.push({geometry, rest: new Float32Array(geometry.attributes.position.array)});
      (strip ? tear : pack).add(mesh);
      if (!strip) panels.push(mesh);
    }
  }
  const foods = textures.slice(1).map((texture,i) => {
    const aspect = texture.image.width/texture.image.height;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(1,aspect),Math.min(1,1/aspect)),
      new THREE.MeshBasicMaterial({map:texture,transparent:true,alphaTest:.035,side:THREE.DoubleSide}));
    scene.add(mesh);
    const angle = i*2.39996;
    return {mesh,angle};
  });
  const projected = new THREE.Vector3();
  let width = 0, height = 0;
  let previousPeel = 0;
  function draw(p: number) {
    if (width !== host.clientWidth || height !== host.clientHeight) {
      width = host.clientWidth; height = host.clientHeight;
      if (!width || !height) return;
      renderer.setSize(width,height);
      camera.aspect=width/height;
      camera.updateProjectionMatrix();
    }
    const open = ease(p,.29,.46), settle = ease(p,.60,.94);
    camera.position.set(.7*(1-settle)*Math.cos(p*4),.24*(1-settle),6.9-.58*Math.sin(Math.PI*p));
    camera.lookAt(0,0,0);
    camera.updateMatrixWorld();
    const viewH = 2*camera.position.z*Math.tan(THREE.MathUtils.degToRad(16.5));
    const viewW = viewH*camera.aspect;
    const packSize = Math.min(1,viewW/3.3);
    pack.scale.setScalar(packSize*(1-.65*settle));
    pack.position.y = -.08 - open*.46 - settle*viewH*.65;
    pack.rotation.set(.06+.15*open, -.44+.85*ease(p,0,.36)-.56*settle, -.11+.15*open);
    for(const panel of panels) panel.morphTargetInfluences![0] = open;
    // Lift the right notch first. The curl travels to the opposite edge
    // before the detached strip drifts away. Scroll progress also drives rewind.
    const peel = ease(p, .16, .37);
    if (peel !== previousPeel) {
      previousPeel = peel;
      for (const {geometry, rest} of ribbons) {
        const positions = geometry.attributes.position;
        for (let i = 0; i < positions.count; i++) {
          const u = geometry.attributes.uv.getX(i);
          const lift = Math.max(0, peel - (1-u));
          const bend = lift * Math.PI * 1.16;
          const length = 1.78 / (Math.PI * 1.16);
          positions.setXYZ(i,
            rest[i*3] + length*Math.sin(bend) - 1.78*lift,
            rest[i*3+1] + length*(1-Math.cos(bend)),
            rest[i*3+2] + .22*Math.sin(bend));
        }
        positions.needsUpdate = true;
        geometry.computeVertexNormals();
      }
    }
    const release = ease(p, .37, .55);
    tear.position.set(-.65*release,.68*release,-.22*release);
    tear.rotation.z = .24*release;
    tear.scale.setScalar(1-ease(p,.49,.62));
    pack.visible = settle < 1;
    const cols = width<540 ? 4 : 5;
    const rows = Math.ceil(foods.length/cols);
    foods.forEach(({mesh,angle},i) => {
      const fly = ease(p,.28+i*.009,.60+i*.009);
      mesh.visible = fly>0;
      const row = Math.floor(i/cols);
      const inRow = Math.min(cols,foods.length-row*cols);
      const finalX = ((i%cols+.5-inRow/2)/cols)*viewW*.95;
      const finalY = ((rows-1)/2-row)*viewH*.86/rows + viewH*.025;
      const z = Math.sin(angle)*1.6*fly*(1-settle);
      mesh.position.set(
        THREE.MathUtils.lerp(Math.cos(angle)*viewW*.34*fly,finalX,settle),
        THREE.MathUtils.lerp(THREE.MathUtils.lerp(.79*packSize,Math.sin(angle)*viewH*.31,fly)+.32*Math.sin(fly*Math.PI),finalY,settle),
        z+.15*(1-settle));
      mesh.rotation.set(.82*Math.sin(angle)*Math.sin(fly*Math.PI),.95*Math.cos(angle)*Math.sin(fly*Math.PI),
        (Math.sin(angle)*.65+.8*(1-fly))*(1-settle));
      const size = Math.min(viewW/cols*.72,viewH/rows*.56);
      mesh.scale.setScalar(fly*THREE.MathUtils.lerp(size*1.4,size,settle));
      projected.copy(mesh.position);
      projected.y-=size*.53;
      projected.project(camera);
      labels[i].style.transform = `translate(${(projected.x+1)*width/2}px,${(1-projected.y)*height/2}px) translate(-50%,-10%)`;
      labels[i].style.opacity = String(ease(p,.78,.94));
    });
    renderer.render(scene,camera);
  }
  function dispose() {
    panels.forEach(m=>m.geometry.dispose());
    foods.forEach(({mesh})=>{mesh.geometry.dispose();mesh.material.dispose();});
    ribbons.forEach(({geometry})=>geometry.dispose());
    paper.dispose(); foil.dispose(); gold.dispose(); textures.forEach(t=>t.dispose());
    renderer.dispose(); renderer.domElement.remove();
  }
  return {draw,dispose};
}
