import { motion, useReducedMotion } from 'framer-motion';
import { matchIngredientImage } from '../constants/ingredientImages';
import type { Ingredient } from '../types/product';

// Each ingredient "stamps" into a running notebook/vet-ledger entry as it
// scrolls into view, then its percentage line fills in -- distinct from the
// shop page's 3D pouch reveal, built for the per-product accordion context.
export function IngredientLedgerReveal({ ingredients, recipe }: { ingredients: Ingredient[]; recipe: string }) {
  const reducedMotion = useReducedMotion();

  return (
    <section className="w-full bg-paper py-14" aria-labelledby="ingredient-ledger-reveal-heading">
      <div className="max-w-3xl mx-auto px-4 md:px-8">
        <header className="text-center mb-10">
          <span className="font-body text-[11px] uppercase tracking-widest text-paprika font-bold">
            Inside This Recipe
          </span>
          <h2 id="ingredient-ledger-reveal-heading" className="font-display font-black text-2xl md:text-3xl text-ink mt-1">
            {recipe}
          </h2>
          <div className="w-14 h-[3px] bg-turmeric mx-auto mt-3 rounded-full" />
        </header>

        <div className="relative pl-9 md:pl-11">
          {/* Notebook spine */}
          <div className="absolute left-2.5 md:left-3.5 top-1 bottom-1 border-l border-dashed border-cardboard opacity-60" />

          <ul className="space-y-8">
            {ingredients.map((ing, index) => {
              const image = matchIngredientImage(ing.name);
              const rotate = index % 2 === 0 ? -4 : 3;
              return (
                <motion.li
                  key={index}
                  className="flex items-center gap-4 relative"
                  initial={reducedMotion ? false : { opacity: 0, x: -14 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, amount: 0.4 }}
                  transition={{ duration: reducedMotion ? 0 : 0.4, delay: reducedMotion ? 0 : index * 0.08 }}
                >
                  {/* Stamp dot on the spine */}
                  <span className="absolute -left-[26px] md:-left-[30px] top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-turmeric border-2 border-paper shadow-sm" />

                  {/* Stamp photo/badge */}
                  <motion.div
                    className="shrink-0 w-16 h-16 md:w-20 md:h-20 rounded-full border-2 border-dashed border-paprika border-opacity-50 bg-paperLight flex items-center justify-center overflow-hidden shadow-sm"
                    initial={reducedMotion ? false : { scale: 0.3, opacity: 0, rotate: rotate * 3 }}
                    whileInView={{ scale: 1, opacity: 1, rotate }}
                    viewport={{ once: true, amount: 0.4 }}
                    transition={
                      reducedMotion
                        ? { duration: 0 }
                        : { delay: index * 0.08 + 0.05, type: 'spring', stiffness: 220, damping: 14 }
                    }
                  >
                    {image ? (
                      <img src={image} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" />
                    ) : (
                      <span className="font-mono text-sm font-bold text-paprika">{ing.percentage}%</span>
                    )}
                  </motion.div>

                  {/* Name + fill-in percentage line */}
                  <div className="flex-grow min-w-0">
                    <strong className="font-body font-bold text-sm md:text-base text-ink block truncate">{ing.name}</strong>
                    <div className="flex items-center gap-2 mt-1.5">
                      <div className="flex-grow h-[3px] bg-cardboard bg-opacity-30 rounded-full overflow-hidden">
                        <motion.div
                          className="h-full bg-herb rounded-full"
                          initial={reducedMotion ? false : { width: '0%' }}
                          whileInView={{ width: `${ing.percentage}%` }}
                          viewport={{ once: true, amount: 0.4 }}
                          transition={{ duration: reducedMotion ? 0 : 0.6, delay: reducedMotion ? 0 : index * 0.08 + 0.2, ease: [0.22, 1, 0.36, 1] }}
                        />
                      </div>
                      <span className="font-mono text-xs font-bold text-ink shrink-0">{ing.percentage}%</span>
                    </div>
                  </div>
                </motion.li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
