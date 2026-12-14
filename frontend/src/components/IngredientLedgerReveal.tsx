import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { motion, useScroll, useTransform, useMotionValueEvent, type MotionValue } from 'framer-motion';
import { matchIngredientImage } from '../constants/ingredientImages';
import type { Ingredient } from '../types/product';
import './ingredientStory.css';

function benefit(name:string) {
  const value=name.toLowerCase();
  if (/oil|fat/.test(value)) return 'Dietary fats provide energy and help the body absorb fat-soluble vitamins.';
  if (/chicken|beef|lamb|sardine|quail|egg|turkey|salmon/.test(value)) return 'Protein supplies amino acids the body uses to build and maintain tissues.';
  if (/carrot|pumpkin|bean|beet|chickpea|spinach|moringa/.test(value)) return 'Dietary fiber plays a role in normal digestive function.';
  if (/potato|rice|grain/.test(value)) return 'Carbohydrates contribute energy to the diet.';
  return 'Part of this recipe’s ingredient blend.';
}

function IngredientFinale({recipe}:{recipe:string}) {
  const host=useRef<HTMLDivElement>(null);
  const reaction=useRef(0);
  const [ready,setReady]=useState(false);
  const [turning,setTurning]=useState(true);
  const [reduced,setReduced]=useState(()=>typeof window!=='undefined'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const csv=/chicken/i.test(recipe)&&/sardine/i.test(recipe);
  const artwork=csv?'chicken-sardine-vegetables':'pouch-print';
  useEffect(()=>{
    const media=window.matchMedia('(prefers-reduced-motion: reduce)');
    const change=()=>setReduced(media.matches);
    media.addEventListener('change',change);
    return ()=>media.removeEventListener('change',change);
  },[]);
  const animate=useRef(turning);
  useEffect(()=>{animate.current=turning;},[turning]);
  useEffect(()=>{
    setReady(false);
    if(reduced)return;
    const stage=host.current!;
    const device=navigator as Navigator & {deviceMemory?:number;connection?:{saveData?:boolean}};
    if(device.connection?.saveData||(device.deviceMemory??8)<=2)return;
    const controller=new AbortController();
    let scene:Awaited<ReturnType<typeof import('./packScene').createPackScene>>|undefined;
    let visible=false,started=false,frame=0,last=0,phase=0,response=0;
    function draw(now:number){
      frame=0;
      if(!scene||!visible||document.hidden)return;
      const delta=last?Math.min(now-last,64):16;
      if(animate.current)phase+=delta*.0003;
      response+=(reaction.current-response)*(1-Math.exp(-delta/120));
      reaction.current*=Math.exp(-delta/420);
      last=now;
      scene.drawPreview(-.25+.22*Math.sin(phase)+response);
      if(animate.current||Math.abs(response)>.001||Math.abs(reaction.current)>.001)frame=requestAnimationFrame(draw);
    }
    function schedule(){
      last=0;
      if(!frame&&visible&&!document.hidden)frame=requestAnimationFrame(draw);
    }
    async function start(){
      started=true;
      try{
        const module=await import('./packScene');
        if(controller.signal.aborted)return;
        const result=await module.createPackScene(stage,[],controller.signal,'/images/pack-reveal/'+artwork+'.webp');
        if(controller.signal.aborted){result.dispose();return;}
        scene=result;scene.drawPreview(-.25);setReady(true);schedule();
      }catch{if(!controller.signal.aborted)setReady(false);}
    }
    const observer=new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;
      if(visible&&!started)void start();
      schedule();
    });
    observer.observe(stage);
    const resize=new ResizeObserver(schedule);resize.observe(stage);
    stage.addEventListener('resume-turn',schedule);
    document.addEventListener('visibilitychange',schedule);
    return ()=>{
      controller.abort();observer.disconnect();resize.disconnect();cancelAnimationFrame(frame);
      stage.removeEventListener('resume-turn',schedule);document.removeEventListener('visibilitychange',schedule);scene?.dispose();
    };
  },[artwork,reduced]);
  useEffect(()=>{host.current?.dispatchEvent(new Event('resume-turn'));},[turning]);
  return <div className="ingredient-pouch-finale">
    <div className="ingredient-pouch-copy">
      <span className="ingredient-story-eyebrow">HEARTH & HOUND</span>
      <h2>ALL TOGETHER.<br/>ONE PACK.</h2>
      <p>{recipe}</p>
      <div className="ingredient-product-actions">
        <a href="#product-purchase">Choose your pack</a>
        {ready&&<button type="button" onClick={()=>setTurning(value=>!value)}>{turning?'Pause rotation':'Rotate pouch'}</button>}
      </div>
    </div>
    <div className="ingredient-pouch-display">
      <div className="ingredient-product-stage">
        <img style={{visibility:ready?'hidden':'visible'}} src={'/images/pack-reveal/'+(csv?'csv':'champion')+'-still.webp'} alt={(csv?'Chicken, Sardine & Vegetables':'CHAMPION')+' pouch'}/>
        <div className="ingredient-product-canvas" ref={host} aria-hidden="true"/>
      </div>
      {!csv&&!/champion/i.test(recipe)&&<small>CHAMPION packaging preview</small>}
    </div>
  </div>;
}

function PouchChapter({recipe,progress,total,active}:{recipe:string;progress:MotionValue<number>;total:number;active:boolean}) {
  const local=useTransform(progress,value=>value*total-(total-1));
  const opacity=useTransform(local,[-.02,0,.2],[0,0,1]);
  const y=useTransform(local,[0,.3],[65,0]);
  return <motion.article className="ingredient-scene ingredient-pouch-scene" aria-hidden={!active} style={{opacity,y,pointerEvents:active?'auto':'none'}}>
    {active&&<IngredientFinale recipe={recipe}/>}
  </motion.article>;
}

