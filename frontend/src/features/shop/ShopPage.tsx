import { useState, useEffect, useCallback, useRef } from 'react';
import type { ReactNode } from 'react';
import { useQuery, useQueries } from '@tanstack/react-query';
import { useNavigate, Link } from 'react-router-dom';
import { Search, PawPrint, X, Clock, AlertCircle, Bone, Soup, Package, LayoutGrid } from 'lucide-react';
import { useAuthStore } from '../../store/auth';
import { useCartStore } from '../../store/cart';
import { fetchProducts, fetchCategoryTree } from '../../api/products';
import type { CategoryTreeNode } from '../../api/products';
import type { ProductResponse } from '../../types/product';
import { RecipeCard } from '../../components/RecipeCard';
import { CartDrawer } from '../../components/CartDrawer';
import { Header } from '../../components/Header';
import { ShopAppHeroBanner } from '../../components/ShopAppHeroBanner';
import { BrandIngredientStory } from '../../components/BrandIngredientStory';
import { ShopCategoryShowcase } from '../../components/ShopCategoryShowcase';

import { useDocumentMetadata } from '../../hooks/useDocumentMetadata';
import { useFeatureFlag, useFeatureFlagFallback, useFlagEntry } from '../../hooks/useFeatureFlag';
import { RouteUnavailable } from '../../components/RouteUnavailable';

// Round category badges get a simple line icon keyed off the category
// name, matching the bone/soup/box set from the original drill-down
// design -- there's no per-category image in the data yet.
function getCategoryIcon(name: string) {
  const lower = name.toLowerCase();
  if (lower.includes('toy')) return Package;
  if (lower.includes('gravy') || lower.includes('wet')) return Soup;
  if (lower.includes('food') || lower.includes('dry')) return Bone;
  return PawPrint;
}

interface ExplorerTab {
  key: string;
  label: string;
  // null = no category filter (every product); otherwise merged across
  // all listed ids -- a parent's "All Items" tab spans every child since
  // the backend only filters by one category_id per request.
  categoryIds: number[] | null;
}

interface ExplorerEntry {
  key: string;
  label: string;
  icon: typeof PawPrint;
  imageUrl?: string | null;
  tabs: ExplorerTab[];
}

function buildExplorerEntries(categoryTree: CategoryTreeNode[] | undefined): ExplorerEntry[] {
  if (!categoryTree) return [];

  const leafCategories = categoryTree.flatMap((cat) => (cat.children.length > 0 ? cat.children : [cat]));

  const allItems: ExplorerEntry = {
    key: 'all',
    label: 'All Items',
    icon: LayoutGrid,
    tabs: [
      { key: 'all', label: 'All Items', categoryIds: null },
      ...leafCategories.map((leaf) => ({ key: String(leaf.id), label: leaf.name, categoryIds: [leaf.id] })),
    ],
  };

  const categoryEntries: ExplorerEntry[] = categoryTree.map((cat) => ({
    key: String(cat.id),
    label: cat.name,
    icon: getCategoryIcon(cat.name),
    imageUrl: cat.image_url,
    tabs:
      cat.children.length > 0
        ? [
            { key: 'all', label: 'All Items', categoryIds: cat.children.map((c) => c.id) },
            ...cat.children.map((c) => ({ key: String(c.id), label: c.name, categoryIds: [c.id] })),
          ]
        : [{ key: 'self', label: cat.name, categoryIds: [cat.id] }],
  }));

  return [allItems, ...categoryEntries];
}

// Fetches and merges products across one or more category ids (or
// everything, when null) -- one request per id via useQueries, since the
// backend only filters by a single category_id per call.
function useMergedProducts(categoryIds: number[] | null, search: string) {
  const ids = categoryIds && categoryIds.length > 0 ? categoryIds : [null];
  const results = useQueries({
    queries: ids.map((id) => ({
      queryKey: ['products', 'explorer', id, search],
      queryFn: () => fetchProducts({ search: search || undefined, categoryId: id ?? undefined, limit: 9 }),
      staleTime: 1000 * 60 * 2,
    })),
  });

  const isLoading = results.some((r) => r.isLoading);
  const isError = results.some((r) => r.isError);
  const seen = new Set<number>();
  const items: ProductResponse[] = [];
  for (const r of results) {
    for (const p of r.data?.items ?? []) {
      if (!seen.has(p.id)) {
        seen.add(p.id);
        items.push(p);
      }
    }
  }

  return { items, isLoading, isError };
}

