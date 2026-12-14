import * as THREE from 'three';
import { ALL_INGREDIENTS } from '../constants/allIngredients';

const ease = (p: number, start: number, end: number) => THREE.MathUtils.smoothstep(p, start, end);

// The expanded bottom gusset gives the pouch a flat foot between its panels.
function footDepth(x: number) {
  return .29 * Math.pow(Math.max(0, 1 - x*x), .65);
}

// The front and back meet along their heat-sealed sides. A morph target separates the lips
// along the torn edge while the heat-sealed sides remain pinched together.
export function pouchPanel(front: boolean, strip: boolean) {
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
    const edgeDistance = 1 - Math.abs(x);
    const lowerFold = Math.exp(-Math.pow((y + .88 - edgeDistance*.65)/.065,2));
    const upperFold = Math.exp(-Math.pow((y - .73 + edgeDistance*.48)/.055,2));
    const crease = (.014*Math.sin(17*x+5*y) - .087*lowerFold - .055*upperFold)
      * ease(Math.abs(x), .36, .82);
    const seal = 1 - ease(Math.abs(x), .89, .98);
    const shoulder = 1 - ease(y, .69, .89);
    const ribs = strip ? .005 * Math.sin(v * Math.PI * 12) : 0;
    const foot = footDepth(x) * (1-ease(y,-1,-.46));
    const z = side * ((swell * (.43 * shoulder + .055) + crease)*seal + foot + ribs*across);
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

export async function createPackScene(host: HTMLElement, labels: HTMLElement[], signal: AbortSignal, previewTexture?: string, journeyImages: string[] = []) {
  const loader = new THREE.TextureLoader();
  const paths = previewTexture ? [previewTexture, ...journeyImages] : ['/images/pack-reveal/pouch-print.webp', ...ALL_INGREDIENTS.map(i => i.image)];
  const loaded = await Promise.allSettled(paths.map(path => loader.loadAsync(path)));
  const textures = loaded.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
  if (signal.aborted || textures.length !== paths.length) {
    textures.forEach(texture => texture.dispose());
    throw new Error('Pack scene unavailable');
  }
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({alpha:true, antialias:true}); }
  catch (error) { textures.forEach(t => t.dispose()); throw error; }
  // Devices too weak for this already fall back to the static list in
  // BrandIngredientStory before this renderer is created, so there is no
  // separate low-res path here -- a 700px-wide phone commonly reports a
  // devicePixelRatio of 2-3, and halving that made the pouch and the
  // flying ingredient photos visibly soft.
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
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
  // Small studio softboxes give the dark film and curved foil a reflection
  // even when the real scene around the transparent canvas is empty.
  const studioCanvas = document.createElement('canvas');
  studioCanvas.width = 256; studioCanvas.height = 128;
  const studio = studioCanvas.getContext('2d')!;
  studio.fillStyle = '#282724'; studio.fillRect(0,0,256,128);
  studio.fillStyle = '#fff7e9'; studio.fillRect(23,20,35,68);
  studio.fillStyle = '#e6edf5'; studio.fillRect(154,30,12,63);
  studio.fillStyle = '#aaa59e'; studio.fillRect(195,5,48,28);
  const reflections = new THREE.CanvasTexture(studioCanvas);
  reflections.mapping = THREE.EquirectangularReflectionMapping;
  reflections.colorSpace = THREE.SRGBColorSpace;
  textures[0].anisotropy = Math.min(4,renderer.capabilities.getMaxAnisotropy());
  if (previewTexture?.endsWith('chicken-sardine-vegetables.webp')) {
    textures[0].offset.set(.012,.012);
    textures[0].repeat.set(.976,.976);
  }
  const paper = new THREE.MeshStandardMaterial({map:textures[0],envMap:reflections,envMapIntensity:.66,roughness:.60,side:THREE.DoubleSide});
  const gold = new THREE.MeshStandardMaterial({color:0xd8a449, envMap:reflections, envMapIntensity:1.25, metalness:.72, roughness:.36, side:THREE.DoubleSide});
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
  const base = new THREE.PlaneGeometry(2,2,80,1);
  const basePoints = base.attributes.position;
  for (let i=0; i<basePoints.count; i++) {
    const x = basePoints.getX(i);
    basePoints.setXYZ(i, x*(.87-.025*Math.cos(3)), -1.48, basePoints.getY(i)*footDepth(x));
  }
  base.computeVertexNormals();
  pack.add(new THREE.Mesh(base,foil));

  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = shadowCanvas.height = 128;
  const ink = shadowCanvas.getContext('2d')!;
  const falloff = ink.createRadialGradient(64,64,0,64,64,64);
  falloff.addColorStop(0,'rgba(52,40,24,0.38)');
  falloff.addColorStop(.48,'rgba(52,40,24,0.17)');
  falloff.addColorStop(1,'rgba(52,40,24,0)');
  ink.fillStyle = falloff; ink.fillRect(0,0,128,128);
  const shadowMap = new THREE.CanvasTexture(shadowCanvas);
  const shadow = new THREE.Sprite(new THREE.SpriteMaterial({map:shadowMap,depthWrite:false}));
  scene.add(shadow);
  const foodTextures=textures.slice(1);
  const foods = foodTextures.map((texture,i) => {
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
  function resize() {
    if (width !== host.clientWidth || height !== host.clientHeight) {
      width = host.clientWidth; height = host.clientHeight;
      if (!width || !height) return;
      renderer.setSize(width,height);
      camera.aspect=width/height;
      camera.updateProjectionMatrix();
    }
  }
  function drawPreview(yaw: number) {
    resize();
    camera.position.set(.7,.24,6.9);
    camera.lookAt(0,0,0);
    const size = Math.min(1.1,camera.aspect*1.65);
    pack.scale.setScalar(size);
    pack.position.y = -.08;
    pack.rotation.set(.035,yaw,-.015);
    shadow.position.set(.12*size,pack.position.y-1.48*size,-.10);
    shadow.scale.set(2.45*size,.24*size,1);
    renderer.render(scene,camera);
  }
  function draw(p: number) {
    resize();
    if (!width || !height) return;
    const open = ease(p,.29,.46), settle = ease(p,.60,.94);
    camera.position.set(.7*(1-settle)*Math.cos(p*4),.24*(1-settle),6.9-.58*Math.sin(Math.PI*p));
    camera.lookAt(0,0,0);
    camera.updateMatrixWorld();
    const viewH = 2*camera.position.z*Math.tan(THREE.MathUtils.degToRad(16.5));
    const viewW = viewH*camera.aspect;
    const packSize = Math.min(1,viewW/3.3);
    pack.scale.setScalar(packSize*(1-.65*settle));
    pack.position.y = -.08 - open*.46 - settle*viewH*.65;
    pack.rotation.set(.035+.15*open, -.38+.79*ease(p,0,.36)-.56*settle, -.015+.055*open);
    const scale = pack.scale.x;
    shadow.position.set(.12*scale,pack.position.y-1.48*scale,-.10);
    shadow.scale.set(2.45*scale,.24*scale,1);
    shadow.material.opacity = 1-settle;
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
  function drawJourney(progress: number, count: number) {
    resize();
    const beat = progress*(count+2.5)-1;
    const finale = ease(beat,count-.3,count+.9);
    const viewHeight = 2*6.7*Math.tan(THREE.MathUtils.degToRad(16.5));
    const viewWidth = viewHeight*camera.aspect;
    const narrow=width<700;
    camera.position.set(.08*Math.sin(progress*4)*(1-finale),0,6.7);
    camera.lookAt(0,0,0);
    const columns=Math.max(2,Math.ceil(Math.sqrt(count*1.4)));
    const rows=Math.ceil(count/columns);
    const chapter=Math.max(0,Math.min(count-1,Math.floor(beat)));
    foods.forEach(({mesh},i)=>{
      const focus = ease(beat,i-.12,i+.2)*(1-ease(beat,i+.72,i+1));
      const opening=1-ease(beat,-.35,.12);
      const arc = i/count*Math.PI*2-Math.PI/2;
      const row=Math.floor(i/columns);
      const inRow=Math.min(columns,count-row*columns);
      const column=i%columns;
      const clusterX=((column+.5)/inRow-.5)*viewWidth*(narrow?.88:.57);
      const clusterY=-viewHeight*.08+(rows-1-row)*viewHeight*.21-viewHeight*.16;
      const heroX=narrow?0:viewWidth*.27;
      const heroY=narrow?viewHeight*.13:0;
      const restX=narrow ? Math.sin(i*2.4+beat*.12)*viewWidth*.52 : viewWidth*(.2+.34*Math.abs(Math.sin(i*2.4+beat*.12)));
      const restY=narrow ? viewHeight*(.28+.2*Math.abs(Math.cos(i*2.4+beat*.12))) : Math.cos(i*2.4+beat*.12)*viewHeight*.52;
      const storyX=THREE.MathUtils.lerp(restX,heroX,focus);
      const storyY=THREE.MathUtils.lerp(restY,heroY,focus);
      mesh.position.set(
        THREE.MathUtils.lerp(THREE.MathUtils.lerp(storyX,clusterX,opening),Math.cos(arc)*viewWidth*.36,finale),
        THREE.MathUtils.lerp(THREE.MathUtils.lerp(storyY,clusterY,opening),Math.sin(arc)*viewHeight*.32,finale),
        0);
      mesh.rotation.set(0,.06*Math.sin(progress*3+i),.08*Math.sin(i*2)*(1-focus));
      const clusterSize=Math.min(viewWidth*(narrow?.38:.25),viewHeight/(rows+1)*.79);
      const heroSize=Math.min(viewWidth*(narrow?.72:.53),viewHeight*.82);
      const restSize=Math.min(viewWidth*.27,viewHeight*.35);
      mesh.scale.setScalar(THREE.MathUtils.lerp(THREE.MathUtils.lerp(restSize,heroSize,focus),clusterSize,opening));
      mesh.material.opacity=(opening+(1-opening)*(i===chapter?1:.22))*(1-ease(finale,.5,1));
      mesh.visible=mesh.material.opacity>.005&&!journeyImages[i]?.startsWith('data:');
    });
    const packSize = Math.min(viewWidth*.24,viewHeight*.29)*finale;
    pack.visible=finale>0;
    pack.scale.setScalar(packSize);
    pack.position.set(0, -.10+.2*finale,0);
    pack.rotation.set(.06*(1-finale),-.95+1.12*finale,-.06*(1-finale));
    shadow.position.set(.12*packSize,pack.position.y-1.48*packSize,-.1);
    shadow.scale.set(2.45*packSize,.24*packSize,1);
    shadow.material.opacity=finale;
    renderer.render(scene,camera);
  }
  function dispose() {
    base.dispose(); reflections.dispose(); shadow.material.dispose(); shadowMap.dispose();
    panels.forEach(m=>m.geometry.dispose());
    foods.forEach(({mesh})=>{mesh.geometry.dispose();mesh.material.dispose();});
    ribbons.forEach(({geometry})=>geometry.dispose());
    paper.dispose(); foil.dispose(); gold.dispose(); textures.forEach(t=>t.dispose());
    renderer.dispose();
    if (previewTexture) renderer.forceContextLoss();
    renderer.domElement.remove();
  }
  return {draw,drawPreview,drawJourney,dispose};
}
