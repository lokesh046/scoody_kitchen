import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { fetchActiveBanners } from '../api/banners';
import { fetchProducts } from '../api/products';
import { getOptimizedImageUrl, IMAGE_WIDTH, originalOnError } from '../utils/cloudinaryImage';

interface ShopHeroSlide {
  id: number | string;
  title: string;
  subtitle?: string | null;
  image_url?: string | null;
  link_url?: string | null;
  // "cutout" (default): image_url is a transparent product cutout, docked to the right over the card's
  // own warm gradient. "full": image_url is a complete scene/photo, shown as the card's own full-bleed
  // background with the headline overlaid on a dark scrim for readability.
  displayMode?: 'cutout' | 'full';
  // Only the no-banner fallback slide renders real catalogue packs instead of one admin image.
  useLiveProducts?: boolean;
}

const FALLBACK_SLIDE: ShopHeroSlide = {
  id: 'fallback',
  title: 'Honest Ingredients',
  subtitle: 'Zero Filler Secrets',
  useLiveProducts: true,
};

// Admin-managed banner strip above the recipe catalogue -- flat warm card,
// headline left, recipe pack artwork right. Rotates through every active
// "shop_app_hero" banner when there's more than one; falls back to real
// catalogue products when the admin hasn't added any yet.
export function ShopAppHeroBanner() {
  const navigate = useNavigate();
  const [index, setIndex] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const { data: banners, isLoading } = useQuery({
    queryKey: ['active-banners', 'shop_app_hero'],
    queryFn: () => fetchActiveBanners('shop_app_hero'),
    staleTime: 60_000,
  });

  const hasBanners = !isLoading && !!banners && banners.length > 0;

  const { data: heroProducts } = useQuery({
    queryKey: ['products', 'hero-banner'],
    queryFn: () => fetchProducts({ limit: 3 }),
    staleTime: 1000 * 60 * 10,
    enabled: !isLoading && !hasBanners,
  });

  const slides: ShopHeroSlide[] = hasBanners
    ? banners!.map((b) => ({
        id: b.id,
        title: b.title || FALLBACK_SLIDE.title,
        subtitle: b.subtitle,
        image_url: b.image_url,
        link_url: b.link_url,
        displayMode: b.display_mode,
      }))
    : [FALLBACK_SLIDE];

  useEffect(() => {
    if (slides.length <= 1) return;
    timerRef.current = setInterval(() => {
      setIndex((i) => (i + 1) % slides.length);
    }, 6000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [slides.length]);

  // If the admin removes a banner while we're sitting past the new end, snap back.
  useEffect(() => {
    if (index >= slides.length) setIndex(0);
  }, [slides.length, index]);

  const activeIndex = index < slides.length ? index : 0;

  return (
    <div className="relative overflow-hidden rounded-[24px] border border-cardboard bg-gradient-to-br from-paper via-[#EFDFC4] to-turmeric min-h-[200px] sm:min-h-[240px] md:min-h-[300px] flex items-center">
      {slides.map((slide, i) => {
        const isFull = slide.displayMode === 'full' && !!slide.image_url;
        return (
          <div
            key={slide.id}
            onClick={() => slide.link_url && navigate(slide.link_url)}
            className={`absolute inset-0 flex items-center transition-opacity duration-700 ${
              i === activeIndex ? 'opacity-100 z-10' : 'opacity-0 pointer-events-none'
            } ${slide.link_url ? 'cursor-pointer' : ''}`}
          >
            {isFull && (
              <>
                <img
                  src={getOptimizedImageUrl(slide.image_url!, IMAGE_WIDTH.hero)}
                  onError={originalOnError(slide.image_url!)}
                  alt={slide.title}
                  className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none"
                  draggable={false}
                />
                <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/25 to-black/60" />
              </>
            )}

            <div
              className={
                isFull
                  ? 'relative z-10 w-full px-6 py-8 sm:px-10 md:py-10 text-center flex flex-col items-center'
                  : 'relative z-10 px-6 py-8 sm:px-10 md:px-14 md:py-10 max-w-xl'
              }
            >
              <h1
                className={`font-display font-black text-3xl sm:text-4xl md:text-5xl leading-tight tracking-tight ${
                  isFull ? 'text-paperLight drop-shadow-lg' : 'text-ink'
                }`}
              >
                {slide.title}
              </h1>
              {slide.subtitle && (
                <p
                  className={`font-display font-medium text-xl sm:text-2xl md:text-3xl mt-1 ${
                    isFull ? 'text-paperLight text-opacity-85 drop-shadow-lg max-w-2xl' : 'text-ink text-opacity-75'
                  }`}
                >
                  {slide.subtitle}
                </p>
              )}
            </div>

            {!isFull &&
              (slide.useLiveProducts ? (
                !!heroProducts?.items?.length && (
                  <div className="hidden sm:flex absolute right-4 md:right-10 inset-y-0 items-end">
                    {heroProducts.items.slice(0, 3).map((p, pi) => (
                      <img
                        key={p.id}
                        src={getOptimizedImageUrl(p.image_url, IMAGE_WIDTH.card)}
                        onError={originalOnError(p.image_url)}
                        alt={p.name}
                        className="h-[78%] md:h-[88%] w-auto max-w-[140px] md:max-w-[180px] object-contain drop-shadow-xl select-none pointer-events-none"
                        style={{
                          marginLeft: pi === 0 ? 0 : '-26px',
                          zIndex: pi === 1 ? 3 : 2,
                          transform: pi === 1 ? 'translateY(-4%) scale(1.08)' : pi === 0 ? 'rotate(-4deg)' : 'rotate(4deg)',
                        }}
                        draggable={false}
                      />
                    ))}
                  </div>
                )
              ) : (
                slide.image_url && (
                  <div className="hidden sm:flex absolute right-4 md:right-10 inset-y-0 items-center">
                    <img
                      src={getOptimizedImageUrl(slide.image_url, IMAGE_WIDTH.card)}
                      onError={originalOnError(slide.image_url)}
                      alt={slide.title}
                      className="h-[78%] md:h-[88%] w-auto max-w-[220px] object-contain drop-shadow-xl select-none pointer-events-none"
                      draggable={false}
                    />
                  </div>
                )
              ))}
          </div>
        );
      })}

      {slides.length > 1 && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5">
          {slides.map((_, i) => (
            <button
              key={i}
              onClick={(e) => {
                e.stopPropagation();
                setIndex(i);
              }}
              className={`h-1.5 rounded-full transition-all cursor-pointer p-0 ${
                i === activeIndex ? 'w-5 bg-ink' : 'w-1.5 bg-ink bg-opacity-30 hover:bg-opacity-50'
              }`}
              aria-label={`Go to banner ${i + 1}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
