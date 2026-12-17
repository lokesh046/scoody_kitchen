import { useQuery } from '@tanstack/react-query';
import { PawPrint } from 'lucide-react';
import { fetchActiveBanners } from '../api/banners';
import { fetchProducts } from '../api/products';
import { getOptimizedImageUrl, IMAGE_WIDTH } from '../utils/cloudinaryImage';
import TumbleDeckShowcase from './TumbleDeckShowcase';

const FALLBACK_TITLE = 'Every Recipe, One Honest Bowl';
const FALLBACK_SUBTITLE =
  "Scroll, drag or click the stack to flip through what's actually in the kitchen right now -- real packs, real ingredients, nothing staged.";

// Admin-managed showcase above the category menu: editable heading/text on
// the left (banner placement "shop_category_showcase" -- title/subtitle
// only, the banner's own image isn't shown here), a scroll-driven tumbling
// stack of real recipe photos on the right.
export function ShopCategoryShowcase() {
  const { data: banners, isLoading: bannersLoading } = useQuery({
    queryKey: ['active-banners', 'shop_category_showcase'],
    queryFn: () => fetchActiveBanners('shop_category_showcase'),
    staleTime: 60_000,
  });

  const { data: productsPage, isLoading: productsLoading } = useQuery({
    queryKey: ['products', 'showcase-deck'],
    queryFn: () => fetchProducts({ limit: 10 }),
    staleTime: 60_000,
  });

  const banner = !bannersLoading && banners && banners.length > 0 ? banners[0] : null;
  const title = banner?.title || FALLBACK_TITLE;
  const subtitle = banner?.subtitle || FALLBACK_SUBTITLE;

  const cards = (productsPage?.items ?? [])
    .filter((p) => !!p.image_url)
    .map((p) => ({
      src: getOptimizedImageUrl(p.image_url, IMAGE_WIDTH.card) || p.image_url!,
      alt: p.name,
    }));

  if (!productsLoading && cards.length === 0) return null;

  return (
    <section className="px-4 md:px-8 py-10 md:py-14 bg-paperLight border-y border-cardboard border-opacity-60">
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        <div className="lg:col-span-5">
          <span className="font-body text-[11px] uppercase tracking-wider text-paprika font-bold flex items-center mb-3">
            <PawPrint className="w-3 h-3 mr-1" /> From the Kitchen
          </span>
          <h2 className="font-display text-2xl md:text-3xl font-bold text-ink leading-tight mb-3">{title}</h2>
          <p className="font-body text-sm md:text-base text-ink text-opacity-70 leading-relaxed max-w-md">
            {subtitle}
          </p>
        </div>
        <div className="lg:col-span-7">
          {cards.length > 0 && (
            <TumbleDeckShowcase
              cards={cards}
              height={420}
              aspect={1.1}
              className="rounded-[16px]"
              background="transparent"
            />
          )}
        </div>
      </div>
    </section>
  );
}
