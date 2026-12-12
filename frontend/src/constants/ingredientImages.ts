// Keyword -> photographed ingredient cutout, used to illustrate a product's
// real ingredient list. Only ingredients we've actually photographed get an
// image; unmatched ones (e.g. "Essential Mineral Blend") are skipped by callers.
const INGREDIENT_IMAGE_MAP: Array<{ keywords: string[]; image: string }> = [
  { keywords: ['chicken'], image: '/images/ingredients/chicken.webp' },
  { keywords: ['lamb'], image: '/images/ingredients/lamb.webp' },
  { keywords: ['beef'], image: '/images/ingredients/beef.webp' },
  { keywords: ['sardine'], image: '/images/ingredients/sardine.webp' },
  { keywords: ['quail'], image: '/images/ingredients/quail.webp' },
  { keywords: ['egg'], image: '/images/ingredients/eggs.webp' },
  { keywords: ['moringa'], image: '/images/ingredients/moringa.webp' },
  { keywords: ['jamun'], image: '/images/ingredients/jamun.webp' },
  { keywords: ['sweet potato'], image: '/images/ingredients/sweet_potato.webp' },
  { keywords: ['pumpkin'], image: '/images/ingredients/pumpkin.webp' },
  { keywords: ['carrot'], image: '/images/ingredients/carrot.webp' },
  { keywords: ['chickpea'], image: '/images/ingredients/chickpea.webp' },
  { keywords: ['beetroot', 'beet root'], image: '/images/ingredients/beetroot.webp' },
  { keywords: ['bean'], image: '/images/ingredients/green_beans.webp' },
];

export function matchIngredientImage(ingredientName: string): string | null {
  const lower = ingredientName.toLowerCase();
  for (const entry of INGREDIENT_IMAGE_MAP) {
    if (entry.keywords.some((kw) => lower.includes(kw))) {
      return entry.image;
    }
  }
  return null;
}
