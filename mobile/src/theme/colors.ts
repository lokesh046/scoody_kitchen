export const COLORS = {
  canvas: '#F9F6F0',       // Warm cream background
  card: '#FFFFFF',         // Clean surface card
  cardAlt: '#F4EFEB',      // Subtle muted cream
  coffee: '#362820',       // Dark Roasted Coffee — primary brand / CTA, matches website's "ink"/"paprika" token; DESIGN.md's Canopy Stamp Rule still reserves this for CTAs and warning flags, keep its use scarce, not decorative.
  coffeeDark: '#0E0B08',   // Deep black header — matches website's "midnight"
  brandGold: '#976430',    // Warm Ochre accent (darkened from #D09E6B — the lighter value failed WCAG AA as text, even at large sizes)
  navy: '#17233D',         // Midnight Navy — DESIGN.md: consultation logs and appointment summaries
  sage: '#8FA89B',         // Muted Sage Green — DESIGN.md: category tags, active badge indicators, verified labels
  sageIcon: '#556D60',     // Darkened sage for icon-on-light-tint use (same WCAG reasoning as brandGold above — raw #8FA89B is only ~2.5:1 against white)
  sageLight: '#C2CCC7',    // Lightened sage for text/icons on dark cards (e.g. Telehealth, now navy) — 6.67:1 against the card's prior green shade; recheck if the card background changes again
  textCoffee: '#362820',   // Deep rich text — matches website's "ink" (DESIGN.md Dark Roasted Coffee)
  textMuted: '#6E6259',    // Secondary muted
  textLight: '#786D65',    // Placeholder (darkened from #9E948C — the lighter value failed WCAG AA as text)
  textWhite: '#FFFFFF',
  kraftBorder: '#EBE0D0',  // Subtle craft border — matches website's "cardboard" (DESIGN.md Pressed Kraft Linen)
  accentRed: '#C25E48',    // Urgent / Alert
  accentGold: '#E5A93C',   // Rating / Gold star
  successGreen: '#2E7D32', // Success / confirmed
  ctaBrown: '#8B5A2B',     // Secondary CTA (Add to Cart, Find a Vet) — deliberately off coffee (now navy) to keep the Canopy Stamp budget on genuinely high-priority actions, since these repeat on every product card
  navyTintBg: '#F4F5F8',    // Light navy card/surface tint (e.g. doctor-type review badges)
  navyTintBorder: '#CBD2E1',
  navyTintBadgeBg: '#DEE3ED',
  navyTintText: '#263964',
  sageTintBg: '#F5F7F6',     // Light sage card/surface tint (e.g. product-type review badges)
  sageTintBorder: '#D3D9D6',
  sageTintBadgeBg: '#E3E8E5',
  sageTintText: '#3C4D45',
  accentRedTintBg: '#FBF4F2',     // Light accentRed card/surface tint (e.g. error banners) — replaces raw Tailwind-style red hex like #FEE2E2
  accentRedTintBorder: '#F0D7D1',
  accentRedTintText: '#7E3D2F',   // Darkened accentRed for text-on-tint use — 7.4:1 against accentRedTintBg
  accentGoldTintBg: '#FBF0DC',    // Light accentGold/rating tint (e.g. rating badges) — replaces raw Tailwind-style amber hex like #FEF3C7; pair with brandGold for text
};
