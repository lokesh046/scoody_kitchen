import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { pouchPanel } from './packScene';
import { matchIngredientImage } from '../constants/ingredientImages';
import type { Ingredient } from '../types/product';

export const filmDuration = 12;
const smooth = (time:number,start:number,end:number) => T.MathUtils.smootherstep(time,start,end);
const mix = T.MathUtils.lerp;

export async function createRecipeFilm(host:HTMLElement, ingredients:Ingredient[], artwork:string, signal:AbortSignal) {
  const loader = new T.TextureLoader();
  const results = await Promise.allSettled([artwork,'/images/pack-reveal/food-materials.webp','/images/pack-reveal/receiving-hand.webp'].map(path=>loader.loadAsync(path)));
  const maps = results.flatMap(result=>result.status==='fulfilled'?[result.value]:[]);
  if(maps.length!==3){maps.forEach(map=>map.dispose());throw new Error('Film textures unavailable');}
  const [print,atlas,handMap]=maps;
  if (signal.aborted) { maps.forEach(map=>map.dispose()); throw new Error('Cancelled'); }
  let renderer:T.WebGLRenderer;
  try { renderer = new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'}); }
  catch (error) { maps.forEach(map=>map.dispose()); throw error; }
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);
  const scene = new T.Scene();
  scene.background = new T.Color(0xf5efe4);
  scene.fog = new T.FogExp2(0xf5efe4,.036);
  const camera = new T.PerspectiveCamera(34,1,.05,90);
  const studio = new RoomEnvironment();
  const generator = new T.PMREMGenerator(renderer);
  const environment = generator.fromScene(studio);
  scene.environment = environment.texture; scene.environmentIntensity=.72;
  studio.dispose(); generator.dispose();
  const key = new T.DirectionalLight(0xffe4bd,1.8);
  key.position.set(-3,8,4); key.castShadow = true;
  key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{left:-7,right:7,top:7,bottom:-7});
  key.shadow.normalBias=.025; key.shadow.bias=-.0001;
  scene.add(key,new T.HemisphereLight(0xfff6e5,0xc6b299,1.1));
  const materials:T.Material[] = [];
  const material = (color:T.ColorRepresentation,roughness=.55,metalness=0) => {
    const m = new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide});
    materials.push(m); return m;
  };
  function mesh(parent:T.Object3D, geometry:T.BufferGeometry, mat:T.Material) {
    const object = new T.Mesh(geometry,mat);
    object.castShadow=true; object.receiveShadow=true; parent.add(object); return object;
  }
  const floor=mesh(scene,new T.PlaneGeometry(100,100),material(0xe7dfd2,.87));
  floor.rotation.x=-Math.PI/2; floor.position.y=-1.58;
  const steel=material(0xafb4af,.24,.87);
  const pot=new T.Group(); scene.add(pot);
  const profile=[[.05,-.64],[.79,-.64],[.98,-.56],[1.16,-.22],[1.24,.27],[1.25,.38],[1.21,.4],[1.16,.24],[1.05,-.15],[.87,-.49],[.04,-.53]];
  mesh(pot,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),80),steel);
  const rim=mesh(pot,new T.TorusGeometry(1.23,.035,10,80),steel);
  rim.rotation.x=Math.PI/2; rim.position.y=.36;
  for(const sign of [-1,1]) {
    const grip = mesh(pot,new T.TorusGeometry(.25,.055,10,36),steel);
    grip.scale.y=.65;grip.rotation.x=Math.PI/2;grip.position.set(sign*1.28,.06,0);
  }
  function tile(x:number,y:number) {
    const map=atlas.clone(); map.colorSpace=T.SRGBColorSpace;map.offset.set(x+.008,y+.008);map.repeat.set(.484,.484);map.needsUpdate=true;
    maps.push(map);return map;
  }
  const sauceMap=tile(0,.5),beefMap=tile(.5,.5),rootMap=tile(0,0),greenMap=tile(.5,0);
  const gravy=material(0xe6c5a4,.25);gravy.map=sauceMap;gravy.bumpMap=sauceMap;gravy.bumpScale=.065;
  const surface=mesh(pot,new T.SphereGeometry(1,64,24),gravy);
  surface.scale.set(1.17,.12,1.17);
  const foodColors:Record<string,number>={beef:0x963f30,chicken:0xde9a79,lamb:0xad5142,carrot:0xe87821,sweet_potato:0xe89539,green_beans:0x668138,moringa:0x617833,pumpkin:0xdb7d20,beetroot:0x852b47,jamun:0x552943,sardine:0x829399,quail:0xc38c72,eggs:0xeacb86,chickpea:0xd1a35c};
  const diced=new RoundedBoxGeometry(.45,.35,.43,3,.09);
  const vertices=diced.attributes.position;
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i),y=vertices.getY(i),z=vertices.getZ(i);
    const variation=1+.105*Math.sin(12*x+7*z)*Math.cos(9*y-7*x);
    vertices.setXYZ(i,x*variation,y*variation,z*variation);
  }
  diced.computeVertexNormals();
  const sphere=new T.SphereGeometry(.23,18,14);
  const bean=new T.CapsuleGeometry(.065,.48,4,12);
  const pieceMaterials=new Map<string,T.MeshStandardMaterial>();
  const pieces = Array.from({length:Math.max(12,Math.min(ingredients.length*4,64))},(_,i)=>{
    const ingredient=ingredients[i%ingredients.length];
    const type=matchIngredientImage(ingredient.name)?.split('/').pop()?.split('.')[0] || 'grain';
    let mat=pieceMaterials.get(type);
    if(!mat){
      mat=material(foodColors[type]??0xc19b61,.51);
      const map=['beef','lamb'].includes(type)?beefMap:['carrot','sweet_potato','pumpkin'].includes(type)?rootMap:['green_beans','moringa'].includes(type)?greenMap:null;
      if(map){mat.map=map;mat.color.set(0xf1e6cd);mat.bumpMap=map;mat.bumpScale=.023;}
      pieceMaterials.set(type,mat);
    }
    const geometry=type==='green_beans'||type==='moringa'?bean:['eggs','chickpea','jamun','grain'].includes(type)?sphere:diced;
    const obj=mesh(pot,geometry,mat);
    return {obj,angle:i*2.399963, seed:(i*13%37)/37};
  });
  const pack=new T.Group(); scene.add(pack);
  print.colorSpace=T.SRGBColorSpace;
  print.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  if(artwork.includes('vegetables')) {print.offset.set(.012,.012);print.repeat.set(.976,.976);}
  const face=material(0xffffff,.61);face.map=print;
  const charcoal=material(0x141714,.68),gold=material(0xd4a047,.34,.75);
  const panels=[true,false].map(front=>mesh(pack,pouchPanel(front,false),front?face:charcoal));
  const seals=[true,false].map(front=>mesh(pack,pouchPanel(front,true),gold));
  const stream=mesh(scene,new T.CylinderGeometry(.075,.11,1,18),gravy);
  const parcel=new T.Group();scene.add(parcel);
  const kraft=material(0xae8050,.95),inside=material(0xcfa574,.88);
  const w=2.46,d=1.4,h=.85;
  const board=(a:number,b:number,c:number,x:number,y:number,z:number)=>{
    const item=mesh(parcel,new T.BoxGeometry(a,b,c),kraft);item.position.set(x,y,z);return item;
  };
  board(w,.05,d,0,0,0);
  for(const sign of [-1,1]){
    board(.05,h,d,sign*w/2,h/2,0);board(w,h,.05,0,h/2,sign*d/2);
    const flap=mesh(parcel,new T.BoxGeometry(w,.038,.50),inside);
    flap.position.set(0,h-.045,sign*(d/2+.245));flap.rotation.x=sign*.19;
    const side=mesh(parcel,new T.BoxGeometry(.43,.038,d),inside);
    side.position.set(sign*(w/2+.21),h-.045,0);side.rotation.z=-sign*.19;
  }
  handMap.colorSpace=T.SRGBColorSpace;
  const handMaterial=new T.MeshBasicMaterial({map:handMap,transparent:true,depthWrite:false,depthTest:false,toneMapped:false,side:T.DoubleSide});
  materials.push(handMaterial);
  const hands=[-1,1].map(sign=>{
    const hand=mesh(scene,new T.PlaneGeometry(2,2),handMaterial);
    hand.castShadow=false;hand.receiveShadow=false;hand.renderOrder=4;hand.scale.x=-sign;
    return hand;
  });
  const lip=new T.Vector3(), mouth=new T.Vector3(),axis=new T.Vector3(),up=new T.Vector3(0,1,0);
  let width=0,height=0;
  function draw(t:number) {
    if(width!==host.clientWidth || height!==host.clientHeight){
      width=host.clientWidth;height=host.clientHeight;
      renderer.setSize(width,height,false);camera.aspect=width/Math.max(1,height);camera.updateProjectionMatrix();
    }
    const fill=smooth(t,2.2,4.5),tip=smooth(t,4.7,6.1),drain=smooth(t,5.7,7.3);
    const delivery=smooth(t,8.1,10.8),present=smooth(t,10,11.8);
    pot.position.set(-.95+.28*tip, .10+1.55*tip,0);
    pot.rotation.z=-.96*tip;
    pot.visible=t<8.35;
    pot.scale.setScalar(1-smooth(t,7.5,8.35));
    surface.position.y=mix(-.51,.19,fill)-.46*drain;
    surface.rotation.y=t*.45;
    surface.scale.set((.76+.41*fill)*(1-.37*drain),.10+.03*Math.sin(t*4),(.76+.41*fill)*(1-.37*drain));
    pieces.forEach(({obj,angle,seed},i)=>{
      const fall=smooth(t,.18+i/pieces.length*1.55,2.1+i/pieces.length*1.38);
      const swirl=angle+t*.5+fall*1.1;
      const radius=mix(1.6+seed*1.3,.25+seed*.64,fall);
      obj.position.set(Math.cos(swirl)*radius,mix(2.0+seed*1.75,surface.position.y+.09+.045*Math.sin(t*3+angle),fall),Math.sin(swirl)*radius);
      obj.rotation.set(angle+t*(1-fall)+.1*Math.sin(t+angle),swirl,.42*Math.sin(angle+t));
      obj.scale.setScalar((.7+seed*.55)*(1-.51*fill)*(1-drain));
    });
    pack.position.set(1.02+.5*delivery,-.75+.15*drain+.64*delivery, .46+1.55*delivery+.55*present);
    const packSize=.52+.19*drain+.16*delivery;
    const arrival=smooth(t,3.2,4.75);
    pack.scale.set(packSize*arrival,packSize*arrival,packSize*arrival*(.69+.31*drain));
    pack.rotation.set(.02,-.62+.47*delivery+.08*present,-.045*(1-delivery));
    panels.forEach(panel=>{panel.morphTargetInfluences![0]=1-smooth(t,7.15,7.8);});
    seals.forEach(seal=>{seal.visible=t>=7.28;seal.scale.x=Math.max(.001,smooth(t,7.28,7.76));});
    pot.updateMatrixWorld();pack.updateMatrixWorld();
    lip.set(1.14,.37,0).applyMatrix4(pot.matrixWorld);
    mouth.set(0,1.34,0).applyMatrix4(pack.matrixWorld);
    const flow=smooth(t,5.35,5.85)*(1-smooth(t,6.95,7.36));
    stream.visible=flow>.001;
    if(stream.visible){
      axis.subVectors(lip,mouth);stream.position.copy(lip).lerp(mouth,.5);
      stream.scale.set(flow*(.78+.09*Math.sin(t*18)),axis.length(),flow*.84);
      stream.quaternion.setFromUnitVectors(up,axis.normalize());
    }
    parcel.position.set(pack.position.x,-1.55,pack.position.z);
    parcel.scale.setScalar(.78*smooth(t,8.1,9.65)); parcel.rotation.y=pack.rotation.y;
    // An aerial orbit descends to counter level, tracks the pour, then meets the parcel at eye level.
    const orbit=smooth(t,0,4.8),track=smooth(t,4.4,7.1);
    const focusX=mix(-.94,.12,track)+1.4*delivery;
    const focusY=mix(1.45,.02,orbit)+.28*track-.30*delivery;
    const focusZ=.17+2.30*delivery;
    const angle=mix(-.67,.18,orbit)-.19*delivery;
    const distance=(4.7+1.35*orbit+.55*track-.95*delivery)*Math.max(1,1.19/camera.aspect);
    const elevation=mix(.97,.40,orbit)-.21*delivery;
    camera.position.set(focusX+distance*Math.sin(angle)*Math.cos(elevation),focusY+distance*Math.sin(elevation),focusZ+distance*Math.cos(angle)*Math.cos(elevation));
    camera.lookAt(focusX,focusY,focusZ);
    const receive=smooth(t,9.65,11.4);
    handMaterial.opacity=receive;
    hands.forEach((hand,i)=>{
      const sign=i===0?-1:1;
      hand.visible=receive>0;
      hand.position.set(parcel.position.x+sign*(2.45-.98*receive),-2.12+.6*receive,parcel.position.z+.68);
      hand.quaternion.copy(camera.quaternion);
    });
    renderer.render(scene,camera);
  }
  function dispose(){
    const geometries=new Set<T.BufferGeometry>([diced,sphere,bean]);
    scene.traverse(obj=>{if(obj instanceof T.Mesh)geometries.add(obj.geometry);});
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());maps.forEach(map=>map.dispose());environment.dispose();key.shadow.dispose();
    renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();
  }
  return {draw,dispose};
}
