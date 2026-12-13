import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

// Keep the panel text in print order. The second design only includes a front panel.
const packs = [
  {
    name: 'CHAMPION', preview: 'champion', weight: '5 kg', image: '/images/pack-reveal/pouch-print.webp',
    heading: 'Ingredients',
    ingredients: 'Dried chicken, white rice, brown rice, chicken fat, Fresh Chicken, chicken gravy, peas, dried beet pulp, salmon oil, minerals, flax seed, dried chicory (a natural source of FOS and inulin), yeast cell walls (a natural source of MOS and beta-glucans), glucosamine hydrochloride, methylsulfonylmethane, chondroitin sulphate, dried herbs (Yucca schidigera, rose hip, baobab, Echinacea, Arctium, seaweed, marigold).',
    photos: [{name: 'Fresh Chicken', file: 'chicken'}],
  },
  {
    name: 'Chicken, Sardine & Vegetables', preview: 'csv', weight: '300 g', image: '/images/pack-reveal/chicken-sardine-vegetables.webp',
    heading: 'Featured on the front label',
    ingredients: 'Bone-in chicken, sardine and vegetables.',
    photos: [{name: 'Sardine', file: 'sardine'}],
  },
];

export function PackIngredients({origin, staticView}: {origin: RefObject<HTMLSpanElement>; staticView: boolean}) {
  const dock = useRef<HTMLDivElement>(null);
  const front = useRef<HTMLDivElement>(null);
  const [selected,setSelected] = useState(0);
  const pack = packs[selected];
  const surface = useRef<HTMLDivElement>(null);
  const docking = useRef(0);
  useEffect(()=>{
    if (staticView) return;
    const host = surface.current!;
    const controller = new AbortController();
    let scene: Awaited<ReturnType<typeof import('./packScene').createPackScene>> | undefined;
    let visible = false, started = false, frame = 0, previous = 0, phase = 0;
    function render(time: number) {
      frame = 0;
      if (!scene || !visible || document.hidden) return;
      const delta = previous ? Math.min(time-previous,64) : 0;
      previous = time;
      // Ease into the turn as the pouch arrives, keeping its front readable.
      phase += delta * .00072 * docking.current;
      scene.drawPreview(-.21 + .54*Math.sin(phase));
      host.dataset.ready = 'true';
      if (docking.current > 0) frame = requestAnimationFrame(render);
    }
    function schedule() {
      if (scene && visible && !document.hidden && !frame) frame = requestAnimationFrame(render);
    }
    async function start() {
      started = true;
      try {
        const {createPackScene} = await import('./packScene');
        if (controller.signal.aborted) return;
        const result = await createPackScene(host,[],controller.signal,pack.image);
        if (controller.signal.aborted) { result.dispose(); return; }
        scene = result;
        schedule();
      } catch { /* The rendered still remains visible when WebGL is unavailable. */ }
    }
    function visibility() {
      previous = 0;
      schedule();
    }
    const observer = new IntersectionObserver(([entry])=>{
      visible = entry.isIntersecting;
      previous = 0;
      if (visible && !started) void start();
      schedule();
    });
    observer.observe(host);
    function lost() {
      delete host.dataset.ready;
      cancelAnimationFrame(frame);
      scene?.dispose(); scene = undefined;
    }
    host.addEventListener('webglcontextlost',lost,true);
    window.addEventListener('scroll',schedule,{passive:true});
    const resize = new ResizeObserver(schedule);
    resize.observe(host);
    document.addEventListener('visibilitychange',visibility);
    return ()=>{
      controller.abort(); observer.disconnect(); resize.disconnect();
      window.removeEventListener('scroll',schedule);
      document.removeEventListener('visibilitychange',visibility);
      host.removeEventListener('webglcontextlost',lost,true);
      cancelAnimationFrame(frame); scene?.dispose(); delete host.dataset.ready;
    };
  },[pack.image,staticView]);
  useLayoutEffect(()=>{
    const slot = dock.current!, image = front.current!, marker = origin.current!;
    const story = marker.closest('section')!;
    let frame = 0;
    function positionPack() {
      frame = 0;
      const target = slot.getBoundingClientRect();
      if (staticView) {
        image.style.transform = '';
        image.style.opacity = '1';
        return;
      }
      const viewport = window.innerHeight;
      const storyBottom = story.getBoundingClientRect().bottom;
      const start = marker.getBoundingClientRect();
      // Keep the small pouch at its pinned position as the reveal leaves.
      // The destination then catches up with it in the selector's clear side column.
      const pinnedY = start.top + Math.max(0,viewport-storyBottom);
      const travel = Math.max(1,target.top-storyBottom + viewport*.58);
      const amount = Math.min(1, Math.max(0,(viewport-storyBottom)/travel));

      const blend = amount*amount*(3-2*amount);
      docking.current = blend;
      const scale = start.height/slot.offsetHeight;
      const x = (start.left+start.width/2-target.left-target.width/2)*(1-blend);
      const y = (pinnedY-target.top)*(1-blend);
      image.style.transform = `translate3d(${x}px,${y}px,0) scale(${scale+(1-scale)*blend})`;
      image.style.opacity = amount>0 ? '1' : 'var(--mini-pack-opacity,0)';
    }
    function schedule() { if (!frame) frame=requestAnimationFrame(positionPack); }
    positionPack();
    const resize = new ResizeObserver(schedule);
    resize.observe(slot); resize.observe(story); resize.observe(marker);
    window.addEventListener('scroll',schedule,{passive:true});
    window.addEventListener('resize',schedule);
    return ()=>{
      cancelAnimationFrame(frame); resize.disconnect();
      window.removeEventListener('scroll',schedule); window.removeEventListener('resize',schedule);
    };
  },[origin,staticView]);
  return <section className="pack-picker bg-paper" aria-labelledby="pack-picker-heading">
    <div className="pack-dock" ref={dock}>
      <div className="pack-detail-front" ref={front} role="img" aria-label={pack.name+' '+pack.weight+' pouch'}>
        <img src={'/images/pack-reveal/'+pack.preview+'-still.webp'} alt=""/>
        <div className="pack-turn-surface" ref={surface} aria-hidden="true"/>
      </div>
    </div>
    <h2 id="pack-picker-heading">Choose a pack</h2>
    <div className="pack-options" role="group" aria-label="Available packs">
      {packs.map((item,i)=><button type="button" key={item.name} aria-pressed={i===selected}
        aria-controls="pack-ingredient-detail" onClick={()=>setSelected(i)}>
        <img loading="lazy" src={item.image} alt=""/>
        <span>{item.name}<small>{item.weight}</small></span>
      </button>)}
    </div>
    <div id="pack-ingredient-detail" aria-live="polite">
      <div key={pack.name} className="pack-detail">
        <div>
          <h3>{pack.name}</h3>
          <span className="pack-detail-weight">{pack.weight}</span>
          <h4>{pack.heading}</h4>
          <p>{pack.ingredients}</p>
          {pack.photos.map(photo=><figure key={photo.file}>
            <img loading="lazy" src={'/images/pack-reveal/thumbnails/'+photo.file+'.webp'} alt=""/>
            <figcaption>{photo.name}</figcaption>
          </figure>)}
        </div>
      </div>
    </div>
  </section>;
}
