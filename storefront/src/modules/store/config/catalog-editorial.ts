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
      "Discover the complete ILLUSION eveningwear archive — sculptural corsetry, floor-sweeping silhouettes, and nocturnal couture crafted in standard ready-to-wear sizing.",
  },
  "all-dresses": {
    title: "ALL DRESSES",
    description:
      "Discover the complete ILLUSION eveningwear archive — sculptural corsetry, floor-sweeping silhouettes, and nocturnal couture crafted in standard ready-to-wear sizing.",
  },
  "new-arrivals": {
    title: "NEW ARRIVALS",
    description:
      "Newly unveiled architectural eveningwear from our latest seasonal release. Engineered with internal corsetry, luminous hand-finishing, and fluid floor-length drape.",
  },
  "evening-gowns": {
    title: "EVENING GOWNS",
    description:
      "Floor-sweeping evening silhouettes defined by precision boning, sculpted waistlines, and dramatic movement. Crafted for black-tie galas, formal soirées, and red-carpet entrances.",
  },
  "noir-edit": {
    title: "NOIR EDIT",
    description:
      "An uncompromising study in pure monochrome black and nocturnal shadow. Architectural corsetry, sheer illusion panelling, and jet-black couture drapery cut to command every room.",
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
} {
  if (searchQuery && searchQuery.trim()) {
    const cleanQ =
      stripCatalogIdentifiers(searchQuery.trim()) || searchQuery.trim()
    return {
      title: `SEARCH: "${cleanQ}"`,
      description:
        "Showing matching architectural eveningwear silhouettes from the ILLUSION collection.",
    }
  }

  const normalizedKey = (filter || "").trim().toLowerCase()

  if (normalizedKey && CURATED_EDITORIAL_HEADERS[normalizedKey]) {
    const entry = CURATED_EDITORIAL_HEADERS[normalizedKey]
    return {
      title: entry.title,
      description: entry.description,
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
        `Explore the ${cleanTitle} edit from ILLUSION — architectural eveningwear crafted with structured corsetry and fluid couture drape.`,
    }
  }

  if (categoryTitle) {
    const cleanTitle = stripCatalogIdentifiers(categoryTitle) || categoryTitle
    const cleanDesc = stripCatalogIdentifiers(categoryDescription)
    return {
      title: cleanTitle,
      description:
        cleanDesc ||
        `Explore ${cleanTitle} by ILLUSION — sculptural eveningwear engineered for poised silhouettes and effortless movement.`,
    }
  }

  return {
    title: CURATED_EDITORIAL_HEADERS.all.title,
    description: CURATED_EDITORIAL_HEADERS.all.description,
  }
}

export function resolveCollectionEditorialHeader(
  collection: HttpTypes.StoreCollection
): {
  title: string
  description: string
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
    }
  }

  if (handleKey && CURATED_EDITORIAL_HEADERS[handleKey]) {
    return {
      title: cleanTitle,
      description: CURATED_EDITORIAL_HEADERS[handleKey].description,
    }
  }

  return {
    title: cleanTitle,
    description: `Explore the ${cleanTitle} capsule from ILLUSION — architectural eveningwear crafted with structured corsetry and fluid couture drape.`,
  }
}

export function resolveCategoryEditorialHeader(
  category: HttpTypes.StoreProductCategory
): {
  title: string
  description: string
} {
  const handleKey = (category.handle || "").trim().toLowerCase()
  const cleanTitle =
    stripCatalogIdentifiers(category.name) || category.name || "CATEGORY"
  const cleanDesc = stripCatalogIdentifiers(category.description)

  if (cleanDesc) {
    return {
      title: cleanTitle,
      description: cleanDesc,
    }
  }

  if (handleKey && CURATED_EDITORIAL_HEADERS[handleKey]) {
    return {
      title: cleanTitle,
      description: CURATED_EDITORIAL_HEADERS[handleKey].description,
    }
  }

  return {
    title: cleanTitle,
    description: `Explore ${cleanTitle} by ILLUSION — sculptural eveningwear engineered for poised silhouettes and effortless movement.`,
  }
}
