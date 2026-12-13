import { motion, useReducedMotion } from 'framer-motion';
import { matchIngredientImage } from '../constants/ingredientImages';
import type { Ingredient } from '../types/product';
import './recipeIngredientGrid.css';
import { RecipePackingStory } from './RecipePackingStory';

export function RecipeIngredientGrid({ ingredients, recipe }: { ingredients: Ingredient[]; recipe: string }) {
  const reducedMotion = useReducedMotion();
  return (
    <>
    <RecipePackingStory recipe={recipe} ingredients={ingredients}/>
    <section className="recipe-ingredients bg-paper text-ink" aria-labelledby="recipe-ingredients-heading">
      <header>
        <h2 id="recipe-ingredients-heading">Inside <em>this recipe.</em></h2>
        <p className="font-body">{recipe}</p>
      </header>
      <ul className="recipe-ingredients-grid">
        {ingredients.map(({ name, percentage }, index) => {
          const image = matchIngredientImage(name)?.replace('/ingredients/', '/pack-reveal/thumbnails/');
          return (
            <motion.li key={index} className="font-body"
              initial={reducedMotion ? false : { opacity: 0, y: 32, x: index % 2 ? 14 : -14, scale: .92 }}
              whileInView={{ opacity: 1, y: 0, x: 0, scale: 1 }}
              viewport={{ once: true, amount: .15 }}
              transition={{ duration: reducedMotion ? 0 : .55, delay: reducedMotion ? 0 : (index % 3) * .045, ease: [.22, 1, .36, 1] }}>
              {image
                ? <img src={image} loading="lazy" decoding="async" alt=""/>
                : <span className="ingredient-share">{percentage}%</span>}
              <strong>{name}</strong>
              {image && <small>{percentage}%</small>}
            </motion.li>
          );
        })}
      </ul>
    </section>
    </>
  );
}
