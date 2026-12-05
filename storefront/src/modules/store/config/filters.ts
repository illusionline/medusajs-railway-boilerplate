import { HttpTypes } from "@medusajs/types"

/**
 * Shared Store / Collection / Category Filter Configuration & Matching Logic.
 * IMPORTANT: Keep strictly free of `"use client"` so both Server Components
 * (`PaginatedProducts`, page routes) and Client Components (`CatalogUtilityBar`)
 * can import safely without RSC boundary proxy issues.
 */

/* ============================================================================
   1. SIZE (2×4 Grid — 32..46, No Made-to-Measure Button)
============================================================================ */
export const FILTER_SIZE_OPTIONS = [
  "32",
  "34",
  "36",
  "38",
  "40",
  "42",
  "44",
  "46",
] as const

export type FilterSizeValue = (typeof FILTER_SIZE_OPTIONS)[number]

/* ============================================================================
   2. COLOUR (16 Solid Circular Swatches in Exact Babyboo Order)
============================================================================ */
export type FilterColourOption = {
  value: string
  label: string
  hex: string
  hasBorder?: boolean
}

export const FILTER_COLOUR_OPTIONS: FilterColourOption[] = [
  { value: "white", label: "White", hex: "#FFFFFF", hasBorder: true },
  { value: "black", label: "Black", hex: "#000000" },
  { value: "yellow", label: "Yellow", hex: "#F5E1B5" },
  { value: "burgundy", label: "Burgundy", hex: "#5B111B" },
  { value: "plum-brown", label: "Plum Brown", hex: "#3F2327" },
  { value: "red", label: "Red", hex: "#C10E1A" },
  { value: "blue", label: "Blue", hex: "#0066CC" },
  { value: "green", label: "Green", hex: "#95C949" },
  { value: "pink", label: "Pink", hex: "#F3B0CE" },
  { value: "brown", label: "Brown", hex: "#6E4736" },
  { value: "orange", label: "Orange", hex: "#FFB536" },
  { value: "gold", label: "Gold", hex: "#CFB38B" },
  { value: "purple", label: "Purple", hex: "#D6C4EB" },
  { value: "neutral", label: "Neutral", hex: "#EBE0D0" },
  { value: "silver", label: "Silver", hex: "#C4C7CA" },
  { value: "grey", label: "Grey", hex: "#888B8D" },
]

/* ============================================================================
   3. PRICE (4 Inclusive AED Bands — Inclusive <= and >= Boundaries)
============================================================================ */
export type FilterPriceBandValue =
  | "under-1500"
  | "1500-2000"
  | "2000-2500"
  | "above-2500"

export type FilterPriceBandOption = {
  value: FilterPriceBandValue
  label: string
  min?: number
  max?: number
}

export const FILTER_PRICE_OPTIONS: FilterPriceBandOption[] = [
  { value: "under-1500", label: "Under AED 1,500", max: 1500 },
  { value: "1500-2000", label: "AED 1,500 – AED 2,000", min: 1500, max: 2000 },
  { value: "2000-2500", label: "AED 2,000 – AED 2,500", min: 2000, max: 2500 },
  { value: "above-2500", label: "Above AED 2,500", min: 2500 },
]

/* ============================================================================
   4. LENGTH (3 Checkbox Options)
============================================================================ */
export type FilterLengthValue = "mini" | "midi" | "maxi"

export const FILTER_LENGTH_OPTIONS: {
  value: FilterLengthValue
  label: string
}[] = [
  { value: "mini", label: "Mini" },
  { value: "midi", label: "Midi" },
  { value: "maxi", label: "Maxi" },
]

/* ============================================================================
   5. FABRIC (5 Checkbox Options)
============================================================================ */
export type FilterFabricValue =
  | "crepe"
  | "satin"
  | "lace"
  | "mesh"
  | "embellished"

export const FILTER_FABRIC_OPTIONS: {
  value: FilterFabricValue
  label: string
}[] = [
  { value: "crepe", label: "Crepe" },
  { value: "satin", label: "Satin" },
  { value: "lace", label: "Lace" },
  { value: "mesh", label: "Mesh" },
  { value: "embellished", label: "Embellished" },
]

/* ============================================================================
   6. AVAILABILITY & CATEGORY / COLLECTION
============================================================================ */
export type FilterAvailabilityValue = "in_stock" | "made_to_measure"