function IngredientChapter({item,index,total,progress,active}:{item:Ingredient;index:number;total:number;progress:MotionValue<number>;active:boolean}) {
  const [reduced,setReduced]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(()=>{
    const media=window.matchMedia('(prefers-reduced-motion: reduce)');
    const update=()=>setReduced(media.matches);
    media.addEventListener('change',update);
    return ()=>media.removeEventListener('change',update);
  },[]);
  const local=useTransform(progress,value=>value*total-index);
  const opacity=useTransform(local,[-1,-.01,0,.9,1],[0,0,1,1,index===total-1?1:0]);
  const clipPath=useTransform(local,[0,.16],[index===0?'inset(0% 0% 0% 0%)':'inset(100% 0% 0% 0%)','inset(0% 0% 0% 0%)']);
  const titleX=useTransform(local,[0,.2,.8,1],[70,0,0,-70]);
  const y=useTransform(local,[0,.18,.78,1],[80,0,0,-90]);
  const rotate=useTransform(local,[0,.2,.78,1],[-14,-3,3,14]);
  const scale=useTransform(local,[0,.2,.78,1],[.8,1,1,.88]);
  const photo=matchIngredientImage(item.name);
  return <motion.article className={"ingredient-chapter ingredient-scene tone-"+(index%4)} aria-hidden={!active&&!reduced} style={reduced?{}:{opacity,clipPath,pointerEvents:active?'auto':'none'}}>
    <div className="ingredient-scene-topline"><span>HEARTH & HOUND / THE RECIPE</span><span>{String(index+1).padStart(2,'0')} / {String(total).padStart(2,'0')}</span></div>
    <motion.h3 className="ingredient-scene-title" style={reduced?{}:{x:titleX}}>{item.name}</motion.h3>
    <motion.div className="ingredient-chapter-visual" style={reduced?{}:{y,rotate,scale}}>
      {photo?<img src={photo} alt={item.name} loading="lazy" decoding="async"/>:<span>{item.name}</span>}
    </motion.div>
    <div className="ingredient-scene-share"><strong>{item.percentage}<span>%</span></strong><span>OF THIS RECIPE</span></div>
    <motion.div className="ingredient-chapter-copy" style={reduced?{}:{y}}>
      <span className="ingredient-story-eyebrow">WHAT IT BRINGS</span>
      <p>{benefit(item.name)}</p>
      <a tabIndex={active||reduced?0:-1} href="#ingredient-finale">Meet your pack ↗</a>
    </motion.div>
    <span className="ingredient-chapter-scroll" aria-hidden="true">SCROLL TO DISCOVER ↓</span>
  </motion.article>;
}

function IngredientSequence({ingredients,recipe}:{ingredients:Ingredient[];recipe:string}) {
  const track=useRef<HTMLDivElement>(null);
  const total=ingredients.length+1;
  const [reduced,setReduced]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(()=>{
    const media=window.matchMedia('(prefers-reduced-motion: reduce)');
    const update=()=>setReduced(media.matches);
    media.addEventListener('change',update);
    return ()=>media.removeEventListener('change',update);
  },[]);
  const {scrollYProgress}=useScroll({target:track,offset:['start start','end end']});
  const [active,setActive]=useState(0);
  useMotionValueEvent(scrollYProgress,'change',value=>setActive(Math.min(total-1,Math.floor(value*total))));
  return <div ref={track} className="ingredient-sequence" style={{'--chapter-count':total} as CSSProperties}>
    <span id="ingredient-finale" className="ingredient-pouch-anchor" style={{top:`calc((100% - 100svh) * ${(total-.65)/total})`}} aria-hidden="true"/>
    <div className="ingredient-sequence-stage">
      {ingredients.map((item,index)=><IngredientChapter key={index} item={item} index={index} total={total} progress={scrollYProgress} active={active===index}/>)}
      {reduced?<article className="ingredient-scene ingredient-pouch-scene"><IngredientFinale recipe={recipe}/></article>:<PouchChapter recipe={recipe} progress={scrollYProgress} total={total} active={active===total-1}/>}
      <nav className="ingredient-scene-nav" aria-label="Ingredient chapters">{[...ingredients,{name:'Your pack'}].map((item,index)=><button key={index} type="button" aria-label={'Show '+item.name} aria-current={active===index?'step':undefined} onClick={()=>{
        const element=track.current;
        if(element)window.scrollTo({top:element.getBoundingClientRect().top+window.scrollY+(element.offsetHeight-window.innerHeight)*(index+.35)/total,behavior:'instant'});
      }}><span/>{active===index&&<span className="ingredient-scene-nav-name">{item.name}</span>}</button>)}</nav>
      <div className="ingredient-sequence-progress" aria-hidden="true"><motion.div style={{scaleX:scrollYProgress}}/></div>
    </div>
  </div>;
}

export function IngredientLedgerReveal({ingredients,recipe}:{ingredients:Ingredient[];recipe:string}) {
  if(!ingredients.length)return null;
  return <div className="ingredient-story">
    <header className="ingredient-story-intro">
      <span className="ingredient-story-eyebrow">{recipe}</span>
      <h2>REAL FOOD.<br/><em>EVERY DETAIL.</em></h2>
      <p>A closer look at what’s inside. Scroll through the ingredients that make this recipe.</p>
      <a href="#ingredient-finale">Meet your pack ↓</a>
    </header>
    <IngredientSequence ingredients={ingredients} recipe={recipe}/>

  </div>;
}
