import React, { useState, useEffect, useRef, useMemo, useCallback, memo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  FlatList,
  TouchableOpacity,
  TextInput,
  Modal,
  Platform,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Animated,
  Image as RNImage,
} from 'react-native';
import { Image } from 'expo-image';
import SafeAreaView from '../components/FeatureSafeArea';
import { SafeAreaProvider, SafeAreaView as SheetSafeArea } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import {
  Search,
  ShieldCheck,
  Check,
  ShoppingBag,
  X,
  AlertCircle,
  Plus,
  Minus,
  Star,
  CheckCircle2,
  MessageSquarePlus,
  Camera,
  Clock,
  LayoutGrid,
  Bone,
  Soup,
  Package,
  PawPrint,
} from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import { useFonts, Outfit_700Bold, Outfit_600SemiBold } from '@expo-google-fonts/outfit';
import { Quicksand_400Regular, Quicksand_700Bold } from '@expo-google-fonts/quicksand';
import { COLORS } from '../theme/colors';
import { ScreenHeader, headerActionStyle, HEADER_GOLD } from '../components/ScreenHeader';
import { Product } from '../types';
import { useCartStore } from '../store/cartStore';
import { useAuthStore } from '../store/authStore';
import { fetchCategoryTree, fetchProducts, type CategoryTreeNode } from '../api/products';
import { tabPrefetchCache } from '../services/tabPrefetch';
import {
  fetchProductReviews,
  submitProductReview,
  checkProductReviewEligibility,
  ProductReview,
  ReviewEligibilityResponse,
} from '../api/reviews';
import { useResponsive } from '../hooks/useResponsive';
import { useFeatureFlag, useFlagEntry } from '../hooks/useFeatureFlag';
import ResponsiveContainer from '../components/ResponsiveContainer';
import { getOptimizedImageUrl, IMAGE_SIZE } from '../utils/cloudinaryImage';

import { ModalKeyboardAvoider } from '../components/ModalKeyboardAvoider';
import { useNavBarInset } from '../hooks/useKeyboardHeight';
const DEFAULT_DOG_IMAGES = [
  'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&q=80&w=600',
  'https://images.unsplash.com/photo-1534361960057-19889db9621e?auto=format&fit=crop&q=80&w=600',
  'https://images.unsplash.com/photo-1587300003388-59208cc962cb?auto=format&fit=crop&q=80&w=600',
  'https://images.unsplash.com/photo-1517849845537-4d257902454a?auto=format&fit=crop&q=80&w=600',
  'https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?auto=format&fit=crop&q=80&w=600',
  'https://images.unsplash.com/photo-1537151608828-ea2b11777ee8?auto=format&fit=crop&q=80&w=600',
];

// Matches the shared Ledger Monospace token (theme/typography.ts) rather than
// the OS system monospace — prices/ratings here must look the same as the
// Courier Prime used for prices and datestamps on every other screen.
const LEDGER_MONO = 'CourierPrime_400Regular';

function formatPrice(price: number | string): string {
  const n = typeof price === 'string' ? parseFloat(price) : price;
  if (Number.isNaN(n)) return String(price);
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
}

type StockBadgeInfo = { label: string; tone: 'in' | 'low' | 'out' } | null;

// available_stock is untracked (null/undefined) for recipes without live inventory
// counts, so those are treated as always in stock rather than flagged as a problem.
function getStockBadge(stock: number | null | undefined, lowThreshold: number | null | undefined): StockBadgeInfo {
  if (stock === null || stock === undefined) return { label: 'In Stock', tone: 'in' };
  if (stock <= 0) return { label: 'Out of Stock', tone: 'out' };
  if (stock <= (lowThreshold ?? 5)) return { label: `Low Stock (${stock} left)`, tone: 'low' };
  return { label: 'In Stock', tone: 'in' };
}

// DESIGN.md's brand faces: Outfit for display/headings, Quicksand for body copy.
const FONT_DISPLAY = 'Outfit_700Bold';
const FONT_DISPLAY_SEMIBOLD = 'Outfit_600SemiBold';
const FONT_BODY = 'Quicksand_400Regular';
const FONT_BODY_BOLD = 'Quicksand_700Bold';
// The web's section-heading script face (Lobster); loaded app-wide in App.tsx.

interface RecipeCardItemProps {
  columns: number;
  recipe: Product;
  inCartItem?: { id: number; quantity: number };
  isJustAdded: boolean;
  isStepperUpdating: boolean;
  onSelectRecipe: (recipe: Product) => void;
  onAddToCart: (recipe: Product) => void;
  onUpdateQuantity: (cartId: number, quantity: number) => void;
  onRemoveItem: (cartId: number) => void;
}

const RecipeCardItem = memo(function RecipeCardItem({
  recipe,
  columns,
  inCartItem,
  isJustAdded,
  isStepperUpdating,
  onSelectRecipe,
  onAddToCart,
  onUpdateQuantity,
  onRemoveItem,
}: RecipeCardItemProps) {
  const displayImage =
    recipe.image_url ||
    (recipe.images && recipe.images.length > 0 ? recipe.images[0].image_url : null) ||
    'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=400&auto=format&fit=crop&q=75';

  const stockBadge = getStockBadge(recipe.available_stock, recipe.low_stock_threshold);
  const isOutOfStock = stockBadge?.tone === 'out';

  const liftAnim = useRef(new Animated.Value(0)).current;

  const handlePressIn = useCallback(() => {
    Animated.spring(liftAnim, { toValue: 1, useNativeDriver: true, speed: 24, bounciness: 5 }).start();
  }, [liftAnim]);
  const handlePressOut = useCallback(() => {
    Animated.spring(liftAnim, { toValue: 0, useNativeDriver: true, speed: 16, bounciness: 5 }).start();
  }, [liftAnim]);

  const animatedCardStyle = {
    transform: [
      { translateY: liftAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -3] }) },
    ],
  };

  return (
    <Animated.View style={[styles.recipeCard, { width: `${100 / columns}%` }, animatedCardStyle]}>
      <View style={styles.imageContainer}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          onPress={() => onSelectRecipe(recipe)}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          accessibilityRole="button"
          accessibilityLabel={recipe.name}
        >
          <Image
            source={{ uri: getOptimizedImageUrl(displayImage, IMAGE_SIZE.productCard, IMAGE_SIZE.productCard) }}
            style={styles.recipeImage}
            contentFit="cover"
          />
          {isOutOfStock && <View style={styles.imageOutOfStockDim} />}
          {stockBadge?.tone === 'low' && (
            <View style={[styles.stockBadge, styles.stockBadgeLow]}>
              <Clock size={10} color="#FFFFFF" />
              <Text style={styles.stockBadgeText}>{stockBadge.label}</Text>
            </View>
          )}
        </TouchableOpacity>
        <View style={styles.footerRow}>
          {!isJustAdded && !isOutOfStock && inCartItem && inCartItem.quantity > 0 ? (
            <View style={[styles.cardStepperWrapper, isStepperUpdating && styles.cardStepperWrapperBusy]}>
              <TouchableOpacity
                style={styles.cardStepperBtn}
                onPress={() => {
                  if (inCartItem.quantity > 1) {
                    onUpdateQuantity(inCartItem.id, inCartItem.quantity - 1);
                  } else {
                    onRemoveItem(inCartItem.id);
                  }
                }}
                disabled={isStepperUpdating}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 6 }}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Decrease quantity"
                accessibilityState={{ disabled: isStepperUpdating, busy: isStepperUpdating }}
              >
                <Minus size={12} color="#FFFFFF" strokeWidth={2.8} />
              </TouchableOpacity>

              {isStepperUpdating ? (
                <ActivityIndicator size="small" color="#FFFFFF" style={styles.cardStepperQtyBusy} />
              ) : (
                <Text style={styles.cardStepperQty}>{inCartItem.quantity}</Text>
              )}

              <TouchableOpacity
                style={styles.cardStepperBtn}
                onPress={() => onUpdateQuantity(inCartItem.id, inCartItem.quantity + 1)}
                disabled={isStepperUpdating}
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 8 }}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Increase quantity"
                accessibilityState={{ disabled: isStepperUpdating, busy: isStepperUpdating }}
              >
                <Plus size={12} color="#FFFFFF" strokeWidth={2.8} />
              </TouchableOpacity>
            </View>
          ) : (
            // Same TouchableOpacity across Add/Added/Out-of-Stock so tapping it
            // never swaps to a different component type mid-gesture (RN warns
            // "Ended a touch event which was not counted" when that happens).
            <TouchableOpacity
              style={[
                styles.addBtn,
                isOutOfStock && styles.addBtnDisabled,
                isJustAdded && styles.addBtnSuccess,
              ]}
              onPress={() => onAddToCart(recipe)}
              activeOpacity={0.85}
              accessibilityRole="button"
              hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
              accessibilityLabel={`${isOutOfStock ? 'Out of stock' : isJustAdded ? 'Added' : 'Add to Bowl'}, ${recipe.name}`}
              disabled={isOutOfStock || isJustAdded}
            >
              {isOutOfStock ? (
                <Text style={styles.addBtnDisabledText}>Out of Stock</Text>
              ) : isJustAdded ? (
                <>
                  <Check size={15} color="#FFFFFF" strokeWidth={2.8} />
                  <Text style={[styles.addBtnText, styles.addBtnSuccessText]}>Added</Text>
                </>
              ) : (
                <Text style={styles.addBtnText}>ADD</Text>
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>
      <TouchableOpacity style={styles.cardContent} onPress={() => onSelectRecipe(recipe)} accessibilityRole="button">
        <Text style={styles.priceText}>₹{formatPrice(recipe.price)}</Text>
        <Text style={styles.recipeTitle} numberOfLines={2}>{recipe.name}</Text>
        <Text style={styles.unitText}>1 pouch</Text>
      </TouchableOpacity>
    </Animated.View>
  );
});

