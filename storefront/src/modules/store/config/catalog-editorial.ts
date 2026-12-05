import { stripCatalogIdentifiers } from "@lib/util/clean-editorial-text"
import { HttpTypes } from "@medusajs/types"

/**
 * Pure TypeScript configuration & helpers for Store, Collection, and Category pages.
 * IMPORTANT: Do NOT add `"use client"` here — imported by both Server and Client components.
 */

export type CatalogSortOption = "created_at" | "price_asc" | "price_desc"

export const CATALOG_SORT_OPTIONS: {
  value: CatalogSortOption
  label: string
}[] = [
  { value: "created_at", label: "Latest Arrivals" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
]

export const CATALOG_SIZE_OPTIONS: {
  value: string
  label: string
  fullWidth?: boolean
}[] = [
  { value: "32", label: "32" },
  { value: "34", label: "34" },
  { value: "36", label: "36" },
  { value: "38", label: "38" },
  { value: "40", label: "40" },
  { value: "42", label: "42" },
  { value: "44", label: "44" },
  { value: "mtm", label: "Made-to-Measure", fullWidth: true },
]

export type AvailabilityFilterValue = "in_stock" | "made_to_measure"

export const CATALOG_AVAILABILITY_OPTIONS: {
  value: AvailabilityFilterValue
  label: string
}[] = [
  { value: "in_stock", label: "Ready to Order" },
  { value: "made_to_measure", label: "Made-to-Measure Tailoring" },
]

export type PriceFilterValue = "under_2500" | "2500_5000" | "over_5000"

export const CATALOG_PRICE_OPTIONS: {
  value: PriceFilterValue
  label: string
  min?: number
  max?: number
}[] = [
  { value: "under_2500", label: "Under AED 2,500", max: 2500 },
  { value: "2500_5000", label: "AED 2,500 – AED 5,000", min: 2500, max: 5000 },
  { value: "over_5000", label: "Above AED 5,000", min: 5000 },
]

export const CATALOG_CAPSULE_OPTIONS: {
  value: string
  label: string
}[] = [
  { value: "new-arrivals", label: "New Arrivals" },
  { value: "evening-gowns", label: "Evening Gowns" },
  { value: "noir-edit", label: "Noir Edit" },
  { value: "made-to-measure", label: "Made-to-Measure" },
]

type EditorialCopyEntry = {
  title: string
  description: string
}

export const CURATED_EDITORIAL_HEADERS: Record<string, EditorialCopyEntry> = {
  all: {
    title: "ALL DRESSES",
    description:
      "Discover the complete ILLUSION eveningwear archive — sculptural corsetry, floor-sweeping silhouettes, and nocturnal couture conceived in our Dubai atelier. Every gown is offered in standard atelier sizing and bespoke Made-to-Measure tailoring.",
  },
  "all-dresses": {
    title: "ALL DRESSES",
    description:
      "Discover the complete ILLUSION eveningwear archive — sculptural corsetry, floor-sweeping silhouettes, and nocturnal couture conceived in our Dubai atelier. Every gown is offered in standard atelier sizing and bespoke Made-to-Measure tailoring.",
  },
  "new-arrivals": {
    title: "NEW ARRIVALS",
    description:
      "Newly unveiled architectural eveningwear from our latest atelier release. Engineered with internal corsetry, luminous hand-finishing, and fluid floor-length drape in both standard sizing and bespoke Made-to-Measure proportions.",
  },
  "evening-gowns": {
    title: "EVENING GOWNS",
    description:
      "Floor-sweeping evening silhouettes defined by precision boning, sculpted waistlines, and dramatic movement. Crafted for black-tie galas, formal soirées, and red-carpet entrances in standard and bespoke measurements.",
  },
  "noir-edit": {
    title: "NOIR EDIT",
    description:
      "An uncompromising study in pure monochrome black and nocturnal shadow. Architectural corsetry, sheer illusion panelling, and jet-black couture drapery tailored to command every room.",
  },
  "made-to-measure": {
    title: "MADE-TO-MEASURE",
    description:
      "Commission any ILLUSION silhouette to your exact bust, waist, hip, height, and hollow-to-hem proportions. Individually pattern-cut and hand-finished by our couturiers for an uncompromising bespoke fit.",
  },
}

export function normalizeSortOption(raw?: string | null): CatalogSortOption {
  if (raw === "price_asc" || raw === "price_desc" || raw === "created_at") {
    return raw
  }
  return "created_at"
}

export function resolveStoreEditorialHeader({
  filter,
  collectionTitle,
  collectionDescription,
  categoryTitle,
  categoryDescription,
  searchQuery,
}: {
  filter?: string | null
  collectionTitle?: string | null
  collectionDescription?: string | null
  categoryTitle?: string | null
  categoryDescription?: string | null
  searchQuery?: string | null
}): {
  title: string
  description: string
  isMadeToMeasure: boolean
} {
  if (searchQuery && searchQuery.trim()) {
    const cleanQ = stripCatalogIdentifiers(searchQuery.trim()) || searchQuery.trim()
    return {
      title: `SEARCH: "${cleanQ}"`,
      description:
        "Showing matching architectural eveningwear silhouettes from the ILLUSION online atelier. Every gown is available in standard atelier sizing and bespoke Made-to-Measure tailoring.",
      isMadeToMeasure: false,
    }
  }

  const normalizedKey = (filter || "").trim().toLowerCase()

  if (normalizedKey && CURATED_EDITORIAL_HEADERS[normalizedKey]) {
    const entry = CURATED_EDITORIAL_HEADERS[normalizedKey]
    return {
      title: entry.title,
      description: entry.description,
      isMadeToMeasure: normalizedKey === "made-to-measure",
    }
  }

  if (collectionTitle) {
    const cleanTitle =
      stripCatalogIdentifiers(collectionTitle) || collectionTitle
    const cleanDesc = stripCatalogIdentifiers(collectionDescription)
    return {
      title: cleanTitle,
      description:
        cleanDesc ||
        `Explore the ${cleanTitle} edit from ILLUSION — architectural eveningwear crafted with structured corsetry and fluid couture drape, available in standard sizing and bespoke Made-to-Measure.`,
      isMadeToMeasure: normalizedKey === "made-to-measure",
    }
  }

  if (categoryTitle) {
    const cleanTitle = stripCatalogIdentifiers(categoryTitle) || categoryTitle
    const cleanDesc = stripCatalogIdentifiers(categoryDescription)
    return {
      title: cleanTitle,
      description:
        cleanDesc ||
        `Explore ${cleanTitle} by ILLUSION — sculptural eveningwear engineered for poised silhouettes and effortless movement, offered in standard atelier sizes and bespoke Made-to-Measure.`,
      isMadeToMeasure: normalizedKey === "made-to-measure",
    }
  }

  return {
    title: CURATED_EDITORIAL_HEADERS.all.title,
    description: CURATED_EDITORIAL_HEADERS.all.description,
    isMadeToMeasure: false,
  }
}

export function resolveCollectionEditorialHeader(
  collection: HttpTypes.StoreCollection
): {
  title: string
  description: string
  isMadeToMeasure: boolean
} {
  const handleKey = (collection.handle || "").trim().toLowerCase()
  const cleanTitle =
    stripCatalogIdentifiers(collection.title) ||
    collection.title ||
    "COLLECTION"

  const rawMetaDesc =
    typeof collection.metadata?.description === "string"
      ? collection.metadata.description
      : typeof collection.metadata?.subtitle === "string"
      ? collection.metadata.subtitle
      : ""
  const cleanMetaDesc = stripCatalogIdentifiers(rawMetaDesc)

  if (cleanMetaDesc) {
    return {
      title: cleanTitle,
      description: cleanMetaDesc,
      isMadeToMeasure: handleKey === "made-to-measure",
    }
  }

  if (handleKey && CURATED_EDITORIAL_HEADERS[handleKey]) {
    return {
      title: cleanTitle,
      description: CURATED_EDITORIAL_HEADERS[handleKey].description,
      isMadeToMeasure: handleKey === "made-to-measure",
    }
  }

  return {
    title: cleanTitle,
    description: `Explore the ${cleanTitle} capsule from ILLUSION — architectural eveningwear crafted with structured corsetry and fluid couture drape, available in standard sizing and bespoke Made-to-Measure.`,
    isMadeToMeasure: handleKey === "made-to-measure",
  }
}

export function resolveCategoryEditorialHeader(
  category: HttpTypes.StoreProductCategory
): {
  title: string
  description: string
  isMadeToMeasure: boolean
} {
  const handleKey = (category.handle || "").trim().toLowerCase()
  const cleanTitle =
    stripCatalogIdentifiers(category.name) || category.name || "CATEGORY"
  const cleanDesc = stripCatalogIdentifiers(category.description)

  if (cleanDesc) {
    return {
      title: cleanTitle,
      description: cleanDesc,
      isMadeToMeasure: handleKey === "made-to-measure",
    }
  }

  if (handleKey && CURATED_EDITORIAL_HEADERS[handleKey]) {
    return {
      title: cleanTitle,
      description: CURATED_EDITORIAL_HEADERS[handleKey].description,
      isMadeToMeasure: handleKey === "made-to-measure",
    }
  }

  return {
    title: cleanTitle,
    description: `Explore ${cleanTitle} by ILLUSION — sculptural eveningwear engineered for poised silhouettes and effortless movement, offered in standard atelier sizes and bespoke Made-to-Measure.`,
    isMadeToMeasure: handleKey === "made-to-measure",
  }
}

export type ParsedCatalogRefinements = {
  selectedSizes: string[]
  availability: AvailabilityFilterValue | null
  price: PriceFilterValue | null
  capsule: string | null
  activeFilterCount: number
}

export function parseCatalogRefinements(raw: {
  sizes?: string | null
  availability?: string | null
  price?: string | null
  capsule?: string | null
}): ParsedCatalogRefinements {
  const validSizeValues = new Set(CATALOG_SIZE_OPTIONS.map((s) => s.value))
  const selectedSizes = (raw.sizes || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s) => validSizeValues.has(s))

  const availability: AvailabilityFilterValue | null =
    raw.availability === "in_stock" || raw.availability === "made_to_measure"
      ? raw.availability
      : null

  const price: PriceFilterValue | null =
    raw.price === "under_2500" ||
    raw.price === "2500_5000" ||
    raw.price === "over_5000"
      ? raw.price
      : null

  const capsule =
    raw.capsule && raw.capsule.trim() ? raw.capsule.trim().toLowerCase() : null

  const activeFilterCount =
    selectedSizes.length +
    (availability ? 1 : 0) +
    (price ? 1 : 0) +
    (capsule ? 1 : 0)

  return {
    selectedSizes,
    availability,
    price,
    capsule,
    activeFilterCount,
  }
}