// Smoothly animates height changes in its content instead of letting the
// panel snap/jump between e.g. a tall product grid and a single line of
// empty-state text -- that abrupt snap was reported as "flickering".
function AnimatedHeight({ children }: { children: ReactNode }) {
  const innerRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | 'auto'>('auto');

  useEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const h = entries[0]?.contentRect.height;
      if (h !== undefined) setHeight(h);
    });
    observer.observe(el);
    setHeight(el.getBoundingClientRect().height);
    return () => observer.disconnect();
  }, []);

  return (
    <div style={{ height, transition: 'height 280ms cubic-bezier(0.16, 1, 0.3, 1)', overflow: 'hidden' }}>
      <div ref={innerRef}>{children}</div>
    </div>
  );
}

function CategoryTabProducts({
  tabs,
  search,
  onAddToCart,
  orderingDisabledLabel,
}: {
  tabs: ExplorerTab[];
  search: string;
  onAddToCart: (productId: number) => Promise<void> | void;
  orderingDisabledLabel?: string;
}) {
  // No reset-on-switch here, intentionally: a tab key is the underlying
  // category id, stable across which main-category panel is showing it,
  // so re-entering a category you'd already picked a sub-tab in finds
  // that same key again and stays put -- it only falls through to the
  // first tab when the current key truly doesn't exist in this category
  // (e.g. coming from a different parent's child id).
  const [activeKey, setActiveKey] = useState(tabs[0]?.key);
  const activeTab = tabs.find((t) => t.key === activeKey) ?? tabs[0];
  const { items, isLoading, isError } = useMergedProducts(activeTab?.categoryIds ?? null, search);

  // Same hover-intent delay as the main category badges: a fast pass over
  // neighboring tabs shouldn't flash the product grid through each one.
  const tabHoverTimer = useRef<number | null>(null);
  const scheduleTab = (key: string) => {
    if (tabHoverTimer.current !== null) window.clearTimeout(tabHoverTimer.current);
    tabHoverTimer.current = window.setTimeout(() => setActiveKey(key), 100);
  };
  const cancelScheduledTab = () => {
    if (tabHoverTimer.current !== null) {
      window.clearTimeout(tabHoverTimer.current);
      tabHoverTimer.current = null;
    }
  };

  return (
    <div className="text-left">
      {tabs.length > 1 && (
        <div className="flex items-center gap-7 border-b border-cardboard pb-0 mb-6 overflow-x-auto">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveKey(tab.key)}
              onMouseEnter={() => scheduleTab(tab.key)}
              onMouseLeave={cancelScheduledTab}
              className={`font-body text-sm font-bold whitespace-nowrap pb-3 border-b-2 transition-colors ${
                (activeKey ?? tabs[0]?.key) === tab.key
                  ? 'text-paprika border-paprika'
                  : 'text-ink/50 border-transparent hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {[1, 2, 3].map((n) => (
            <div key={n} className="border border-cardboard bg-paperLight rounded-[4px] animate-pulse aspect-[4/5]" />
          ))}
        </div>
      ) : isError ? (
        <p className="font-body text-xs text-paprika py-2">Couldn't load recipes for this category.</p>
      ) : items.length === 0 ? (
        <p className="font-body text-xs text-ink/60 italic py-6 text-center">
          Nothing stocked under this category yet — recipes are our focus for now.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {items.map((product) => (
            <RecipeCard
              key={product.id}
              product={product}
              onAddToCart={onAddToCart}
              orderingDisabledLabel={orderingDisabledLabel}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function ShopPage() {
  useDocumentMetadata(
    "Shop Recipes",
    "Browse our small-batch recipes, active nutritional formulas, and veterinary-supervised meals cooked with transparent ingredients."
  );

  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  // Which category's panel is shown below the badge row. Starts on 'all'
  // ("All Items" open by default). Hovering or clicking a badge switches
  // it -- and it stays there, even after the cursor leaves the whole
  // region entirely: it only ever changes when a new category is
  // deliberately hovered or tapped, same persistence principle as the
  // subcategory tabs.
  const [openKey, setOpenKey] = useState('all');

  // Hover-intent delay: moving the cursor across the badge row to reach a
  // target badge briefly passes over its neighbors, each firing their own
  // mouseenter -- without a delay, the panel flashes through every
  // category the cursor crosses in transit. Committing the hover only
  // after a short pause (and cancelling if the cursor leaves sooner) means
  // a deliberate hover still feels instant while a fast pass-through
  // never shows.
  const hoverIntentTimer = useRef<number | null>(null);
  const scheduleHover = useCallback((key: string) => {
    if (hoverIntentTimer.current !== null) window.clearTimeout(hoverIntentTimer.current);
    hoverIntentTimer.current = window.setTimeout(() => setOpenKey(key), 100);
  }, []);
  const cancelScheduledHover = useCallback(() => {
    if (hoverIntentTimer.current !== null) {
      window.clearTimeout(hoverIntentTimer.current);
      hoverIntentTimer.current = null;
    }
  }, []);

  const [isCartOpen, setIsCartOpen] = useState(false);
  const addItem = useCartStore((state) => state.addItem);
  const { user } = useAuthStore();
  const isShopEnabled = useFeatureFlag('shop_checkout', true);
  const isCalorieCounterEnabled = useFeatureFlag('shop_calorie_counter', true);
  const shopFallback = useFeatureFlagFallback('shop_checkout');
  const shopEntry = useFlagEntry('shop_checkout');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const handleAddToCart = useCallback(async (productId: number) => {
    if (!isShopEnabled) return; // safety net — RecipeCard's own button is already disabled in this case
    if (!user) {
      navigate('/login');
      return;
    }
    try {
      await addItem(productId, 1);
    } catch (err) {
      console.error('Failed to add item to cart:', err);
    }
  }, [isShopEnabled, user, navigate, addItem]);

  const orderingDisabledLabel = isShopEnabled
    ? undefined
    : shopFallback === 'coming_soon'
    ? 'Coming Soon'
    : shopFallback === 'unavailable'
    ? 'Unavailable'
    : 'Ordering Unavailable';

  const { data: categoryTree, isLoading: categoriesLoading } = useQuery({
    queryKey: ['categoryTree'],
    queryFn: fetchCategoryTree,
    staleTime: 1000 * 60 * 10, // 10 minutes
  });

  const explorerEntries = buildExplorerEntries(categoryTree);
  const activeEntry = explorerEntries.find((e) => e.key === openKey) ?? explorerEntries[0];

  // Shop flag off: show only which kind of "off" it is, none of the recipes or page content.
  if (shopEntry.blocked) {
    return (
      <RouteUnavailable
        variant={shopEntry.variant}
        activeTab="shop"
        title={shopEntry.variant === 'coming_soon' ? 'Coming Soon' : 'Unavailable'}
        actionLabel="Back to Home"
        actionPath="/"
      />
    );
  }

  return (
    <div className="min-h-screen bg-paper flex flex-col font-body selection:bg-turmeric selection:text-paper w-full">
      {/* Full-width Top Navigation Header bar */}
      <Header activeTab="shop" onCartToggle={() => setIsCartOpen(true)} />

      {/* Main Landing Content */}
      <main className="flex-grow w-full">
        
        {/* Flat Banner Hero -- wide strip, warm brand gradient, headline left / recipe pack artwork right, admin-manageable carousel */}
        <section className="px-4 md:px-8 pt-8 pb-6 bg-paper">
          <div className="max-w-7xl mx-auto">
            <ShopAppHeroBanner />

            <div className="pt-6 flex flex-wrap gap-4">
              <button
                onClick={() => {
                  const el = document.getElementById('product-ledger-heading');
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                }}
                className="bg-turmeric text-ink hover:bg-opacity-95 font-body font-bold text-xs uppercase px-8 py-4 rounded-sm tracking-wider transition-all shadow-sm active:translate-y-[1px] hover-bounce cursor-pointer"
              >
                Explore Shop Recipes
              </button>
              {isCalorieCounterEnabled && (
                <button
                  onClick={() => {
                    navigate('/recipe-calculator#fit-calculator');
                  }}
                  className="border border-cardboard border-opacity-40 text-ink hover:bg-ink hover:bg-opacity-5 font-body font-bold text-xs uppercase px-8 py-4 rounded-sm tracking-wider transition-colors flex items-center cursor-pointer"
                >
                  Configure My Dog's Diet
                </button>
              )}
            </div>
          </div>
        </section>

        <BrandIngredientStory />

        <ShopCategoryShowcase />

        {/* Centered Main Content Wrapper */}
        <div className="max-w-7xl w-full mx-auto px-4 md:px-8 py-8">

      {/* Shop / Feed Section */}
      <section className="space-y-8" id="product-ledger-heading">
        {!isShopEnabled && (
          <div
            className={`flex items-center gap-2.5 px-4 py-3 rounded-sm border font-mono text-xs font-bold ${
              shopFallback === 'coming_soon'
                ? 'bg-turmeric bg-opacity-10 border-turmeric text-turmeric'
                : 'bg-paprika bg-opacity-10 border-paprika text-paprika'
            }`}
          >
            {shopFallback === 'coming_soon' ? <Clock className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>
              {shopFallback === 'coming_soon'
                ? "Ordering isn't open yet — browse the catalog, but checkout is coming soon."
                : 'Ordering is temporarily unavailable. You can still browse the catalog.'}
            </span>
          </div>
        )}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-cardboard pb-6 gap-4">
          <div className="text-left">
            <h3 className="font-display text-2xl font-bold text-ink">
              The Product Ledger
            </h3>
          </div>

          {/* Search Input */}
          <div className="w-full md:w-80 relative">
            <Search className="w-4 h-4 text-cardboard absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search recipes (e.g. Chicken)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search recipes"
              className="w-full pl-9 pr-8 py-2 border border-cardboard rounded-sm bg-paperLight font-body text-xs text-ink placeholder-cardboard focus:outline-none focus:border-turmeric focus:ring-1 focus:ring-turmeric transition-colors"
            />
            {search.length > 0 && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-cardboard hover:text-ink cursor-pointer p-0.5"
                title="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Category Explorer — main categories as a vertical list (a
            sidebar column on larger screens), subcategories as a row of
            tabs beside/below it. Hovering or tapping a different category
            swaps the panel to it and it stays there, even after the
            cursor leaves the whole region -- only hovering or tapping a
            different category moves it again. */}
        <div
          className="space-y-5"
          onMouseLeave={cancelScheduledHover}
        >
          <span className="font-body text-[11px] uppercase tracking-wider text-paprika font-bold flex items-center">
            <PawPrint className="w-3 h-3 mr-1" /> Browse by Category
          </span>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* Main categories — vertical list card */}
            <div className="lg:col-span-3 lg:sticky lg:top-24">
              <div className="bg-paperLight rounded-[16px] border border-cardboard divide-y divide-cardboard divide-opacity-60 overflow-hidden">
                {!categoriesLoading &&
                  explorerEntries.map((entry) => {
                    const isOpen = entry.key === openKey;
                    const Icon = entry.icon;
                    return (
                      <button
                        key={entry.key}
                        onClick={() => setOpenKey(entry.key)}
                        onMouseEnter={() => scheduleHover(entry.key)}
                        onMouseLeave={cancelScheduledHover}
                        aria-expanded={isOpen}
                        className={`w-full flex items-center gap-4 px-4 py-3.5 text-left transition-colors cursor-pointer ${
                          isOpen ? 'bg-turmeric bg-opacity-15' : 'hover:bg-paper'
                        }`}
                      >
                        <span
                          className={`w-12 h-12 md:w-14 md:h-14 rounded-full flex items-center justify-center overflow-hidden border-2 shrink-0 transition-all duration-200 ${
                            isOpen
                              ? `border-paprika shadow-sm ${entry.imageUrl ? '' : 'bg-ink'}`
                              : `border-cardboard ${entry.imageUrl ? '' : 'bg-paper'}`
                          }`}
                        >
                          {entry.imageUrl ? (
                            <img src={entry.imageUrl} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <Icon className={`w-5 h-5 md:w-6 md:h-6 ${isOpen ? 'text-paperLight' : 'text-ink/70'}`} />
                          )}
                        </span>
                        <span
                          className={`font-body text-sm md:text-base font-bold leading-tight ${
                            isOpen ? 'text-paprika' : 'text-ink'
                          }`}
                        >
                          {entry.label}
                        </span>
                      </button>
                    );
                  })}
              </div>
            </div>

            {/* Shared panel — tabs (subcategories, in a row) + recipes for
                whichever category is open. No remount-on-switch key here
                on purpose: swapping categories updates this one instance
                in place, preserving whichever sub-tab you'd already picked
                (see CategoryTabProducts), and AnimatedHeight smooths the
                resulting height change instead of a jarring snap. */}
            <div className="lg:col-span-9">
              {activeEntry && (
                <AnimatedHeight>
                  <CategoryTabProducts
                    tabs={activeEntry.tabs}
                    search={debouncedSearch}
                    onAddToCart={handleAddToCart}
                    orderingDisabledLabel={orderingDisabledLabel}
                  />
                </AnimatedHeight>
              )}
            </div>
          </div>
        </div>
      </section>
      </div>
      </main>
      {/* Footer */}
      <footer className="mt-auto border-t border-cardboard py-8 text-center text-ink opacity-60 w-full">
        <p className="font-mono text-[11px] uppercase tracking-wider text-ink text-opacity-80">
          © {new Date().getFullYear()} Hearth & One. All rights reserved. ·{' '}
          <Link to="/privacy" className="hover:text-turmeric hover:opacity-100 transition-colors">Privacy Policy</Link>{' '}
          · <Link to="/terms" className="hover:text-turmeric hover:opacity-100 transition-colors">Terms & Conditions</Link>
        </p>
        <p className="font-body text-xs mt-1 max-w-md mx-auto leading-relaxed">
          Tested and crafted with love for pet parents who care about what goes in the bowl.
        </p>
      </footer>
      <CartDrawer isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />
    </div>
  );
}