export const FILTER_AVAILABILITY_OPTIONS: {
  value: FilterAvailabilityValue
  label: string
}[] = [
  { value: "in_stock", label: "Ready to Order" },
  { value: "made_to_measure", label: "Made-to-Measure Tailoring" },
]

export const FILTER_CAPSULE_OPTIONS: {
  value: string
  label: string
}[] = [
  { value: "new-arrivals", label: "New Arrivals" },
  { value: "evening-gowns", label: "Evening Gowns" },
  { value: "noir-edit", label: "Noir Edit" },
  { value: "made-to-measure", label: "Made-to-Measure" },
]

/* ============================================================================
   URL SearchParam Parsing & Serialization Helpers
============================================================================ */
export type RawFilterSearchParams = {
  size?: string | null
  sizes?: string | null
  colour?: string | null
  color?: string | null
  price?: string | null
  length?: string | null
  fabric?: string | null
  availability?: string | null
  capsule?: string | null
}

export type ParsedCatalogFilters = {
  sizes: FilterSizeValue[]
  colours: string[]
  prices: FilterPriceBandValue[]
  lengths: FilterLengthValue[]
  fabrics: FilterFabricValue[]
  availabilities: FilterAvailabilityValue[]
  capsules: string[]
  activeFilterCount: number
}

function splitCsvParam(raw?: string | null): string[] {
  if (!raw) return []
  return Array.from(
    new Set(
      raw
        .split(",")
        .map((token) => token.trim().toLowerCase())
        .filter(Boolean)
    )
  )
}

const VALID_SIZES = new Set<string>(FILTER_SIZE_OPTIONS)
const VALID_COLOURS = new Set<string>(FILTER_COLOUR_OPTIONS.map((c) => c.value))
const VALID_PRICES = new Set<string>(FILTER_PRICE_OPTIONS.map((p) => p.value))
const VALID_LENGTHS = new Set<string>(FILTER_LENGTH_OPTIONS.map((l) => l.value))
const VALID_FABRICS = new Set<string>(FILTER_FABRIC_OPTIONS.map((f) => f.value))
const VALID_AVAILABILITIES = new Set<string>(
  FILTER_AVAILABILITY_OPTIONS.map((a) => a.value)
)

export function parseCatalogFilters(
  raw: RawFilterSearchParams
): ParsedCatalogFilters {
  const rawSizeStr = raw.size || raw.sizes || null
  const rawColourStr = raw.colour || raw.color || null

  const sizes = splitCsvParam(rawSizeStr).filter((v): v is FilterSizeValue =>
    VALID_SIZES.has(v)
  )
  const colours = splitCsvParam(rawColourStr).filter((v) =>
    VALID_COLOURS.has(v)
  )
  const prices = splitCsvParam(raw.price).filter(
    (v): v is FilterPriceBandValue => VALID_PRICES.has(v)
  )
  const lengths = splitCsvParam(raw.length).filter(
    (v): v is FilterLengthValue => VALID_LENGTHS.has(v)
  )
  const fabrics = splitCsvParam(raw.fabric).filter(
    (v): v is FilterFabricValue => VALID_FABRICS.has(v)
  )
  const availabilities = splitCsvParam(raw.availability).filter(
    (v): v is FilterAvailabilityValue => VALID_AVAILABILITIES.has(v)
  )
  const capsules = splitCsvParam(raw.capsule)

  const activeFilterCount =
    sizes.length +
    colours.length +
    prices.length +
    lengths.length +
    fabrics.length +
    availabilities.length +
    capsules.length

  return {
    sizes,
    colours,
    prices,
    lengths,
    fabrics,
    availabilities,
    capsules,
    activeFilterCount,
  }
}

/* ============================================================================
   Smart Product Matching Logic
   - OR logic within the same section
   - AND logic across different sections
============================================================================ */

const NUMERIC_TO_ALPHA_SIZES: Record<FilterSizeValue, string[]> = {
  "32": ["xxs", "xs"],
  "34": ["xs", "s"],
  "36": ["s"],
  "38": ["m"],
  "40": ["l"],
  "42": ["xl"],
  "44": ["xl", "xxl", "2xl"],
  "46": ["xxl", "2xl", "3xl"],
}

