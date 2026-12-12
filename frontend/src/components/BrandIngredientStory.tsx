import { useEffect, useRef, useState } from 'react';
import { ALL_INGREDIENTS } from '../constants/allIngredients';
import './packReveal.css';
import { PackIngredients } from './PackIngredients';

export function BrandIngredientStory() {
  const track = useRef<HTMLElement>(null);
  const packOrigin = useRef<HTMLSpanElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const progress = useRef<HTMLDivElement>(null);
  const [mode,setMode] = useState<'loading'|'ready'|'still'>('loading');

  useEffect(() => {
    const section = track.current!, host = stage.current!;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const device = navigator as Navigator & {deviceMemory?: number; connection?: {saveData?: boolean}};
    const lightweight = device.connection?.saveData === true ||
      (device.deviceMemory ?? Infinity) <= 2 || (device.hardwareConcurrency || Infinity) <= 2;
    if (lightweight) {
      setMode('still');
      return;
    }
    const controller = new AbortController();
    let scene: Awaited<ReturnType<typeof import('./packScene').createPackScene>> | undefined;
    let visible = false, started = false, frame = 0;
    function render() {
      frame = 0;
      if (!scene || !visible || motion.matches) return;
      const sticky = host.parentElement!;
      const top = parseFloat(getComputedStyle(sticky).top);
      const distance = section.offsetHeight-sticky.offsetHeight;
      const p = Math.max(0,Math.min(1,(top-section.getBoundingClientRect().top)/Math.max(1,distance)));
      scene.draw(p);
      section.parentElement!.style.setProperty('--mini-pack-opacity',String(Math.min(1,Math.max(0,(p-.78)/.14))));
      section.style.setProperty('--hint-opacity',String(Math.max(0,1-p*7)));
      progress.current!.style.transform = `scaleX(${p})`;
    }
    function schedule() {
      if (visible && !frame) frame = requestAnimationFrame(render);
    }
    async function start() {
      if (motion.matches) { setMode('still'); return; }
      if (started) {
        if (scene) { setMode('ready'); schedule(); }
        return;
      }
      started=true;
      try {
        const module = await import('./packScene');
        if (controller.signal.aborted) return;
        const result = await module.createPackScene(host,Array.from(labels.current!.children) as HTMLElement[],controller.signal);
        if (controller.signal.aborted) {result.dispose();return;}
        scene=result;
        setMode(motion.matches ? 'still' : 'ready');
        schedule();
      } catch {
        if (!controller.signal.aborted) setMode('still');
      }
    }
    const observer = new IntersectionObserver(([entry])=>{
      visible = entry.isIntersecting;
      if (visible) {void start();schedule();}
    },{rootMargin:'160px'});
    observer.observe(section);
    function contextLost() {
      cancelAnimationFrame(frame);
      scene?.dispose();
      scene = undefined;
      setMode('still');
    }
    host.addEventListener('webglcontextlost', contextLost, true);
    const resize = new ResizeObserver(schedule);
    resize.observe(host); resize.observe(section);
    window.addEventListener('scroll',schedule,{passive:true});
    motion.addEventListener('change',start);
    if (motion.matches) setMode('still');
    return ()=>{
      host.removeEventListener('webglcontextlost', contextLost, true);
      controller.abort(); observer.disconnect(); resize.disconnect();
      window.removeEventListener('scroll',schedule); motion.removeEventListener('change',start);
      cancelAnimationFrame(frame); scene?.dispose();
    };
  },[]);

  return <div className="pack-journey" data-mode={mode}><section ref={track} aria-label="Inside the pack" className="pack-story bg-paper" data-mode={mode}>
    <div className="pack-stage">
      <div className="pack-copy">
        <img className="pack-wordmark" src="/images/pack-reveal/wordmark.webp" width="4000" height="1057" alt="Hearth & Hound"/>
        <h2>Inside<br/><em>the pack.</em></h2>
        <p>Explore the 14 whole-food ingredients we use across our recipes.</p>
        <span className="pack-origin" ref={packOrigin} aria-hidden="true"/>
        {mode === 'still' && <a className="pack-static-link" href="#pack-picker-heading">
          <img src="/images/pack-reveal/pouch-print.webp" alt="" width="25" height="42"/>View pack details ↓
        </a>}
        {mode !== 'still' && <span className="pack-guide">↓ &nbsp; Scroll to open</span>}
      </div>
      <div className="pack-canvas" ref={stage} aria-hidden="true"/>
      <div className="pack-labels" ref={labels}>{ALL_INGREDIENTS.map(({name})=><span key={name}>{name}</span>)}</div>
      {mode === 'still' && <ul className="pack-static">{ALL_INGREDIENTS.map(({name,image})=>
        <li key={name}><img loading="lazy" decoding="async" src={image.replace('/images/ingredients/', '/images/pack-reveal/thumbnails/')} alt=""/>{name}</li>)}</ul>}
      <a className="pack-skip" href="#product-ledger-heading">Browse recipes <span aria-hidden="true">↘</span></a>
      <div className="pack-progress" aria-hidden="true"><div ref={progress}/></div>
    </div>
  </section>
    <PackIngredients origin={packOrigin} staticView={mode==='still'}/>
  </div>;
}
