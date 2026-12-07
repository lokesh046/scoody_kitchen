import { useLayoutEffect, useRef } from 'react';
import { animate, useMotionValue, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight, PawPrint } from 'lucide-react';
import type { PetResponse } from '../../api/pets';

function offsetFromCenter(distance: number, count: number) {
  const offset = ((distance % count) + count) % count;
  return offset > count / 2 ? offset - count : offset;
}

export function PetCardFan({ pets, index, onSelect }: {
  pets: PetResponse[];
  index: number;
  onSelect: (id: number) => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const position = useMotionValue(index);
  const reduced = useReducedMotion();
  const drag = useRef<{ id: number; x: number; start: number; lastX: number; time: number; velocity: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const count = pets.length;

  function settle(target: number) {
    if (reduced) position.jump(target);
    else void animate(position, target, { type: 'spring', stiffness: 190, damping: 24 });
  }

  function choose(target: number) {
    const rounded = Math.round(target);
    const selected = ((rounded % count) + count) % count;
    onSelect(pets[selected].id);
    settle(rounded);
  }

  useLayoutEffect(() => {
    const el = stage.current!;
    const paint = () => {
      const width = el.clientWidth;
      const gap = Math.min(24, Math.max(12, width * .04));
      const card = count === 1 ? Math.min(230, width * .66) : Math.min(230, (width - gap * 2 - 18) / 3.12);
      const pitch = card * 1.04 + gap;
      const height = card * 1.1;
      el.style.height = (height + card * .18 + 24) + 'px';
      Array.from(el.children).forEach((node, i) => {
        const button = node as HTMLButtonElement;
        const o = offsetFromCenter(i - position.get(), count);
        const distance = Math.abs(o);
        const scale = 1 - Math.min(distance, 3) * .085;
        button.style.width = card + 'px';
        button.style.height = height + 'px';
        button.style.transform = `translate(-50%, -50%) translate(${o * pitch}px, ${Math.pow(distance, 1.35) * card * .07}px) rotate(${Math.sign(o) * Math.min(distance, 2.6) * 7.5}deg) scale(${scale})`;
        button.style.zIndex = String(100 - Math.round(distance * 10));
        button.style.opacity = String(Math.max(0, Math.min(1, (1.5 - distance) * 2)));
        button.style.visibility = distance >= 1.5 ? 'hidden' : 'visible';
      });
    };
    paint();
    const resize = new ResizeObserver(paint);
    resize.observe(el);
    const unsubscribe = position.on('change', paint);
    return () => { resize.disconnect(); unsubscribe(); };
  }, [count, position]);

  useLayoutEffect(() => {
    const current = position.get();
    const target = current + offsetFromCenter(index - current, count);
    if (reduced) { position.jump(target); return; }
    const animation = animate(position, target, { type: 'spring', stiffness: 190, damping: 24 });
    return () => animation.stop();
  }, [count, index, position, reduced]);

  return <>
    <div ref={stage} className="pet-card-fan" role="region" aria-label="Select a pet" tabIndex={count > 1 ? 0 : undefined}
      onKeyDown={e => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); choose(index + (e.key === 'ArrowLeft' ? -1 : 1)); }
      }}
      onPointerDown={e => {
        if (e.button !== 0 || count < 2) return;
        position.stop();
        suppressClick.current = false;
        drag.current = { id: e.pointerId, x: e.clientX, start: position.get(), lastX: e.clientX, time: e.timeStamp, velocity: 0, moved: false };
        if (e.target instanceof Element) e.target.setPointerCapture(e.pointerId);
      }}
      onPointerMove={e => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        const dx = e.clientX - d.x;
        if (!d.moved && Math.abs(dx) < 6) return;
        d.moved = true;
        const width = stage.current!.children[0].clientWidth;
        const dt = Math.max(1, e.timeStamp - d.time);
        d.velocity = .7 * d.velocity + .3 * (d.lastX - e.clientX) / width * 1000 / dt;
        d.time = e.timeStamp;
        d.lastX = e.clientX;
        position.set(d.start - dx / width);
      }}
      onPointerCancel={() => { drag.current = null; settle(index); }}
      onPointerUp={e => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        drag.current = null;
        suppressClick.current = d.moved;
        if (d.moved) {
          const momentum = e.timeStamp - d.time < 100 ? Math.max(-1, Math.min(1, d.velocity * .22)) : 0;
          choose(position.get() + momentum);
        }
      }}>
      {pets.map((pet, i) => <button key={pet.id} type="button" className="pet-fan-photo" tabIndex={i === index ? 0 : -1}
        aria-label={`Select ${pet.name}`} aria-pressed={i === index} onClick={e => {
          if (!suppressClick.current || e.detail === 0) choose(position.get() + offsetFromCenter(i - position.get(), count));
        }}>
        {pet.profile_image_url ? <img src={pet.profile_image_url} alt="" draggable={false} /> :
          <span className="grid h-full place-content-center justify-items-center gap-2 rounded-sm bg-paper px-2 font-display font-bold text-ink"><PawPrint className="size-7 text-turmeric" />{pet.name}</span>}
      </button>)}
    </div>
    {count > 1 && <div className="flex items-center justify-center gap-4">
      <button type="button" aria-label="Previous pet" className="pet-fan-arrow" onClick={() => choose(index - 1)}><ChevronLeft size={18}/></button>
      <span className="font-mono text-sm font-bold" aria-live="polite">{index + 1} of {count} · {pets[index].name}</span>
      <button type="button" aria-label="Next pet" className="pet-fan-arrow" onClick={() => choose(index + 1)}><ChevronRight size={18}/></button>
    </div>}
  </>;
}