function collectProductVariantTokens(product: HttpTypes.StoreProduct): string[] {
  const tokens: string[] = []
  for (const variant of product.variants || []) {
    if (variant.title) {
      tokens.push(variant.title.trim().toLowerCase())
    }
    for (const opt of variant.options || []) {
      if (opt.value) {
        tokens.push(opt.value.trim().toLowerCase())
      }
    }
  }
  for (const option of product.options || []) {
    for (const val of option.values || []) {
      if (val.value) {
        tokens.push(val.value.trim().toLowerCase())
      }
    }
  }
  return tokens
}

export function isMadeToMeasureProduct(product: HttpTypes.StoreProduct): boolean {
  const tokens = collectProductVariantTokens(product)
  return tokens.some(
    (t) =>
      t.includes("custom") ||
      t.includes("made-to-measure") ||
      t.includes("made to measure") ||
      t.includes("bespoke")
  )
}

export function matchesSizeSection(
  product: HttpTypes.StoreProduct,
  selectedSizes: FilterSizeValue[]
): boolean {
  if (selectedSizes.length === 0) return true

  const tokens = collectProductVariantTokens(product)
  const normalizedNumbers = new Set<string>()
  const normalizedAlpha = new Set<string>()

  for (const token of tokens) {
    const numMatch = token.match(/\b(32|34|36|38|40|42|44|46)\b/)
    if (numMatch) {
      normalizedNumbers.add(numMatch[1])
    }
    const cleanToken = token.replace(/^size\s*:?\s*/i, "").trim()
    if (/^(xxs|xs|s|m|l|xl|xxl|2xl|3xl)$/i.test(cleanToken)) {
      normalizedAlpha.add(cleanToken.toLowerCase())
    }
  }

  // If product has explicit numeric sizes (32..46), match against them directly
  if (normalizedNumbers.size > 0) {
    return selectedSizes.some((sz) => normalizedNumbers.has(sz))
  }

  // If product uses alpha sizes (XS..3XL), map EU numeric sizes to alpha equivalents
  if (normalizedAlpha.size > 0) {
    return selectedSizes.some((sz) =>
      (NUMERIC_TO_ALPHA_SIZES[sz] || []).some((alpha) =>
        normalizedAlpha.has(alpha)
      )
    )
  }

  // Fallback for single/default variant products without explicit size breakdown yet
  return true
}

const COLOUR_SYNONYM_PATTERNS: Record<string, RegExp> = {
  white: /\b(white|ivory|alabaster|bridal|cream|pearl|ecru|off[- ]white)\b/i,
  black: /\b(black|noir|onyx|obsidian|ebony|jet)\b/i,
  yellow: /\b(yellow|lemon|butter|canary|marigold|citrine|gold[- ]yellow)\b/i,
  burgundy: /\b(burgundy|wine|bordeaux|maroon|merlot|oxblood|garnet)\b/i,
  "plum-brown":
    /\b(plum[- ]brown|plum|espresso|chocolate|aubergine|mahogany|cocoa|mocha)\b/i,
  red: /\b(red|crimson|scarlet|ruby|cherry|vermilion|rouge)\b/i,
  blue: /\b(blue|azure|navy|cobalt|sapphire|cerulean|indigo|royal\s+blue|sky\s+blue|baby\s+blue|midnight\s+blue|teal)\b/i,
  green:
    /\b(green|emerald|olive|sage|lime|chartreuse|jade|forest|mint|pistachio)\b/i,
  pink: /\b(pink|blush|rose|fuchsia|magenta|petal|dusty\s+rose|peony|raspberry)\b/i,
  brown:
    /\b(brown|bronze|chestnut|caramel|cinnamon|sienna|coffee|walnut|cognac)\b/i,
  orange:
    /\b(orange|tangerine|rust|terracotta|apricot|peach|amber|mandarin|copper)\b/i,
  gold: /\b(gold|golden|champagne|gilded)\b/i,
  purple:
    /\b(purple|lavender|lilac|violet|amethyst|orchid|mauve|periwinkle|wisteria)\b/i,
  neutral:
    /\b(neutral|champagne|nude|beige|taupe|sand|oatmeal|stone|latte|camel|fawn)\b/i,
  silver: /\b(silver|metallic|platinum|chrome|pewter|gunmetal)\b/i,
  grey: /\b(grey|gray|charcoal|slate|ash|dove|graphite|smoke)\b/i,
}

