import { stripCatalogIdentifiers } from "@lib/util/clean-editorial-text"
import { HttpTypes } from "@medusajs/types"

/**
 * Pure TypeScript configuration & editorial header resolvers for Store, Collection, and Category pages.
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
    const cleanQ =
      stripCatalogIdentifiers(searchQuery.trim()) || searchQuery.trim()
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
