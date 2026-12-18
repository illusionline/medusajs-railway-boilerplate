import { PRIMARY_PRODUCTION_ORIGIN } from "@lib/util/seo-domain"
import type { MetadataRoute } from "next"

export const dynamic = "force-dynamic"

type SitemapProductSummary = {
  handle?: string | null
  updated_at?: string | null
}

async function fetchPublishedProductsForSitemap(): Promise<
  SitemapProductSummary[]
> {
  const backendUrl = (process.env.MEDUSA_BACKEND_URL || "")
    .trim()
    .replace(/\/+$/, "")
  const publishableKey = (
    process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || ""
  ).trim()

  if (!backendUrl) {
    return []
  }

  const allProducts: SitemapProductSummary[] = []
  const pageSize = 200
  const maxPages = 5

  try {
    for (let page = 0; page < maxPages; page++) {
      const offset = page * pageSize
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 6000)

      try {
        const res = await fetch(
          `${backendUrl}/store/products?limit=${pageSize}&offset=${offset}&fields=handle,updated_at`,
          {
            method: "GET",
            headers: publishableKey
              ? { "x-publishable-api-key": publishableKey }
              : {},
            cache: "no-store",
            signal: controller.signal,
          }
        )

        if (!res.ok) {
          break
        }

        const payload = (await res.json()) as {
          products?: SitemapProductSummary[]
          count?: number
        }

        const batch = Array.isArray(payload.products) ? payload.products : []
        allProducts.push(...batch)

        const totalCount =
          typeof payload.count === "number" ? payload.count : batch.length
        if (batch.length < pageSize || allProducts.length >= totalCount) {
          break
        }
      } finally {
        clearTimeout(timer)
      }
    }
  } catch {
    // Gracefully degrade to static core routes if Medusa backend is temporarily unreachable
  }

  return allProducts
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date()

  const coreEntries: MetadataRoute.Sitemap = [
    {
      url: `${PRIMARY_PRODUCTION_ORIGIN}/ae`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${PRIMARY_PRODUCTION_ORIGIN}/ae/store`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${PRIMARY_PRODUCTION_ORIGIN}/ae/collections/new-arrivals`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.85,
    },
    {
      url: `${PRIMARY_PRODUCTION_ORIGIN}/ae/collections/evening-gowns`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.85,
    },
    {
      url: `${PRIMARY_PRODUCTION_ORIGIN}/ae/collections/noir-edit`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.85,
    },
    {
      url: `${PRIMARY_PRODUCTION_ORIGIN}/ae/client-care`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${PRIMARY_PRODUCTION_ORIGIN}/ae/policies/terms-of-service`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4,
    },
    {
      url: `${PRIMARY_PRODUCTION_ORIGIN}/ae/policies/privacy-policy`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4,
    },
    {
      url: `${PRIMARY_PRODUCTION_ORIGIN}/ae/policies/refund-policy`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4,
    },
    {
      url: `${PRIMARY_PRODUCTION_ORIGIN}/ae/policies/shipping-policy`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4,
    },
  ]

  const products = await fetchPublishedProductsForSitemap()
  const seenHandles = new Set<string>()
  const productEntries: MetadataRoute.Sitemap = []

  for (const product of products) {
    const handle = (product.handle || "").trim()
    if (!handle || seenHandles.has(handle)) {
      continue
    }
    seenHandles.add(handle)

    const parsedDate = product.updated_at ? new Date(product.updated_at) : now
    const lastModified = Number.isNaN(parsedDate.getTime()) ? now : parsedDate

    productEntries.push({
      url: `${PRIMARY_PRODUCTION_ORIGIN}/ae/products/${encodeURIComponent(
        handle
      )}`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.8,
    })
  }

  return [...coreEntries, ...productEntries]
}