const NUMERIC_TO_ALPHA_EQUIVALENTS: Record<string, string[]> = {
  "32": ["xxs", "xs"],
  "34": ["xs", "s"],
  "36": ["s"],
  "38": ["m"],
  "40": ["l"],
  "42": ["xl"],
  "44": ["xl", "xxl", "2xl"],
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

export function matchesProductSizeFilter(
  product: HttpTypes.StoreProduct,
  selectedSizes: string[]
): boolean {
  if (!selectedSizes.length) return true

  const tokens = collectProductVariantTokens(product)
  const normalizedNumbers = new Set<string>()
  const normalizedAlpha = new Set<string>()

  for (const token of tokens) {
    const numMatch = token.match(/\b(32|34|36|38|40|42|44)\b/)
    if (numMatch) {
      normalizedNumbers.add(numMatch[1])
    }
    const cleanToken = token.replace(/^size\s*:?\s*/i, "").trim()
    if (/^(xxs|xs|s|m|l|xl|xxl|2xl)$/i.test(cleanToken)) {
      normalizedAlpha.add(cleanToken.toLowerCase())
    }
  }

  const usesNumericSizing = normalizedNumbers.size > 0

  return selectedSizes.some((sz) => {
    if (sz === "mtm") {
      return isMadeToMeasureProduct(product)
    }
    if (usesNumericSizing) {
      return normalizedNumbers.has(sz)
    }
    const alphaCandidates = NUMERIC_TO_ALPHA_EQUIVALENTS[sz] || []
    return alphaCandidates.some((alpha) => normalizedAlpha.has(alpha))
  })
}

export function matchesProductAvailabilityFilter(
  product: HttpTypes.StoreProduct,
  availability: AvailabilityFilterValue | null
): boolean {
  if (!availability) return true

  if (availability === "made_to_measure") {
    return isMadeToMeasureProduct(product)
  }

  // Ready to Order / In Stock
  const variants = product.variants || []
  if (variants.length === 0) return false
  return variants.some(
    (v) =>
      v.manage_inventory === false ||
      v.allow_backorder === true ||
      (typeof v.inventory_quantity === "number" && v.inventory_quantity > 0)
  )
}

export function matchesProductPriceFilter(
  product: HttpTypes.StoreProduct,
  priceFilter: PriceFilterValue | null
): boolean {
  if (!priceFilter) return true

  const amounts = (product.variants || [])
    .map((v) => v?.calculated_price?.calculated_amount)
    .filter(
      (n): n is number => typeof n === "number" && !Number.isNaN(n) && n >= 0
    )

  if (amounts.length === 0) {
    return false
  }

  const amount = Math.min(...amounts)

  switch (priceFilter) {
    case "under_2500":
      return amount < 2500
    case "2500_5000":
      return amount >= 2500 && amount <= 5000
    case "over_5000":
      return amount > 5000
    default:
      return true
  }
}

export function matchesNoirKeywords(product: HttpTypes.StoreProduct): boolean {
  const hay = `${product.title || ""} ${product.subtitle || ""} ${
    product.description || ""
  } ${product.handle || ""}`.toLowerCase()
  return (
    hay.includes("noir") ||
    hay.includes("black") ||
    hay.includes("onyx") ||
    hay.includes("midnight") ||
    hay.includes("obsidian")
  )
}

export function matchesProductCapsuleFilter(
  product: HttpTypes.StoreProduct,
  capsule: string | null
): boolean {
  if (!capsule) return true

  if (capsule === "noir-edit") {
    return matchesNoirKeywords(product)
  }
  if (capsule === "made-to-measure") {
    return isMadeToMeasureProduct(product)
  }
  if (capsule === "evening-gowns" || capsule === "new-arrivals") {
    return true
  }

  // Match against Medusa collection handle or id if passed
  if (
    product.collection?.handle?.toLowerCase() === capsule ||
    product.collection_id?.toLowerCase() === capsule
  ) {
    return true
  }

  return false
}