interface RecipeReviewCardProps {
  review: ProductReview;
  idx: number;
  recipeName: string;
  recipeImage?: string | null;
  onInspect: (review: ProductReview) => void;
}

const RecipeReviewCard = memo(function RecipeReviewCard({
  review,
  idx,
  recipeName,
  recipeImage,
  onInspect,
}: RecipeReviewCardProps) {
  const displayImg =
    review.image_url ||
    recipeImage ||
    DEFAULT_DOG_IMAGES[idx % DEFAULT_DOG_IMAGES.length];
  const authorName = review.user?.first_name
    ? `${review.user.first_name} ${review.user.last_name || ''}`.trim()
    : 'Pet Parent';

  return (
    <TouchableOpacity
      style={styles.recipeReviewCard}
      onPress={() => onInspect(review)}
      activeOpacity={0.88}
    >
      {/* Top Image with Badge */}
      <View style={styles.recipeReviewImgWrap}>
        <Image
          source={{ uri: getOptimizedImageUrl(displayImg, IMAGE_SIZE.reviewCard, IMAGE_SIZE.reviewCard) }}
          style={styles.recipeReviewImg as any}
          contentFit="cover"
        />
        <View style={styles.recipeReviewBadge}>
          <Text style={styles.recipeReviewBadgeText}>🐾 Verified Meal</Text>
        </View>
      </View>

      {/* Centered 5 Emerald Stars */}
      <View style={styles.recipeReviewStarRow}>
        {[1, 2, 3, 4, 5].map((s) => (
          <Star
            key={s}
            size={15}
            color="#00B67A"
            fill={s <= review.rating ? '#00B67A' : '#E5E7EB'}
          />
        ))}
      </View>

      {/* Centered Italicized Quote */}
      <Text style={styles.recipeReviewQuoteText} numberOfLines={3}>
        "{review.comment || 'good one very one can buy this product'}"
      </Text>

      {/* Footer with Divider, Author, Verified Badge & Recipe Name */}
      <View style={styles.recipeReviewFooter}>
        <View style={styles.recipeReviewAuthorRow}>
          <Text style={styles.recipeReviewAuthorName} numberOfLines={1}>
            {authorName}
          </Text>
          {review.is_verified_buyer && <CheckCircle2 size={13} color="#00B67A" />}
        </View>
        <Text style={styles.recipeReviewRecipeTag} numberOfLines={1}>
          RECIPE: {recipeName.toUpperCase()}
        </Text>
      </View>
    </TouchableOpacity>
  );
});

