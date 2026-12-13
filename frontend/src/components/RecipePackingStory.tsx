import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import type { Ingredient } from '../types/product';

export function RecipePackingStory({recipe, ingredients}: {recipe:string; ingredients:Ingredient[]}) {
  const host=useRef<HTMLDivElement>(null);
  const control=useRef<() => void>(()=>{});
  const reduced=useReducedMotion();
  const [state,setState]=useState<'poster'|'playing'|'paused'|'finished'>('poster');
  const gravyPack=/chicken/i.test(recipe) && /sardine/i.test(recipe);
  const packName=gravyPack?'Chicken, Sardine & Vegetables':'CHAMPION';
  const art=gravyPack?'chicken-sardine-vegetables':'pouch-print';
  const poster='/images/pack-reveal/'+(gravyPack?'csv':'champion')+'-still.webp';
  useEffect(()=>{
    const stage=host.current!;
    const device=navigator as Navigator & {deviceMemory?:number; connection?:{saveData?:boolean}};
    setState('poster');
    if(reduced || device.connection?.saveData || (device.deviceMemory??8)<=2 || (device.hardwareConcurrency||8)<=2)return;
    const abort=new AbortController();
    let scene:Awaited<ReturnType<typeof import('./recipeFilm').createRecipeFilm>>|undefined;
    let time=0,frame=0,last=0,visible=false,started=false,paused=false,duration=0;
    function paint(now:number){
      frame=0;
      if(!scene||!visible||document.hidden)return;
      if(!paused && last)time=Math.min(duration,time+Math.min(.08,(now-last)/1000));
      last=now;scene.draw(time);
      if(time>=duration){setState('finished');return;}
      if(!paused)frame=requestAnimationFrame(paint);
    }
    function schedule(){
      last=0;cancelAnimationFrame(frame);frame=0;
      if(scene && visible && !document.hidden)frame=requestAnimationFrame(paint);
    }
    async function start(){
      started=true;
      try{
        const module=await import('./recipeFilm');
        if(abort.signal.aborted)return;
        const result=await module.createRecipeFilm(stage,ingredients,'/images/pack-reveal/'+art+'.webp',abort.signal);
        if(abort.signal.aborted){result.dispose();return;}
        scene=result;duration=module.filmDuration;scene.draw(0);setState('playing');schedule();
      }catch{if(!abort.signal.aborted)setState('poster');}
    }
    control.current=()=>{
      if(time>=duration){time=0;paused=false;}else paused=!paused;
      setState(paused?'paused':'playing');schedule();
    };
    const observer=new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting && entry.intersectionRatio>=.25;
      if(visible&&!started)void start();schedule();
    },{threshold:[0,.25]});
    observer.observe(stage);
    const resize=new ResizeObserver(schedule);resize.observe(stage);
    function lost(){cancelAnimationFrame(frame);scene?.dispose();scene=undefined;setState('poster');}
    stage.addEventListener('webglcontextlost',lost,true);
    document.addEventListener('visibilitychange',schedule);
    return ()=>{
      abort.abort();observer.disconnect();resize.disconnect();cancelAnimationFrame(frame);
      stage.removeEventListener('webglcontextlost',lost,true);
      document.removeEventListener('visibilitychange',schedule);scene?.dispose();
    };
  },[ingredients,art,reduced]);
  return <section className="recipe-film" aria-labelledby="recipe-film-title">
    <header><h2 id="recipe-film-title">From ingredients <em>to your door.</em></h2><p>{recipe}</p></header>
    <div className="recipe-film-screen">
      <div ref={host} className="recipe-film-stage" role="img" aria-label={'Recipe ingredients come together in gravy, pour into a '+packName+' pouch and arrive in a delivery box held out to the viewer.'}/>
      {state==='poster' && <img className="recipe-film-poster" src={poster} alt={packName+' package'} loading="lazy"/>}
      {state!=='poster' && <button type="button" onClick={()=>control.current()}>{state==='finished'?'Replay film':state==='paused'?'Play film':'Pause film'}</button>}
    </div>
    {!gravyPack && !/champion/i.test(recipe) && <small>CHAMPION packaging preview</small>}
  </section>;
}
