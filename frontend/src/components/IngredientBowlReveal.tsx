import React, { useMemo, useRef } from 'react';
import { motion, useScroll, useTransform, useMotionTemplate } from 'framer-motion';
import type { Ingredient } from '../types/product';
import { matchIngredientImage } from '../constants/ingredientImages';

interface IngredientBowlRevealProps {
  ingredients: Ingredient[];
}

interface MatchedIngredient extends Ingredient {
  image: string;
}

// One ingredient's fly-in-and-settle animation, scrubbed by the shared
// scrollYProgress of the whole stage. Each ingredient gets its own slice of
// the 0-1 timeline so they arrive one at a time as the user scrolls.
const IngredientPiece: React.FC<{
  ingredient: MatchedIngredient;
  index: number;
  total: number;
  scrollYProgress: ReturnType<typeof useScroll>['scrollYProgress'];
}> = ({ ingredient, index, total, scrollYProgress }) => {
  const segmentStart = index / total;
  const segmentEnd = segmentStart + 0.75 / total;

  // Ring slot this ingredient settles into, arranged clockwise from the top.
  const angle = (index / total) * Math.PI * 2 - Math.PI / 2;
  const ringRadiusVw = 26;
  const ringRadiusVh = 24;
  const finalX = Math.cos(angle) * ringRadiusVw;
  const finalY = Math.sin(angle) * ringRadiusVh;
  // Starting position: far outside the viewport, along the same angle.
  const startX = Math.cos(angle) * ringRadiusVw * 3.2;
  const startY = Math.sin(angle) * ringRadiusVh * 3.2;

  const x = useTransform(scrollYProgress, [segmentStart, segmentEnd], [startX, finalX]);
  const y = useTransform(scrollYProgress, [segmentStart, segmentEnd], [startY, finalY]);
  const rotate = useTransform(scrollYProgress, [segmentStart, segmentEnd], [index % 2 === 0 ? -30 : 30, 0]);
  const scale = useTransform(scrollYProgress, [segmentStart, segmentEnd], [0.4, 1]);
  const opacity = useTransform(scale, [0.4, 1], [0, 1]);

  const xVw = useMotionTemplate`calc(${x}vw - 50%)`;
  const yVh = useMotionTemplate`calc(${y}vh - 50%)`;

  return (
    <motion.div
      className="absolute left-1/2 top-1/2 flex flex-col items-center"
      style={{ x: xVw, y: yVh, rotate, scale, opacity }}
    >
      <div className="w-16 h-16 md:w-24 md:h-24 rounded-full bg-paperLight border border-cardboard shadow-md flex items-center justify-center p-2 overflow-hidden">
        <img src={ingredient.image} alt={ingredient.name} className="w-full h-full object-contain" />
      </div>
      <span className="mt-2 font-body text-[10px] md:text-xs font-bold text-ink bg-paperLight bg-opacity-80 px-2 py-0.5 rounded-sm text-center max-w-[110px] leading-tight">
        {ingredient.name}
      </span>
    </motion.div>
  );
};

export const IngredientBowlReveal: React.FC<IngredientBowlRevealProps> = ({ ingredients }) => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end end'],
  });

  const matched: MatchedIngredient[] = useMemo(
    () =>
      ingredients
        .map((ing) => {
          const image = matchIngredientImage(ing.name);
          return image ? { ...ing, image } : null;
        })
        .filter((v): v is MatchedIngredient => v !== null),
    [ingredients]
  );

  const badgeOpacity = useTransform(scrollYProgress, [0.82, 0.96], [0, 1]);
  const badgeScale = useTransform(scrollYProgress, [0.82, 0.96], [0.7, 1]);
  const hintOpacity = useTransform(scrollYProgress, [0, 0.08], [1, 0]);

  // Needs at least a handful of real ingredients to feel like a build-up,
  // not a token gesture -- skip entirely for sparsely-matched products.
  if (matched.length < 3) {
    return null;
  }

  const stageHeightVh = Math.max(220, (matched.length + 1) * 90);

  return (
    <section
      ref={sectionRef}
      style={{ height: `${stageHeightVh}vh` }}
      className="relative mt-16"
    >
      <div className="sticky top-[88px] h-[calc(100vh-88px)] w-full overflow-hidden flex items-center justify-center bg-paper">
        {/* Section heading */}
        <div className="absolute top-6 left-1/2 -translate-x-1/2 text-center px-4 z-20">
          <span className="font-body text-[11px] uppercase font-bold text-paprika tracking-wide block mb-1">
            Every Ingredient, Traceable
          </span>
          <h3 className="font-display font-black text-xl md:text-2xl text-ink">
            What's Actually In The Bowl
          </h3>
        </div>

        {/* Scroll hint, fades on first movement */}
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
            <span className="bg-herb text-paperLight font-body text-[10px] md:text-xs font-bold uppercase tracking-wide px-3 py-1 rounded-sm shadow-sm">
              100% Whole-Food Recipe
            </span>
          </motion.div>
        </div>

        {/* Flying ingredients */}
        {matched.map((ing, idx) => (
          <IngredientPiece
            key={ing.name}
            ingredient={ing}
            index={idx}
            total={matched.length}
            scrollYProgress={scrollYProgress}
          />
        ))}
      </div>
    </section>
  );
};