export default function KitchenScreen({ navigation, route }: any) {
  const showOrders = useFeatureFlag('header_my_orders', true);
  // Loads the brand faces once; Text using FONT_DISPLAY/FONT_BODY renders in the
  // system font until this resolves, then re-renders automatically — no gate needed.
  useFonts({ Outfit_700Bold, Outfit_600SemiBold, Quicksand_400Regular, Quicksand_700Bold });
  // Seeded from the app-boot prefetch (see services/tabPrefetch.ts) when
  // available, so this screen's first paint can show real recipes instead
  // of an empty grid + spinner while its own fetch is still in flight. The
  // mount effect below still fires its own fetch regardless, to pick up
  // anything that changed since the prefetch ran.
  const [categoryTree, setCategoryTree] = useState<CategoryTreeNode[]>([]);
  const [products, setProducts] = useState<Product[]>(() => tabPrefetchCache.shopProducts || []);
  // Browse-by-category, as on the website: a main category (or "All Items")
  // opens, and its sub-categories appear as tabs underneath it.
  const [openKey, setOpenKey] = useState<string>('all');
  const [subKey, setSubKey] = useState<string>('all');
  const openEntry = categoryTree.find((c) => String(c.id) === openKey) ?? null;
  const subTabs = useMemo(() => {
    if (openKey === 'all') {
      const leaves = categoryTree.flatMap((c) => (c.children.length > 0 ? c.children : [c]));
      return [{ key: 'all', label: 'All Items', ids: null as number[] | null }, ...leaves.map((l) => ({ key: String(l.id), label: l.name, ids: [l.id] }))];
    }
    if (!openEntry) return [{ key: 'all', label: 'All Items', ids: null as number[] | null }];
    if (openEntry.children.length === 0) return [{ key: 'all', label: openEntry.name, ids: [openEntry.id] as number[] | null }];
    return [
      { key: 'all', label: 'All Items', ids: openEntry.children.map((c) => c.id) as number[] | null },
      ...openEntry.children.map((c) => ({ key: String(c.id), label: c.name, ids: [c.id] as number[] | null })),
    ];
  }, [openKey, openEntry, categoryTree]);
  const activeSubTab = subTabs.find((t) => t.key === subKey) ?? subTabs[0];
  const activeCategoryIds = activeSubTab?.ids ?? null;
  const categoryIdsKey = activeCategoryIds ? activeCategoryIds.join(',') : 'all';
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRecipe, setSelectedRecipe] = useState<Product | null>(null);
  const [selectedWeight, setSelectedWeight] = useState<string>('500g');
  const [addedNotice, setAddedNotice] = useState<number | null>(null);
  const [loading, setLoading] = useState(() => !tabPrefetchCache.shopProducts);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [productReviews, setProductReviews] = useState<ProductReview[]>([]);
  const [loadingReviews, setLoadingReviews] = useState<boolean>(false);
  const [writeReviewVisible, setWriteReviewVisible] = useState<boolean>(false);
  const [inspectReviewModal, setInspectReviewModal] = useState<ProductReview | null>(null);
  const [newRating, setNewRating] = useState<number>(5);
  const [newReviewTitle, setNewReviewTitle] = useState<string>('');
  const [newReviewComment, setNewReviewComment] = useState<string>('');
  const [newReviewImage, setNewReviewImage] = useState<string | null>(null);
  const [reviewEligibility, setReviewEligibility] = useState<ReviewEligibilityResponse | null>(null);
  const [isSubmittingReview, setIsSubmittingReview] = useState<boolean>(false);
  const lastAddTapRef = useRef<{ [productId: number]: number }>({});
  const modalScrollRef = useRef<ScrollView>(null);
  const modalBodyYRef = useRef<number>(0);
  const reviewsSectionYRef = useRef<number>(0);
  const pendingScrollToReviewsRef = useRef<boolean>(false);

  const reviewsRemaining = reviewEligibility
    ? Math.max(0, reviewEligibility.purchase_count - reviewEligibility.review_count)
    : 0;

  // Products with real per-weight pricing (the same `weight_options` the
  // website's product page reads) drive the pills below; a product with
  // none falls back to this fixed list purely for display, with price
  // staying flat at the base price the way it always has for those items.
  const FALLBACK_WEIGHTS = ['250g', '500g', '1kg', '2kg'];
  const recipeWeightOptions = selectedRecipe?.weight_options || [];
  const hasPricedWeights = recipeWeightOptions.length > 0;
  const modalWeightChoices = hasPricedWeights ? recipeWeightOptions.map((o) => o.weight) : FALLBACK_WEIGHTS;
  const activeWeightOption = hasPricedWeights
    ? recipeWeightOptions.find((o) => o.weight === selectedWeight)
    : undefined;
  const modalDisplayPrice = activeWeightOption
    ? Number(activeWeightOption.price)
    : selectedRecipe
    ? Number(selectedRecipe.price)
    : 0;

  const getPriceForWeight = useCallback((product: Product, weight: string): number => {
    const match = product.weight_options?.find((o) => o.weight === weight);
    return match ? Number(match.price) : Number(product.price);
  }, []);

  // Reopening the sheet on a different recipe (or the same one again) should
  // not carry over a weight pill that recipe doesn't even offer -- default
  // to its first priced option, or the fallback list's default otherwise.
  useEffect(() => {
    if (!selectedRecipe) return;
    const options = selectedRecipe.weight_options || [];
    setSelectedWeight(options.length > 0 ? options[0].weight : '500g');
  }, [selectedRecipe]);

  const { addItem, updateQuantity, removeItem, loadCart, items } = useCartStore();
  const { user } = useAuthStore();
  const searchTimeoutRef = useRef<any>(null);

  const { isTablet, productColumns, modalOverlayStyle, modalSheetContainerStyle } = useResponsive();
  const navInset = useNavBarInset();

  // Cart Map for O(1) quantity check per card instead of O(N) .find
  const cartMap = useMemo(() => {
    const map = new Map<number, { id: number; quantity: number }>();
    for (let i = 0; i < items.length; i++) {
      map.set(items[i].product_id, { id: items[i].id, quantity: items[i].quantity });
    }
    return map;
  }, [items]);

  // Cart item ids with a stepper +/- request in flight — a second tap on
  // either button while one is still pending is ignored rather than firing
  // a second overlapping update against a quantity the server hasn't
  // confirmed yet (that race is what made rapid double-taps feel laggy or
  // land on the wrong count).
  const [pendingStepperIds, setPendingStepperIds] = useState<Set<number>>(new Set());

  // Memoized reviews breakdown calculation
  const reviewsSummary = useMemo(() => {
    if (productReviews.length === 0) {
      return {
        avg: null as string | null,
        count: 0,
        bars: [] as { star: number; pct: string; count: number }[],
      };
    }
    const total = productReviews.length;
    const avg = (productReviews.reduce((acc, r) => acc + r.rating, 0) / total).toFixed(1);
    const bars = [5, 4, 3, 2, 1].map((star) => {
      const cnt = productReviews.filter((r) => r.rating === star).length;
      const pct = `${total > 0 ? Math.round((cnt / total) * 100) : 0}%`;
      return { star, pct, count: cnt };
    });
    return { avg, count: total, bars };
  }, [productReviews]);

  const loadData = useCallback(
    async (customSearch?: string) => {
      setErrorMsg('');
      try {
        const activeSearch = typeof customSearch === 'string' ? customSearch : searchQuery;
        // The backend filters by one category per request, so a parent's
        // "All Items" asks for each sub-category and merges the results.
        const ids: (number | undefined)[] = activeCategoryIds && activeCategoryIds.length > 0 ? activeCategoryIds : [undefined];
        const [tree, ...prodResults] = await Promise.all([
          fetchCategoryTree().catch(() => [] as CategoryTreeNode[]),
          ...ids.map((id) =>
            fetchProducts({
              category_id: id,
              search: activeSearch.trim() || undefined,
              limit: 30,
            }).catch(() => ({ items: [] as Product[], total: 0, page: 1, pages: 1 }))
          ),
        ]);

        const seen = new Set<number>();
        const merged: Product[] = [];
        for (const r of prodResults) {
          for (const p of r.items || []) {
            if (!seen.has(p.id)) {
              seen.add(p.id);
              merged.push(p);
            }
          }
        }
        setCategoryTree(tree);
        setProducts(merged);
      } catch (err: any) {
        console.log('Error loading products from backend:', err);
        setErrorMsg('Could not load recipes right now. Please try again.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [categoryIdsKey, searchQuery]
  );

  useEffect(() => {
    loadData();
    if (user) {
      loadCart();
    }
  }, [categoryIdsKey, user]);

  // Sync cart when screen is focused
  useFocusEffect(
    useCallback(() => {
      if (user) {
        loadCart();
      }
    }, [user, loadCart])
  );

  // Land pre-filled if navigated here from the Home screen's search bar
  useEffect(() => {
    if (route?.params?.searchQuery) {
      setSearchQuery(route.params.searchQuery);
    }
  }, [route?.params?.searchQuery]);

  // Bottom tabs keep this screen mounted across tab switches, so a product
  // opened earlier stays open underneath whatever other tab the shopper
  // visits next. Tapping the Shop tab button again should return to the
  // recipe grid, not reopen the same product -- close it here instead of
  // leaving it stuck on top of the shop.
  useEffect(() => {
    if (!navigation?.addListener) return;
    const unsubscribe = navigation.addListener('tabPress', () => {
      setSelectedRecipe(null);
    });
    return unsubscribe;
  }, [navigation]);

  // Deep-link auto-select product recipe modal if navigated with productId
  useEffect(() => {
    if (route?.params?.productId && products.length > 0) {
      const targetId = Number(route.params.productId);
      const found = products.find((p) => p.id === targetId);
      if (found) {
        if (route.params.scrollToReviews) {
          pendingScrollToReviewsRef.current = true;
        }
        setSelectedRecipe(found);
      }
    }
  }, [route?.params?.productId, route?.params?.scrollToReviews, products]);

  // Once that recipe's real reviews have finished loading, jump straight to them
  useEffect(() => {
    if (pendingScrollToReviewsRef.current && selectedRecipe && !loadingReviews) {
      pendingScrollToReviewsRef.current = false;
      // Give the freshly-rendered reviews section a moment to finish laying out
      // before scrolling to the Y position measured from it.
      const timer = setTimeout(() => {
        modalScrollRef.current?.scrollTo({ y: reviewsSectionYRef.current, animated: true });
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [selectedRecipe, loadingReviews]);

  useEffect(() => {
    if (selectedRecipe) {
      loadProductReviews(selectedRecipe.id);
      if (user) {
        checkProductReviewEligibility(selectedRecipe.id)
          .then(setReviewEligibility)
          .catch(() => setReviewEligibility(null));
      } else {
        setReviewEligibility(null);
      }
    } else {
      setProductReviews([]);
      setReviewEligibility(null);
      setWriteReviewVisible(false);
    }
  }, [selectedRecipe, user]);

  const loadProductReviews = async (productId: number) => {
    try {
      setLoadingReviews(true);
      const res = await fetchProductReviews(productId);
      if (res && res.items) {
        setProductReviews(res.items);
      }
    } catch (e) {
      console.log('Error loading product reviews:', e);
    } finally {
      setLoadingReviews(false);
    }
  };

  const handleOpenWriteReview = async () => {
    if (!user) {
      Alert.alert('Sign In Required', 'Please sign in to your account to review this recipe.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign In', onPress: () => navigation?.navigate('Profile') },
      ]);
      return;
    }
    if (!selectedRecipe) return;

    try {
      const eligibility = await checkProductReviewEligibility(selectedRecipe.id);
      setReviewEligibility(eligibility);

      if (!eligibility.eligible) {
        if (eligibility.reason === 'no_purchase') {
          Alert.alert(
            'Verified Buyers Only 🐾',
            'You haven\'t ordered this recipe yet. To maintain trustworthy community ratings, only verified buyers can share reviews.\n\nWould you like to add this recipe to your cart?',
            [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Add to Cart 🛒',
                onPress: () => handleAddToCart(selectedRecipe),
              },
            ]
          );
        } else if (eligibility.reason === 'already_reviewed') {
          Alert.alert(
            `All Purchases Reviewed (${eligibility.purchase_count}/${eligibility.purchase_count}) ✓`,
            `You have already submitted ${eligibility.review_count} review(s) for your ${eligibility.purchase_count} purchase(s) of this recipe.\n\nEvery time you re-order, you unlock a new verified review slot! Would you like to re-order now?`,
            [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Re-order Now 🛒',
                onPress: () => handleAddToCart(selectedRecipe),
              },
            ]
          );
        }
        return;
      }
      setWriteReviewVisible(true);
    } catch {
      setWriteReviewVisible(true);
    }
  };

  const handlePickReviewImage = async () => {
    Alert.alert('Attach Photo', 'Share a photo of your pet or recipe bowl', [
      {
        text: 'Take Photo',
        onPress: async () => {
          const perm = await ImagePicker.requestCameraPermissionsAsync();
          if (!perm.granted) {
            Alert.alert('Camera Permission Required', 'Please enable camera access to snap a photo.');
            return;
          }
          const res = await ImagePicker.launchCameraAsync({
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.85,
          });
          if (!res.canceled && res.assets && res.assets.length > 0) {
            setNewReviewImage(res.assets[0].uri);
          }
        },
      },
      {
        text: 'Choose from Gallery',
        onPress: async () => {
          const res = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.85,
          });
          if (!res.canceled && res.assets && res.assets.length > 0) {
            setNewReviewImage(res.assets[0].uri);
          }
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const handleReviewSubmit = async () => {
    if (!selectedRecipe) return;
    if (!user) {
      Alert.alert('Sign In Required', 'Please sign in to submit a review for this recipe.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign In', onPress: () => navigation?.navigate('Profile') },
      ]);
      return;
    }
    if (!newReviewComment.trim()) {
      Alert.alert('Comment Required', 'Please write your experience in the review box.');
      return;
    }

    try {
      setIsSubmittingReview(true);
      const formData = new FormData();
      formData.append('rating', String(newRating));
      const fullText = newReviewTitle.trim()
        ? `${newReviewTitle.trim()}\n\n${newReviewComment.trim()}`
        : newReviewComment.trim();
      formData.append('comment', fullText);

      if (newReviewImage) {
        const uriParts = newReviewImage.split('.');
        const fileType = uriParts[uriParts.length - 1] || 'jpg';
        formData.append('image', {
          uri: newReviewImage,
          name: `review_${Date.now()}.${fileType}`,
          type: `image/${fileType.toLowerCase() === 'png' ? 'png' : 'jpeg'}`,
        } as any);
      }

      await submitProductReview(selectedRecipe.id, formData);
      Alert.alert('Review Published! 🐾', 'Thank you for sharing your feedback with the Scooby community.');
      setWriteReviewVisible(false);
      setNewReviewTitle('');
      setNewReviewComment('');
      setNewReviewImage(null);
      setNewRating(5);
      loadProductReviews(selectedRecipe.id);
    } catch (err: any) {
      Alert.alert('Submission Error', err?.response?.data?.detail || 'Failed to submit review. Please try again.');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const handleSearchChange = useCallback((text: string) => {
    setSearchQuery(text);
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    searchTimeoutRef.current = setTimeout(() => {
      loadData(text);
    }, 350);
  }, [loadData]);

  const handleClearSearch = useCallback(() => {
    setSearchQuery('');
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    loadData('');
  }, [loadData]);

  const handleSearch = useCallback(() => {
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    loadData();
  }, [loadData]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadData();
    if (user) {
      loadCart(true);
    }
  }, [loadData, user, loadCart]);

  const handleSelectRecipe = useCallback((recipe: Product) => {
    setSelectedRecipe(recipe);
  }, []);

  // Closing a recipe that was opened from another screen (Home) goes back there, like the website's
  // Back button, and clears the deep-link params so it does not pop open again on the next visit.
  const closeRecipe = useCallback(() => {
    setSelectedRecipe(null);
    const returnTo = route?.params?.returnTo;
    if (route?.params?.productId || returnTo) {
      navigation?.setParams?.({ productId: undefined, scrollToReviews: undefined, returnTo: undefined });
    }
    if (returnTo) navigation?.navigate(returnTo);
  }, [route?.params?.productId, route?.params?.returnTo, navigation]);

  const handleInspectReview = useCallback((review: ProductReview) => {
    setInspectReviewModal(review);
  }, []);

  const handleUpdateQuantity = useCallback(
    async (cartId: number, quantity: number) => {
      if (pendingStepperIds.has(cartId)) return;
      setPendingStepperIds((prev) => new Set(prev).add(cartId));
      try {
        await updateQuantity(cartId, quantity);
      } catch {
        // Store already reverts optimistic state and records lastError.
      } finally {
        setPendingStepperIds((prev) => {
          const next = new Set(prev);
          next.delete(cartId);
          return next;
        });
      }
    },
    [updateQuantity, pendingStepperIds]
  );

  const handleRemoveItem = useCallback(
    async (cartId: number) => {
      if (pendingStepperIds.has(cartId)) return;
      setPendingStepperIds((prev) => new Set(prev).add(cartId));
      try {
        await removeItem(cartId);
      } catch {
        // Store already reverts optimistic state and records lastError.
      } finally {
        setPendingStepperIds((prev) => {
          const next = new Set(prev);
          next.delete(cartId);
          return next;
        });
      }
    },
    [removeItem, pendingStepperIds]
  );

  const handleAddToCart = useCallback(
    async (product: Product) => {
      if (!user) {
        Alert.alert(
          'Pet Parent Sign In Required',
          'Please sign in to add freshly cooked recipes to your bowl.',
          [
            { text: 'Keep Browsing', style: 'cancel' },
            { text: 'Go to Account', onPress: () => navigation?.navigate('Profile') },
          ]
        );
        return;
      }

      const now = Date.now();
      const lastTap = lastAddTapRef.current[product.id] || 0;
      if (now - lastTap < 1200) {
        return;
      }
      lastAddTapRef.current[product.id] = now;

      setAddedNotice(product.id);
      setTimeout(() => {
        setAddedNotice((current) => (current === product.id ? null : current));
      }, 1500);

      const productImg =
        product.image_url ||
        (product.images && product.images.length > 0 ? product.images[0].image_url : null);

      try {
        await addItem(product.id, 1, selectedWeight, {
          name: product.name,
          price: getPriceForWeight(product, selectedWeight),
          image_url: productImg,
          description: product.description,
        });
      } catch (err: any) {
        setAddedNotice((current) => (current === product.id ? null : current));
        delete lastAddTapRef.current[product.id];
        const msg = err.response?.data?.detail || 'Something went wrong adding this recipe to your bowl. Please try again.';
        Alert.alert('Could Not Add to Bowl', msg);
      }
    },
    [user, selectedWeight, addItem, navigation, getPriceForWeight]
  );

  const renderRecipeItem = useCallback(
    ({ item }: { item: Product }) => {
      const inCartItem = cartMap.get(item.id);
      return (
        <RecipeCardItem
          columns={productColumns}
          recipe={item}
          inCartItem={inCartItem}
          isJustAdded={addedNotice === item.id}
          isStepperUpdating={!!inCartItem && pendingStepperIds.has(inCartItem.id)}
          onSelectRecipe={handleSelectRecipe}
          onAddToCart={handleAddToCart}
          onUpdateQuantity={handleUpdateQuantity}
          onRemoveItem={handleRemoveItem}
        />
      );
    },
    [productColumns, cartMap, addedNotice, pendingStepperIds, handleSelectRecipe, handleAddToCart, handleUpdateQuantity, handleRemoveItem]
  );

  const keyExtractorRecipe = useCallback((item: Product) => String(item.id), []);

  const renderRecipeEmpty = useCallback(() => {
    if (loading) {
      return (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={COLORS.coffee} />
          <Text style={styles.loadingText}>Loading recipes...</Text>
        </View>
      );
    }
    if (errorMsg) {
      return (
        <View style={styles.errorContainer}>
          <AlertCircle size={28} color="#C25E48" />
          <Text style={styles.errorText}>{errorMsg}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={handleSearch}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return (
      <View style={styles.centerContainer}>
        <RNImage source={require('../../assets/toolkit/shop-recipes.webp')} style={styles.emptyIcon} resizeMode="contain" />
        <Text style={styles.emptyTitle}>No Recipes Found</Text>
        <Text style={styles.emptySub}>
          {activeCategoryIds
            ? 'No recipes found in this category yet.'
            : 'No recipes available right now.'}
        </Text>
      </View>
    );
  }, [loading, errorMsg, activeCategoryIds, handleSearch]);

  // Shop flag off: show only which kind of "off" it is, none of the recipes or page content. The tab already
  // blocks taps, but the cart, orders, chat and meal planner reach this screen directly.
  const shopEntry = useFlagEntry('shop_checkout');
  if (shopEntry.blocked) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title="Shop recipes" />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <Text style={{ fontSize: 24, fontFamily: FONT_BODY_BOLD, color: COLORS.textCoffee, textAlign: 'center' }}>
            {shopEntry.variant === 'coming_soon' ? 'Coming Soon' : 'Unavailable'}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Header */}
      <ScreenHeader title="Shop recipes" rightContent={
        <>
          {showOrders && (
          <TouchableOpacity
            style={[styles.iconCircleBtn, headerActionStyle]}
            onPress={() => navigation.navigate('Orders')}
            activeOpacity={0.8}
            hitSlop={{ top: 5, bottom: 5, left: 5, right: 5 }}
            accessibilityRole="button"
            accessibilityLabel="View your orders"
          >
            <RNImage source={require('../../assets/toolkit/my-orders.webp')} style={styles.headerOrdersIcon} resizeMode="contain" />
          </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.avatarBtn}
            onPress={() => navigation.navigate('Profile')}
            activeOpacity={0.85}
            hitSlop={{ top: 5, bottom: 5, left: 5, right: 5 }}
            accessibilityRole="button"
            accessibilityLabel="Open your profile"
          >
            {user?.profile_image_url ? (
              <Image source={{ uri: getOptimizedImageUrl(user.profile_image_url, IMAGE_SIZE.avatarThumb) }} style={styles.avatarImg} cachePolicy="memory-disk" />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarInitial}>
                  {user?.first_name ? user.first_name[0].toUpperCase() : 'G'}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </>
      } />

      {/* Main body: a left rail of main categories (the "Spine Motif" divider
          marks it, as on dashboards) paired with the recipe content on the
          right — a Blinkit/Zepto-style category rail instead of two stacked
          horizontal scrollers, which left little room above the fold for
          actual recipes. The search bar lives inside the content column, not
          spanning above the rail, so the rail reads as one persistent strip
          from the header down rather than something squeezed under a
          full-width search bar it has no use for. */}
      <View style={styles.bodyRow}>
        <ScrollView
          style={styles.sidebarScroll}
          contentContainerStyle={styles.sidebarContent}
          showsVerticalScrollIndicator={false}
        >
          {[{ key: 'all', label: 'All Items', image: undefined as string | undefined, icon: LayoutGrid }].concat(
            categoryTree.map((c) => ({
              key: String(c.id),
              label: c.name,
              image: c.image_url as string | undefined,
              icon: (/toy/i.test(c.name) ? Package : /gravy|wet/i.test(c.name) ? Soup : /food|dry/i.test(c.name) ? Bone : PawPrint) as typeof LayoutGrid,
            }))
          ).map((entry) => {
            const isOpen = entry.key === openKey;
            const Icon = entry.icon;
            return (
              <TouchableOpacity
                key={entry.key}
                style={[styles.badgeItem, isOpen && styles.badgeItemActive]}
                onPress={() => {
                  setOpenKey(entry.key);
                  setSubKey('all');
                }}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={entry.label}
                accessibilityState={{ selected: isOpen }}
              >
                <View style={[styles.badgeCircle, !entry.image && isOpen && styles.badgeCircleActiveFill]}>
                  {entry.image ? (
                    <Image source={{ uri: entry.image }} style={styles.badgeImage} contentFit="cover" />
                  ) : (
                    <Icon size={19} color={isOpen ? COLORS.textWhite : COLORS.textMuted} strokeWidth={1.8} />
                  )}
                </View>
                <Text style={[styles.badgeLabel, isOpen && styles.badgeLabelActive]} numberOfLines={2}>
                  {entry.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={styles.contentColumn}>
          <ResponsiveContainer style={styles.headerAreaContainer}>
            {/* Search Bar */}
            <View style={styles.searchWrapper}>
              <Search size={18} color={COLORS.textLight} />
              <TextInput
                placeholder="Search recipes…"
                placeholderTextColor={COLORS.textLight}
                value={searchQuery}
                onChangeText={handleSearchChange}
                onSubmitEditing={handleSearch}
                returnKeyType="search"
                style={styles.searchInput}
              />
              {searchQuery ? (
                <TouchableOpacity onPress={handleClearSearch} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <X size={16} color={COLORS.textLight} />
                </TouchableOpacity>
              ) : null}
            </View>
          </ResponsiveContainer>

          {/* Sub-category tabs for whichever main category is open. */}
          {subTabs.length > 1 && (
            <ScrollView
              horizontal
              style={styles.categorySpineScroll}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categorySpineRow}
              nestedScrollEnabled={true}
            >
              {subTabs.map((tab) => {
                const isActive = tab.key === activeSubTab?.key;
                return (
                  <TouchableOpacity
                    key={tab.key}
                    style={[styles.categoryTab, isActive && styles.categoryTabActive]}
                    onPress={() => setSubKey(tab.key)}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel={tab.label}
                    accessibilityState={{ selected: isActive }}
                  >
                    <Text style={[styles.categoryTabText, isActive && styles.categoryTabTextActive]}>{tab.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          {/* Virtualized Recipe Grid — the Notebook Grid's two (or on wide
              tablets, three) columns of torn-edge cards. `key` forces a remount
              when productColumns changes (device rotation, window resize),
              since FlatList doesn't support changing numColumns in place. */}
          <FlatList
            key={`recipe-grid-${productColumns}`}
            data={loading || errorMsg ? [] : products}
            keyExtractor={keyExtractorRecipe}
            renderItem={renderRecipeItem}
            ListEmptyComponent={renderRecipeEmpty}
            numColumns={productColumns}
            contentContainerStyle={[
              styles.scrollBody,
              isTablet && { maxWidth: 900, width: '100%', alignSelf: 'center' },
            ]}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.coffee]} />
            }
            initialNumToRender={6}
            maxToRenderPerBatch={6}
            windowSize={7}
            removeClippedSubviews={Platform.OS === 'android'}
          />
        </View>
      </View>

      {/* Recipe Detail Modal */}
      <Modal
        visible={!!selectedRecipe}
        animationType="slide"
        transparent={true}
        onRequestClose={closeRecipe}
      >
        <SafeAreaProvider style={isTablet ? modalOverlayStyle : styles.modalBackdrop}>
          <SheetSafeArea edges={['left', 'right', 'bottom']} style={[styles.modalContent, isTablet && modalSheetContainerStyle]}>
            {selectedRecipe && (
              <>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalHeaderTitle}>Recipe Details</Text>
                  <TouchableOpacity
                    style={styles.closeBtn}
                    onPress={closeRecipe}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    accessibilityRole="button"
                    accessibilityLabel="Close recipe details"
                  >
                    <X size={20} color={COLORS.textCoffee} />
                  </TouchableOpacity>
                </View>

                <ScrollView ref={modalScrollRef} showsVerticalScrollIndicator={false}>
                  <Image
                    source={{
                      uri:
                        selectedRecipe.image_url ||
                        (selectedRecipe.images && selectedRecipe.images.length > 0
                          ? selectedRecipe.images[0].image_url
                          : 'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=600&auto=format&fit=crop&q=80'),
                    }}
                    style={styles.modalImage}
                    contentFit="cover"
                  />

                  <View
                    style={styles.modalBody}
                    onLayout={(e) => {
                      modalBodyYRef.current = e.nativeEvent.layout.y;
                    }}
                  >
                    <Text style={styles.modalTitle}>{selectedRecipe.name}</Text>
                    {selectedRecipe.category && (
                      <Text style={styles.modalCategoryBadge}>{selectedRecipe.category.name}</Text>
                    )}
                    <Text style={styles.modalDescription}>
                      {selectedRecipe.description || 'A complete meal for your dog.'}
                    </Text>

                    {/* Pack Size Selector */}
                    <Text style={styles.sectionHeading}>Portion Size</Text>
                    <View style={styles.weightSelector}>
                      {modalWeightChoices.map((w) => (
                        <TouchableOpacity
                          key={w}
                          style={[
                            styles.weightPill,
                            selectedWeight === w && styles.weightPillActive,
                          ]}
                          onPress={() => setSelectedWeight(w)}
                        >
                          <Text
                            style={[
                              styles.weightText,
                              selectedWeight === w && styles.weightTextActive,
                            ]}
                          >
                            {w}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>

                    {/* Customer Reviews Section (Matching Frontend Product Detail) */}
                    <View
                      style={styles.reviewsSectionHeader}
                      onLayout={(e) => {
                        reviewsSectionYRef.current = modalBodyYRef.current + e.nativeEvent.layout.y;
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <Text style={styles.sectionHeading}>Customer Reviews</Text>
                          {user && reviewEligibility && (
                            <View
                              style={[
                                styles.headerQuotaPill,
                                reviewsRemaining > 0
                                  ? styles.headerQuotaPillAvailable
                                  : reviewEligibility.reason === 'already_reviewed'
                                  ? styles.headerQuotaPillCompleted
                                  : styles.headerQuotaPillLocked,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.headerQuotaPillText,
                                  reviewsRemaining > 0
                                    ? styles.headerQuotaTextAvailable
                                    : reviewEligibility.reason === 'already_reviewed'
                                    ? styles.headerQuotaTextCompleted
                                    : styles.headerQuotaTextLocked,
                                ]}
                              >
                                {reviewsRemaining > 0
                                  ? `★ ${reviewsRemaining} Review Left`
                                  : reviewEligibility.reason === 'already_reviewed'
                                  ? `✓ Reviewed (${reviewEligibility.purchase_count}/${reviewEligibility.purchase_count})`
                                  : 'Verified Buyers'}
                              </Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.reviewsSectionSub}>Verified customer ratings & feedback</Text>
                      </View>
                      <TouchableOpacity
                        style={[
                          styles.writeReviewTriggerBtn,
                          reviewsRemaining === 0 && reviewEligibility && { backgroundColor: COLORS.textLight },
                        ]}
                        onPress={handleOpenWriteReview}
                        activeOpacity={0.8}
                      >
                        <MessageSquarePlus size={13} color="#FFFFFF" />
                        <Text style={styles.writeReviewTriggerText}>
                          {reviewsRemaining > 0
                            ? `Write a Review (${reviewsRemaining})`
                            : 'Write a Review'}
                        </Text>
                      </TouchableOpacity>
                    </View>

                    {/* Reviews Summary & Star Breakdown Card — only shown once real reviews exist */}
                    {reviewsSummary.count > 0 ? (
                      <View style={styles.reviewsSummaryCard}>
                        <View style={styles.summaryLeftCol}>
                          <View style={styles.averageScoreRow}>
                            <Text style={styles.averageRatingScore}>
                              {reviewsSummary.avg}
                            </Text>
                            <Text style={styles.outOfFiveText}>out of 5</Text>
                          </View>
                          <View style={styles.summaryStarsRow}>
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star key={star} size={14} color="#00B67A" fill="#00B67A" />
                            ))}
                          </View>
                          <View style={styles.verifiedCountRow}>
                            <Text style={styles.basedOnText}>
                              Based on {reviewsSummary.count} reviews
                            </Text>
                            <CheckCircle2 size={12} color="#00B67A" />
                          </View>
                        </View>

                        {/* Star Breakdown Bars */}
                        <View style={styles.summaryBarsCol}>
                          {reviewsSummary.bars.map((b) => (
                            <View key={b.star} style={styles.breakdownRow}>
                              <Text style={styles.breakdownStarLabel}>{b.star}★</Text>
                              <View style={styles.breakdownTrack}>
                                <View style={[styles.breakdownFill, { width: b.pct as any }]} />
                              </View>
                              <Text style={styles.breakdownCountText}>{b.count}</Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    ) : !loadingReviews ? (
                      <View style={styles.noReviewsBox}>
                        <Star size={20} color={COLORS.textLight} />
                        <Text style={styles.noReviewsText}>
                          No reviews yet — be the first to share your experience!
                        </Text>
                      </View>
                    ) : null}

                    {/* Product Reviews List - Horizontal Carousel */}
                    {loadingReviews ? (
                      <ActivityIndicator size="small" color={COLORS.coffee} style={{ marginVertical: 14 }} />
                    ) : productReviews.length > 0 ? (
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        nestedScrollEnabled={true}
                        contentContainerStyle={styles.recipeReviewsScroll}
                      >
                        {productReviews.map((pr, idx) => (
                          <RecipeReviewCard
                            key={pr.id}
                            review={pr}
                            idx={idx}
                            recipeName={selectedRecipe.name}
                            recipeImage={selectedRecipe.image_url}
                            onInspect={handleInspectReview}
                          />
                        ))}
                      </ScrollView>
                    ) : null}
                  </View>
                </ScrollView>

                {/* Modal Footer CTA */}
                <View style={styles.modalFooter}>
                  <View style={styles.modalPriceGroup}>
                    <Text style={styles.modalPrice}>₹{formatPrice(modalDisplayPrice)}</Text>
                    <Text style={styles.modalWeightLabel}>
                      {hasPricedWeights ? `Price for ${selectedWeight}` : 'Same price for every portion size'}
                    </Text>
                  </View>

                  <TouchableOpacity
                    style={styles.modalAddBtn}
                    onPress={() => {
                      handleAddToCart(selectedRecipe);
                      closeRecipe();
                    }}
                  >
                    <ShoppingBag size={18} color="#FFFFFF" />
                    <Text style={styles.modalAddText}>Add to Bowl</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </SheetSafeArea>
        </SafeAreaProvider>
      </Modal>

      {/* Recipe Review Detail Inspection Modal */}
      {inspectReviewModal && (
        <Modal
          visible={!!inspectReviewModal}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setInspectReviewModal(null)}
        >
          <View style={styles.inspectModalOverlay}>
            <View style={styles.inspectModalCard}>
              <TouchableOpacity
                style={styles.inspectModalClose}
                onPress={() => setInspectReviewModal(null)}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              >
                <X size={18} color={COLORS.textCoffee} />
              </TouchableOpacity>

              <Image
                source={{
                  uri:
                    inspectReviewModal.image_url ||
                    selectedRecipe?.image_url ||
                    DEFAULT_DOG_IMAGES[0],
                }}
                style={styles.inspectModalImage as any}
                contentFit="cover"
              />

              <View style={styles.inspectModalBody}>
                <View style={styles.inspectModalMetaRow}>
                  <View style={styles.inspectModalStarRow}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        size={16}
                        color="#00B67A"
                        fill={star <= inspectReviewModal.rating ? '#00B67A' : '#E5E7EB'}
                      />
                    ))}
                  </View>
                  <View style={styles.inspectModalBadge}>
                    <Text style={styles.inspectModalBadgeText}>🐾 Verified Meal</Text>
                  </View>
                </View>

                <View style={styles.inspectModalAuthorBlock}>
                  <View style={styles.inspectAuthorAvatar}>
                    <Text style={styles.inspectAuthorAvatarText}>
                      {inspectReviewModal.user?.first_name ? inspectReviewModal.user.first_name[0].toUpperCase() : 'P'}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={styles.inspectAuthorName}>
                        {inspectReviewModal.user?.first_name
                          ? `${inspectReviewModal.user.first_name} ${inspectReviewModal.user.last_name || ''}`.trim()
                          : 'Verified Customer'}
                      </Text>
                      {inspectReviewModal.is_verified_buyer && (
                        <View style={styles.headerQuotaPillAvailable}>
                          <Text style={{ fontSize: 9, fontFamily: FONT_BODY_BOLD, color: '#00B67A' }}>Verified</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.inspectDateText}>
                      {new Date(inspectReviewModal.created_at).toLocaleDateString(undefined, {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </Text>
                  </View>
                </View>

                <ScrollView style={{ maxHeight: 110 }} showsVerticalScrollIndicator={false}>
                  <Text style={styles.inspectCommentText}>
                    "{inspectReviewModal.comment || 'good one very one can buy this product'}"
                  </Text>
                </ScrollView>

                <View style={styles.inspectRecipeTagRow}>
                  <Text style={styles.recipeReviewRecipeTag}>
                    RECIPE: {selectedRecipe?.name.toUpperCase()}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </Modal>
      )}

      {/* Write a Review Modal */}
      <Modal
        visible={writeReviewVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setWriteReviewVisible(false)}
      >
        <ModalKeyboardAvoider style={{ flex: 1 }}>
        <View style={isTablet ? modalOverlayStyle : styles.writeReviewOverlay}>
          <View style={[styles.writeReviewCard, isTablet && modalSheetContainerStyle, { paddingBottom: 20 + navInset }]}>
            <View style={styles.writeReviewHeader}>
              <Text style={styles.writeReviewTitle}>Write a Review</Text>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => setWriteReviewVisible(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityRole="button"
                accessibilityLabel="Close review form"
              >
                <X size={18} color={COLORS.textCoffee} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Verified Order Review Quota Card */}
              <View style={styles.reviewQuotaBanner}>
                <View style={styles.quotaIconWrap}>
                  <ShieldCheck size={18} color="#00B67A" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.quotaBannerTitle}>
                    Verified Order Review #{(reviewEligibility?.review_count || 0) + 1}
                  </Text>
                  <Text style={styles.quotaBannerSub}>
                    {reviewsRemaining > 1
                      ? `You have ${reviewsRemaining} reviews left for your ${reviewEligibility?.purchase_count} verified orders`
                      : 'You have 1 review available for this verified purchase'}
                  </Text>
                </View>
                <View style={styles.quotaBadgePill}>
                  <Text style={styles.quotaBadgeText}>{reviewsRemaining} Left</Text>
                </View>
              </View>

              <Text style={styles.inputLabel}>Rating</Text>
              <View style={styles.ratingSelectorRow}>
                {[1, 2, 3, 4, 5].map((s) => (
                  <TouchableOpacity
                    key={s}
                    style={styles.starSelectBtn}
                    onPress={() => setNewRating(s)}
                    activeOpacity={0.8}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityRole="button"
                    accessibilityLabel={`Rate ${s} out of 5 stars`}
                    accessibilityState={{ selected: s <= newRating }}
                  >
                    <Star
                      size={26}
                      color="#00B67A"
                      fill={s <= newRating ? '#00B67A' : 'none'}
                    />
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.inputLabel}>Title (Optional)</Text>
              <TextInput
                style={styles.formInput}
                placeholder="e.g. My dog loved it!"
                placeholderTextColor={COLORS.textLight}
                value={newReviewTitle}
                onChangeText={setNewReviewTitle}
              />

              <Text style={styles.inputLabel}>Feedback</Text>
              <TextInput
                style={[styles.formInput, styles.formTextArea]}
                placeholder="Share your pet's experience with this recipe..."
                placeholderTextColor={COLORS.textLight}
                value={newReviewComment}
                onChangeText={setNewReviewComment}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
              />

              <Text style={styles.inputLabel}>Photo Attachment (Optional)</Text>
              {newReviewImage ? (
                <View style={styles.reviewImagePreviewContainer}>
                  <Image source={{ uri: newReviewImage }} style={styles.reviewImagePreview as any} contentFit="cover" />
                  <TouchableOpacity
                    style={styles.reviewImageRemoveBtn}
                    onPress={() => setNewReviewImage(null)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <X size={14} color="#FFFFFF" strokeWidth={2.5} />
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.reviewAttachImageBtn}
                  onPress={handlePickReviewImage}
                  activeOpacity={0.8}
                >
                  <Camera size={18} color={COLORS.coffee} />
                  <Text style={styles.reviewAttachImageText}>Add Photo of Pet / Recipe</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={[styles.submitReviewBtn, isSubmittingReview && { opacity: 0.7 }]}
                onPress={handleReviewSubmit}
                disabled={isSubmittingReview}
                activeOpacity={0.85}
              >
                {isSubmittingReview ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Check size={16} color="#FFFFFF" strokeWidth={2.5} />
                    <Text style={styles.submitReviewBtnText}>Submit Verified Review</Text>
                  </>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
        </ModalKeyboardAvoider>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.canvas },
  headerOrdersIcon: { width: 28, height: 28 },
  emptyIcon: { width: 96, height: 96 },
  iconCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.textWhite,
    borderWidth: 1,
    borderColor: COLORS.kraftBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  avatarImg: { width: 36, height: 36, borderRadius: 18 },
  avatarFallback: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.coffee,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: { fontSize: 14, fontFamily: FONT_BODY_BOLD, color: COLORS.textWhite },
  scrollBody: { paddingHorizontal: 5, paddingTop: 16, paddingBottom: 28, gap: 22 },
  headerAreaContainer: { paddingTop: 8 },
  searchWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.card,
    marginHorizontal: 10,
    marginTop: 6,
    paddingHorizontal: 16,
    paddingVertical: Platform.OS === 'ios' ? 12 : 9,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: '#E7E1D6',
  },
  searchInput: { flex: 1, fontSize: 13.5, color: COLORS.textCoffee, fontFamily: FONT_BODY },
  // Category rail + content split: the left rail scrolls main categories
  // vertically and independently of the recipe grid, so neither competes
  // with the other for width or height the way two stacked horizontal
  // scrollers used to. The dashed right border is DESIGN.md's "Spine
  // Motif" — the same notebook-binding seam used on dashboards.
  bodyRow: { flex: 1, flexDirection: 'row' },
  sidebarScroll: {
    width: 68,
    flexGrow: 0,
    flexShrink: 0,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: COLORS.kraftBorder,
    backgroundColor: COLORS.card,
  },
  sidebarContent: { paddingVertical: 10, paddingHorizontal: 4, gap: 10 },
  badgeItem: { alignItems: 'center', gap: 4, paddingVertical: 8, borderRadius: 10 },
  badgeItemActive: { backgroundColor: COLORS.kraftBorder },
  badgeCircle: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  badgeCircleActiveFill: { backgroundColor: COLORS.coffee },
  badgeImage: { width: '100%', height: '100%' },
  badgeLabel: { fontSize: 11, lineHeight: 14, textAlign: 'center', color: COLORS.textMuted, fontFamily: FONT_BODY },
  badgeLabelActive: { color: COLORS.coffee, fontFamily: FONT_BODY_BOLD },
  contentColumn: { flex: 1 },
  categorySpineScroll: { flexGrow: 0, flexShrink: 0 },
  categorySpineRow: {
    flexDirection: 'row',
    paddingHorizontal: 10,
    gap: 8,
  },
  categoryTab: {
    paddingHorizontal: 10,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  categoryTabActive: { borderBottomColor: COLORS.brandGold },
  categoryTabText: {
    fontSize: 11,
    color: COLORS.textMuted,
    letterSpacing: 0.5,
    fontFamily: FONT_BODY_BOLD,
  },
  categoryTabTextActive: { color: COLORS.coffee },
  centerContainer: { alignItems: 'center', justifyContent: 'center', padding: 40, gap: 10 },
  loadingText: { fontSize: 13, color: COLORS.textMuted, marginTop: 8, fontFamily: FONT_BODY },
  emptyTitle: { fontSize: 16, color: COLORS.textCoffee, fontFamily: FONT_DISPLAY_SEMIBOLD },
  emptySub: { fontSize: 12, color: COLORS.textMuted, textAlign: 'center', lineHeight: 18, fontFamily: FONT_BODY },
  errorContainer: { alignItems: 'center', padding: 30, gap: 10 },
  errorText: { fontSize: 13, color: '#991B1B', textAlign: 'center', fontFamily: FONT_BODY },
  retryBtn: { backgroundColor: COLORS.coffee, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 },
  retryBtnText: { color: COLORS.textWhite, fontFamily: FONT_BODY_BOLD, fontSize: 12 },
  recipeCard: { paddingHorizontal: 5 },
  imageContainer: { width: '100%', aspectRatio: 0.82, borderRadius: 12, overflow: 'hidden', backgroundColor: COLORS.cardAlt },
  recipeImage: { width: '100%', height: '100%' },
  imageOutOfStockDim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(249,246,240,0.6)' },
  stockBadge: { position: 'absolute', top: 4, left: 4, flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 5, paddingVertical: 3, borderRadius: 6 },
  stockBadgeLow: { backgroundColor: COLORS.accentRed },
  stockBadgeText: { fontSize: 10, color: COLORS.textWhite, fontFamily: FONT_BODY_BOLD },
  cardContent: { paddingHorizontal: 3, paddingTop: 6, gap: 3 },
  recipeTitle: { fontSize: 16, lineHeight: 19, color: COLORS.textCoffee, fontFamily: FONT_DISPLAY_SEMIBOLD },
  priceText: { fontSize: 18, color: COLORS.textCoffee, fontFamily: LEDGER_MONO },
  unitText: { fontSize: 12, color: COLORS.textMuted, fontFamily: FONT_BODY },
  footerRow: { position: 'absolute', bottom: 4, right: 4, maxWidth: '94%' },
  addBtn: {
    minWidth: 60, minHeight: 36, paddingHorizontal: 8, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 4, borderWidth: 1.5,
    borderColor: COLORS.coffee, backgroundColor: COLORS.card, borderRadius: 9,
  },
  addBtnText: { fontSize: 14, color: COLORS.coffee, fontFamily: FONT_BODY_BOLD },
  addBtnSuccess: { backgroundColor: COLORS.successGreen, borderColor: COLORS.successGreen },
  addBtnSuccessText: { color: COLORS.textWhite },
  addBtnDisabled: { backgroundColor: COLORS.kraftBorder, borderColor: COLORS.kraftBorder },
  addBtnDisabledText: { fontSize: 11, color: COLORS.textMuted, fontFamily: FONT_BODY_BOLD },

  /* Recipe Card In-Place Quantity Stepper */
  cardStepperWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.coffee,
    borderRadius: 24,
    paddingHorizontal: 5,
    height: 48,
    shadowColor: COLORS.coffee,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  cardStepperWrapperBusy: { opacity: 0.6 },
  cardStepperBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardStepperQty: {
    fontSize: 13,
    color: COLORS.textWhite,
    minWidth: 22,
    textAlign: 'center',
    fontFamily: LEDGER_MONO,
  },
  cardStepperQtyBusy: { minWidth: 22 },

  /* Modal Details */
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalContent: {
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 18,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.kraftBorder,
  },
  modalHeaderTitle: { fontSize: 16, color: COLORS.textCoffee, fontFamily: FONT_DISPLAY },
  closeBtn: { padding: 4 },
  modalImage: { width: '100%', height: 180 },
  modalBody: { padding: 20, gap: 14 },
  modalTitle: { fontSize: 20, color: COLORS.textCoffee, fontFamily: FONT_DISPLAY },
  modalCategoryBadge: {
    fontSize: 12,
    color: COLORS.brandGold,
    backgroundColor: '#FAF4EB',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: 'flex-start',
    fontFamily: FONT_BODY_BOLD,
  },
  modalDescription: { fontSize: 13, color: COLORS.textMuted, lineHeight: 19, fontFamily: FONT_BODY },
  sectionHeading: { fontSize: 14, color: COLORS.textCoffee, marginTop: 6, fontFamily: FONT_DISPLAY_SEMIBOLD },
  weightSelector: { flexDirection: 'row', gap: 10 },
  weightPill: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 10,
    backgroundColor: COLORS.canvas,
    borderWidth: 1,
    borderColor: COLORS.kraftBorder,
  },
  weightPillActive: { backgroundColor: COLORS.coffee, borderColor: COLORS.coffee },
  weightText: { fontSize: 12, color: COLORS.textCoffee, fontFamily: FONT_BODY_BOLD },
  weightTextActive: { color: COLORS.textWhite },
  modalFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 18,
    borderTopWidth: 1,
    borderTopColor: COLORS.kraftBorder,
    backgroundColor: COLORS.card,
  },
  modalPriceGroup: { flex: 1, marginRight: 10 },
  modalPrice: { fontSize: 20, color: COLORS.textCoffee, fontFamily: LEDGER_MONO },
  modalWeightLabel: { fontSize: 11, color: COLORS.textMuted, fontFamily: FONT_BODY },
  modalAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.coffee,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 14,
  },
  modalAddText: { fontSize: 14, color: COLORS.textWhite, fontFamily: FONT_BODY_BOLD },

  /* Customer Reviews Section in Recipe Modal */
  reviewsSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
    marginBottom: 10,
  },
  reviewsSectionSub: {
    fontSize: 10.5,
    color: COLORS.textMuted,
    marginTop: 1,
    fontFamily: FONT_BODY,
  },
  writeReviewTriggerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.coffee,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  writeReviewTriggerText: {
    fontSize: 11,
    color: COLORS.textWhite,
    fontFamily: FONT_BODY_BOLD,
  },

  /* Reviews Summary & Star Breakdown Card */
  reviewsSummaryCard: {
    backgroundColor: COLORS.canvas,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EFEBE4',
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 12,
  },
  noReviewsBox: {
    backgroundColor: COLORS.canvas,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EFEBE4',
    padding: 20,
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  noReviewsText: {
    fontSize: 12.5,
    color: COLORS.textMuted,
    textAlign: 'center',
    fontFamily: FONT_BODY,
  },
  summaryLeftCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRightWidth: 1,
    borderRightColor: COLORS.kraftBorder,
    paddingRight: 10,
    gap: 3,
  },
  averageScoreRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  averageRatingScore: {
    fontSize: 26,
    color: COLORS.textCoffee,
    fontFamily: LEDGER_MONO,
  },
  outOfFiveText: {
    fontSize: 10,
    color: COLORS.textMuted,
    fontFamily: FONT_BODY_BOLD,
  },
  summaryStarsRow: {
    flexDirection: 'row',
    gap: 2,
  },
  verifiedCountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  basedOnText: {
    fontSize: 9.5,
    color: COLORS.textMuted,
    fontFamily: FONT_BODY,
  },
  summaryBarsCol: {
    flex: 1.3,
    gap: 4,
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  breakdownStarLabel: {
    fontSize: 9,
    color: COLORS.textCoffee,
    width: 18,
    fontFamily: LEDGER_MONO,
  },
  breakdownTrack: {
    flex: 1,
    height: 5,
    backgroundColor: '#EAE5DC',
    borderRadius: 3,
    overflow: 'hidden',
  },
  breakdownFill: {
    height: '100%',
    backgroundColor: '#00B67A',
    borderRadius: 3,
  },
  breakdownCountText: {
    fontSize: 9,
    color: COLORS.textMuted,
    width: 16,
    textAlign: 'right',
    fontFamily: LEDGER_MONO,
  },

  /* Product Reviews Cards Carousel (Matching Home & Screenshot) */
  recipeReviewsScroll: {
    paddingVertical: 6,
    gap: 14,
    paddingRight: 10,
    marginBottom: 20,
  },
  recipeReviewCard: {
    width: 240,
    backgroundColor: COLORS.textWhite,
    borderRadius: 16,
    borderWidth: 1.2,
    borderColor: COLORS.kraftBorder,
    padding: 12,
    gap: 10,
    shadowColor: '#362820',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  recipeReviewImgWrap: {
    width: '100%',
    height: 155,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#F5EFE6',
  },
  recipeReviewImg: {
    width: '100%',
    height: 155,
  },
  recipeReviewBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  recipeReviewBadgeText: {
    fontSize: 8.5,
    color: '#047857',
    fontFamily: FONT_BODY_BOLD,
  },
  recipeReviewStarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3.5,
  },
  recipeReviewQuoteText: {
    fontSize: 11.5,
    fontStyle: 'italic',
    color: COLORS.textCoffee,
    textAlign: 'center',
    lineHeight: 16,
    paddingHorizontal: 4,
    fontFamily: FONT_BODY,
  },
  recipeReviewFooter: {
    borderTopWidth: 1,
    borderTopColor: '#F3EFE9',
    paddingTop: 8,
    gap: 3,
    alignItems: 'center',
  },
  recipeReviewAuthorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  recipeReviewAuthorName: {
    fontSize: 11.5,
    color: COLORS.textCoffee,
    fontFamily: FONT_BODY_BOLD,
  },
  recipeReviewRecipeTag: {
    fontSize: 8.5,
    color: '#0D9488',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    textAlign: 'center',
    fontFamily: LEDGER_MONO,
  },

  /* Recipe Review Detail Inspection Modal */
  inspectModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(23,35,61,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  inspectModalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: COLORS.textWhite,
    borderRadius: 20,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 8,
  },
  inspectModalClose: {
    position: 'absolute',
    top: 12,
    right: 12,
    zIndex: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  inspectModalImage: {
    width: '100%',
    height: 200,
    backgroundColor: '#F5EFE6',
  },
  inspectModalBody: {
    padding: 16,
    gap: 12,
  },
  inspectModalMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 4,
  },
  inspectModalStarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  inspectModalBadge: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 6,
  },
  inspectModalBadgeText: {
    fontSize: 9.5,
    color: '#047857',
    fontFamily: FONT_BODY_BOLD,
  },
  inspectModalAuthorBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3EFE9',
    paddingBottom: 10,
  },
  inspectAuthorAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FDE68A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inspectAuthorAvatarText: {
    fontSize: 14,
    color: '#92400E',
    fontFamily: FONT_BODY_BOLD,
  },
  inspectAuthorName: {
    fontSize: 13,
    color: COLORS.textCoffee,
    fontFamily: FONT_BODY_BOLD,
  },
  inspectDateText: {
    fontSize: 10,
    color: COLORS.textMuted,
    marginTop: 1,
    fontFamily: FONT_BODY,
  },
  inspectCommentText: {
    fontSize: 12,
    fontStyle: 'italic',
    color: COLORS.textCoffee,
    lineHeight: 18,
    fontFamily: FONT_BODY,
  },
  inspectRecipeTagRow: {
    borderTopWidth: 1,
    borderTopColor: '#F3EFE9',
    paddingTop: 10,
    alignItems: 'center',
  },

  /* Write a Review Modal */
  writeReviewOverlay: {
    flex: 1,
    backgroundColor: 'rgba(23,35,61,0.65)',
    justifyContent: 'flex-end',
  },
  writeReviewCard: {
    backgroundColor: COLORS.textWhite,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '85%',
  },
  writeReviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  writeReviewTitle: {
    fontSize: 17,
    color: COLORS.textCoffee,
    fontFamily: FONT_DISPLAY,
  },
  inputLabel: {
    fontSize: 12,
    color: COLORS.textCoffee,
    marginBottom: 6,
    marginTop: 10,
    fontFamily: FONT_BODY_BOLD,
  },
  ratingSelectorRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 6,
  },
  starSelectBtn: {
    padding: 4,
  },
  formInput: {
    backgroundColor: COLORS.canvas,
    borderWidth: 1,
    borderColor: '#EFEBE4',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 12.5,
    color: COLORS.textCoffee,
    fontFamily: FONT_BODY,
  },
  formTextArea: {
    height: 90,
  },
  reviewAttachImageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#F3F8F5',
    borderWidth: 1.2,
    borderColor: '#C7E4D7',
    borderStyle: 'dashed',
    borderRadius: 12,
    paddingVertical: 14,
    marginTop: 4,
  },
  reviewAttachImageText: {
    fontSize: 12,
    color: COLORS.coffee,
    fontFamily: FONT_BODY_BOLD,
  },
  reviewImagePreviewContainer: {
    position: 'relative',
    width: 100,
    height: 100,
    borderRadius: 12,
    overflow: 'hidden',
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#EFEBE4',
  },
  reviewImagePreview: {
    width: '100%',
    height: '100%',
  },
  reviewImageRemoveBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitReviewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#00B67A',
    borderRadius: 12,
    paddingVertical: 13,
    marginTop: 18,
    marginBottom: 10,
  },
  submitReviewBtnText: {
    fontSize: 13,
    color: COLORS.textWhite,
    fontFamily: FONT_BODY_BOLD,
  },
  headerQuotaPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  headerQuotaPillAvailable: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  headerQuotaPillCompleted: {
    backgroundColor: '#F3F4F6',
    borderColor: '#E5E7EB',
  },
  headerQuotaPillLocked: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
  },
  headerQuotaPillText: {
    fontSize: 9,
    fontFamily: FONT_BODY_BOLD,
  },
  headerQuotaTextAvailable: {
    color: '#00B67A',
  },
  headerQuotaTextCompleted: {
    color: '#4B5563',
  },
  headerQuotaTextLocked: {
    color: '#B45309',
  },
  reviewQuotaBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F3F8F5',
    borderWidth: 1,
    borderColor: '#C7E4D7',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  quotaIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.textWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quotaBannerTitle: {
    fontSize: 12,
    color: COLORS.textCoffee,
    fontFamily: FONT_BODY_BOLD,
  },
  quotaBannerSub: {
    fontSize: 10,
    color: COLORS.textMuted,
    marginTop: 2,
    fontFamily: FONT_BODY,
  },
  quotaBadgePill: {
    backgroundColor: '#00B67A',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  quotaBadgeText: {
    fontSize: 10,
    color: COLORS.textWhite,
    fontFamily: FONT_BODY_BOLD,
  },
});
