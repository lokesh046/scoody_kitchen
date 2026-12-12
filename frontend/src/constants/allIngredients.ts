// The full photographed ingredient set, independent of any single product's
// ingredient ledger -- used for the brand-wide "what goes into Hearth & One"
// scroll story, which shows every real ingredient we've shot, not just one
// recipe's subset.
export interface BrandIngredient {
  name: string;
  image: string;
}

export const ALL_INGREDIENTS: BrandIngredient[] = [
  { name: 'Chicken', image: '/images/ingredients/chicken.webp' },
  { name: 'Lamb', image: '/images/ingredients/lamb.webp' },
  { name: 'Beef', image: '/images/ingredients/beef.webp' },
  { name: 'Sardine', image: '/images/ingredients/sardine.webp' },
  { name: 'Quail', image: '/images/ingredients/quail.webp' },
  { name: 'Eggs', image: '/images/ingredients/eggs.webp' },
  { name: 'Moringa Leaves', image: '/images/ingredients/moringa.webp' },
  { name: 'Jamun Fruit', image: '/images/ingredients/jamun.webp' },
  { name: 'Sweet Potato', image: '/images/ingredients/sweet_potato.webp' },
  { name: 'Pumpkin', image: '/images/ingredients/pumpkin.webp' },
  { name: 'Carrot', image: '/images/ingredients/carrot.webp' },
  { name: 'Chickpea', image: '/images/ingredients/chickpea.webp' },
  { name: 'Beetroot', image: '/images/ingredients/beetroot.webp' },
  { name: 'Green Beans', image: '/images/ingredients/green_beans.webp' },
];