function buildProductColourHaystack(product: HttpTypes.StoreProduct): {
  explicitText: string
  fullText: string
} {
  const explicitParts: string[] = []
  const metaColour = product.metadata?.colour ?? product.metadata?.color
  if (typeof metaColour === "string" && metaColour.trim()) {
    explicitParts.push(metaColour.trim())
  } else if (Array.isArray(metaColour)) {
    explicitParts.push(...metaColour.map((v) => String(v)))
  }

  // Collect explicit Colour/Color product options & variant option values
  const colourOptionIds = new Set<string>()
  for (const opt of product.options || []) {
    if (opt.title && /colou?r|shade|hue/i.test(opt.title)) {
      if (opt.id) colourOptionIds.add(opt.id)
      for (const val of opt.values || []) {
        if (val.value) explicitParts.push(val.value)
      }
    }
  }
  for (const variant of product.variants || []) {
    for (const vOpt of variant.options || []) {
      if (
        (vOpt.option_id && colourOptionIds.has(vOpt.option_id)) ||
        (vOpt.option?.title && /colou?r|shade|hue/i.test(vOpt.option.title))
      ) {
        if (vOpt.value) explicitParts.push(vOpt.value)
      }
    }
  }

  const tagParts = (product.tags || [])
    .map((t) => t?.value || "")
    .filter(Boolean)

  // Strip "black-tie" / "black tie" from body description so non-black formal gowns don't false-match Black
  const sanitizedDesc = (product.description || "").replace(
    /\bblack[- ]tie\b/gi,
    " "
  )

  const fullText = [
    ...explicitParts,
    ...tagParts,
    product.title || "",
    product.subtitle || "",
    (product.handle || "").replace(/-/g, " "),
    sanitizedDesc,
  ].join(" ")

  return {
    explicitText: explicitParts.join(" "),
    fullText,
  }
}

export function matchesColourSection(
  product: HttpTypes.StoreProduct,
  selectedColours: string[]
): boolean {
  if (selectedColours.length === 0) return true

  const { explicitText, fullText } = buildProductColourHaystack(product)

  // If explicit metadata.colour / Colour option exists, test explicit field first (with fallback to fullText if empty)
  const targetText = explicitText.trim() ? `${explicitText} ${product.title || ""}` : fullText

  return selectedColours.some((colourKey) => {
    const pattern = COLOUR_SYNONYM_PATTERNS[colourKey]
    if (!pattern) {
      return targetText.toLowerCase().includes(colourKey.toLowerCase())
    }
    return pattern.test(targetText)
  })
}

/**
 * Canonical AED price extractor:
 * Medusa v2 stores AED `calculated_amount` in major AED units (e.g. `1500` = AED 1,500).
 */
export function getCanonicalProductPriceAed(
  product: HttpTypes.StoreProduct
): number | null {
  const amounts = (product.variants || [])
    .map((v) => v?.calculated_price?.calculated_amount)
    .filter(
      (n): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0
    )

  if (amounts.length === 0) {
    return null
  }

  return Math.min(...amounts)
}

export function matchesPriceSection(
  product: HttpTypes.StoreProduct,
  selectedPrices: FilterPriceBandValue[]
): boolean {
  if (selectedPrices.length === 0) return true

  const priceAed = getCanonicalProductPriceAed(product)
  if (priceAed === null) return false

  // OR logic across selected bands, inclusive of both min and max boundaries
  return selectedPrices.some((band) => {
    switch (band) {
      case "under-1500":
        return priceAed <= 1500
      case "1500-2000":
        return priceAed >= 1500 && priceAed <= 2000
      case "2000-2500":
        return priceAed >= 2000 && priceAed <= 2500
      case "above-2500":
        return priceAed >= 2500
      default:
        return false
    }
  })
}

export function matchesLengthSection(
  product: HttpTypes.StoreProduct,
  selectedLengths: FilterLengthValue[]
): boolean {
  if (selectedLengths.length === 0) return true

  const metaLength =
    typeof product.metadata?.length === "string"
      ? product.metadata.length.trim().toLowerCase()
      : ""

  if (metaLength) {
    return selectedLengths.some((len) => metaLength.includes(len))
  }

  const tagText = (product.tags || []).map((t) => t?.value || "").join(" ")
  const text = [
    tagText,
    product.title || "",
    product.subtitle || "",
    (product.handle || "").replace(/-/g, " "),
    product.description || "",
  ].join(" ")

  const isExplicitMini = /\b(mini|minidress|micro)\b/i.test(text)
  const isExplicitMidi =
    /\b(midi|mididress|tea[- ]length|calf[- ]length|knee[- ]length)\b/i.test(
      text
    )
  const isExplicitMaxi = /\b(maxi|maxidress)\b/i.test(text)
  const isGownSilhouette =
    /\b(floor[- ]length|floor[- ]sweeping|full[- ]length|gown|mermaid|train)\b/i.test(
      text
    )

  return selectedLengths.some((len) => {
    if (len === "mini") return isExplicitMini
    if (len === "midi") return isExplicitMidi
    if (len === "maxi") {
      return isExplicitMaxi || (!isExplicitMini && !isExplicitMidi && isGownSilhouette)
    }
    return false
  })
}

