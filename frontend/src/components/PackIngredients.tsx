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
  const front = useRef<HTMLImageElement>(null);
  const [selected,setSelected] = useState(0);
  const pack = packs[selected];
  const [inView, setInView] = useState(false);
  useEffect(()=>{
    const observer = new IntersectionObserver(([entry])=>setInView(entry.isIntersecting),{rootMargin:'80px'});
    observer.observe(dock.current!);
    return ()=>observer.disconnect();
  },[]);
  const preview = '/images/pack-reveal/'+pack.preview+(inView && !staticView ? '-turn.webp' : '-still.webp');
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
      <img className="pack-detail-front" ref={front} src={preview} alt={pack.name+' '+pack.weight+' pouch'}/>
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
