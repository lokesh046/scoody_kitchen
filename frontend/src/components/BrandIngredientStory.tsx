import React, { useRef } from 'react';
import { motion, useScroll, useTransform, useMotionTemplate } from 'framer-motion';
import { ALL_INGREDIENTS, type BrandIngredient } from '../constants/allIngredients';

// Golden-angle distribution gives a natural, non-gridded scatter without
// randomness drifting between renders (needs to stay deterministic for SSR
// and for repeat visits to feel identical, not jittery).
const GOLDEN_ANGLE = 137.50776;

const SIZE_CLASSES = [
  'w-16 h-16 md:w-20 md:h-20',
  'w-20 h-20 md:w-28 md:h-28',
  'w-14 h-14 md:w-16 md:h-16',
];

interface PieceProps {
  ingredient: BrandIngredient;
  index: number;
  total: number;
  scrollYProgress: ReturnType<typeof useScroll>['scrollYProgress'];
}

const IngredientPiece: React.FC<PieceProps> = ({ ingredient, index, total, scrollYProgress }) => {
  // Arrivals are staggered but overlapping (a "flurry" rather than strict
  // one-at-a-time), compressed into the first 75% of scroll so the last 25%
  // is reserved for everything to sit settled together with the badge.
  const segmentStart = (index / total) * 0.75;
  const segmentEnd = Math.min(1, segmentStart + 0.22);

  const angle = (index * GOLDEN_ANGLE * Math.PI) / 180;
  // Deterministic jitter per item so the ring isn't perfectly even.
  const jitter = ((index * 7919) % 100) / 100;
  const radiusVw = 16 + jitter * 20;
  const radiusVh = 14 + ((index * 5281) % 100) / 100 * 18;

  const finalX = Math.cos(angle) * radiusVw;
  const finalY = Math.sin(angle) * radiusVh;
  const startX = Math.cos(angle) * radiusVw * 4.5;
  const startY = Math.sin(angle) * radiusVh * 4.5;

  const x = useTransform(scrollYProgress, [segmentStart, segmentEnd], [startX, finalX]);
  const y = useTransform(scrollYProgress, [segmentStart, segmentEnd], [startY, finalY]);
  const rotate = useTransform(
    scrollYProgress,
    [segmentStart, segmentEnd],
    [index % 2 === 0 ? -40 : 40, (jitter - 0.5) * 16]
  );
  const scale = useTransform(scrollYProgress, [segmentStart, segmentEnd], [0.35, 1]);
  const opacity = useTransform(scale, [0.35, 1], [0, 1]);

  const xVw = useMotionTemplate`calc(${x}vw - 50%)`;
  const yVh = useMotionTemplate`calc(${y}vh - 50%)`;

  const sizeClass = SIZE_CLASSES[index % SIZE_CLASSES.length];

  return (
    <motion.div
      className="absolute left-1/2 top-1/2 flex flex-col items-center"
      style={{ x: xVw, y: yVh, rotate, scale, opacity }}
    >
      <div className={`${sizeClass} rounded-full bg-paperLight border border-cardboard shadow-md flex items-center justify-center p-2 overflow-hidden`}>
        <img src={ingredient.image} alt={ingredient.name} className="w-full h-full object-contain" />
      </div>
      <span className="mt-1.5 font-body text-[9px] md:text-[10px] font-bold text-ink bg-paperLight bg-opacity-80 px-1.5 py-0.5 rounded-sm text-center leading-tight whitespace-nowrap">
        {ingredient.name}
      </span>
    </motion.div>
  );
};

export const BrandIngredientStory: React.FC = () => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end end'],
  });

  const badgeOpacity = useTransform(scrollYProgress, [0.86, 0.98], [0, 1]);
  const badgeScale = useTransform(scrollYProgress, [0.86, 0.98], [0.7, 1]);
  const hintOpacity = useTransform(scrollYProgress, [0, 0.06], [1, 0]);
  const headingOpacity = useTransform(scrollYProgress, [0, 0.3], [1, 0.5]);

  const stageHeightVh = 620;

  return (
    <section ref={sectionRef} style={{ height: `${stageHeightVh}vh` }} className="relative">
      <div className="sticky top-[88px] h-[calc(100vh-88px)] w-full overflow-hidden flex items-center justify-center bg-paper">
        <motion.div style={{ opacity: headingOpacity }} className="absolute top-6 left-1/2 -translate-x-1/2 text-center px-4 z-20">
          <span className="font-body text-[11px] uppercase font-bold text-paprika tracking-wide block mb-1">
            Nothing Hidden, Nothing Filler
          </span>
          <h3 className="font-display font-black text-xl md:text-2xl text-ink">
            Every Ingredient We Actually Use
          </h3>
        </motion.div>

        <motion.div
          style={{ opacity: hintOpacity }}
          className="absolute bottom-10 left-1/2 -translate-x-1/2 font-body text-[11px] text-ink opacity-60 z-20"
        >
          Keep scrolling &darr;
        </motion.div>

        {/* Center bowl */}
        <div className="relative z-10 flex items-center justify-center">
          <svg width="180" height="110" viewBox="0 0 180 110" className="drop-shadow-md">
            <ellipse cx="90" cy="100" rx="70" ry="8" fill="#362820" opacity="0.08" />
            <path
              d="M 15 40 Q 15 95 90 95 Q 165 95 165 40 Z"
              fill="#EBE0D0"
              stroke="#362820"
              strokeOpacity="0.25"
              strokeWidth="2"
            />
            <ellipse cx="90" cy="40" rx="75" ry="14" fill="#F9F6F0" stroke="#362820" strokeOpacity="0.3" strokeWidth="2" />
          </svg>

          <motion.div
            style={{ opacity: badgeOpacity, scale: badgeScale }}
            className="absolute inset-x-0 bottom-3 flex justify-center"
          >
            <span className="bg-herb text-paperLight font-body text-[10px] md:text-xs font-bold uppercase tracking-wide px-3 py-1 rounded-sm shadow-sm whitespace-nowrap">
              {ALL_INGREDIENTS.length} Whole-Food Ingredients, Zero Fillers
            </span>
          </motion.div>
        </div>

        {ALL_INGREDIENTS.map((ing, idx) => (
          <IngredientPiece
            key={ing.name}
            ingredient={ing}
            index={idx}
            total={ALL_INGREDIENTS.length}
            scrollYProgress={scrollYProgress}
          />
        ))}
      </div>
    </section>
  );
};