const FABRIC_SYNONYM_PATTERNS: Record<FilterFabricValue, RegExp> = {
  crepe: /\b(crepe|crêpe)\b/i,
  satin: /\b(satin|silk|charmeuse|duchesse)\b/i,
  lace: /\b(lace|guipure|chantilly)\b/i,
  mesh: /\b(mesh|tulle|illusion|organza)\b/i,
  embellished:
    /\b(embellished|embellishment|sequin|sequins|sequined|beaded|beading|crystal|crystals|fringe|fringed|rhinestone|rhinestones|diamante|diamanté|hand[- ]beaded)\b/i,
}

export function matchesFabricSection(
  product: HttpTypes.StoreProduct,
  selectedFabrics: FilterFabricValue[]
): boolean {
  if (selectedFabrics.length === 0) return true

  const metaFabric =
    typeof product.metadata?.fabric === "string"
      ? product.metadata.fabric
      : Array.isArray(product.metadata?.fabric)
      ? product.metadata.fabric.map(String).join(" ")
      : ""

  const tagText = (product.tags || []).map((t) => t?.value || "").join(" ")
  const text = [
    metaFabric,
    product.material || "",
    tagText,
    product.title || "",
    product.subtitle || "",
    (product.handle || "").replace(/-/g, " "),
    product.description || "",
  ].join(" ")

  return selectedFabrics.some((fabricKey) =>
    FABRIC_SYNONYM_PATTERNS[fabricKey].test(text)
  )
}

export function matchesAvailabilitySection(
  product: HttpTypes.StoreProduct,
  selectedAvailabilities: FilterAvailabilityValue[]
): boolean {
  if (selectedAvailabilities.length === 0) return true

  return selectedAvailabilities.some((avail) => {
    if (avail === "made_to_measure") {
      return isMadeToMeasureProduct(product)
    }
    if (avail === "in_stock") {
      const variants = product.variants || []
      if (variants.length === 0) return false
      return variants.some(
        (v) =>
          v.manage_inventory === false ||
          v.allow_backorder === true ||
          (typeof v.inventory_quantity === "number" && v.inventory_quantity > 0)
      )
    }
    return false
  })
}

export function matchesNoirKeywords(product: HttpTypes.StoreProduct): boolean {
  return COLOUR_SYNONYM_PATTERNS.black.test(
    buildProductColourHaystack(product).fullText
  )
}

export function matchesCapsuleSection(
  product: HttpTypes.StoreProduct,
  selectedCapsules: string[]
): boolean {
  if (selectedCapsules.length === 0) return true

  return selectedCapsules.some((cap) => {
    if (cap === "noir-edit") {
      return matchesNoirKeywords(product)
    }
    if (cap === "made-to-measure") {
      return isMadeToMeasureProduct(product)
    }
    if (cap === "evening-gowns" || cap === "new-arrivals") {
      return true
    }
    if (
      product.collection?.handle?.toLowerCase() === cap ||
      product.collection_id?.toLowerCase() === cap
    ) {
      return true
    }
    return false
  })
}

/**
 * Combined multi-section product filter:
 * - OR logic within each section
 * - AND logic across sections
 */
export function matchesAllCatalogFilters(
  product: HttpTypes.StoreProduct,
  filters: ParsedCatalogFilters
): boolean {
  if (filters.activeFilterCount === 0) return true

  return (
    matchesSizeSection(product, filters.sizes) &&
    matchesColourSection(product, filters.colours) &&
    matchesPriceSection(product, filters.prices) &&
    matchesLengthSection(product, filters.lengths) &&
    matchesFabricSection(product, filters.fabrics) &&
    matchesAvailabilitySection(product, filters.availabilities) &&
    matchesCapsuleSection(product, filters.capsules)
  )
}
