import "server-only"

import fs from "fs"
import path from "path"
import { HttpTypes } from "@medusajs/types"

const DEFAULT_EDITORIAL_FALLBACK = "/images/hero-editorial.jpg"
const SUPPORTED_EXTENSIONS = ["webp", "jpg", "jpeg", "png"] as const

function findLocalHeroFile(
  stem: "hero-desktop" | "hero-mobile"
): string | null {
  const candidateDirs = [
    path.join(process.cwd(), "public", "images", "hero"),
    path.join(process.cwd(), "storefront", "public", "images", "hero"),
  ]

  for (const dir of candidateDirs) {
    for (const ext of SUPPORTED_EXTENSIONS) {
      const filename = `${stem}.${ext}`
      try {
        if (fs.existsSync(path.join(dir, filename))) {
          // Clean local public path (no query string) so next/image optimizes natively without localPatterns
          return `/images/hero/${filename}`
        }
      } catch {
        // Ignore fs errors in restricted environments and continue fallback resolution
      }
    }
  }

  return null
}

export function resolveHeroImages(
  heroProduct: HttpTypes.StoreProduct | null,
  existingFallbackImage?: string | null
): {
  desktopImage: string
  mobileImage: string
} {
  const meta =
    heroProduct?.metadata && typeof heroProduct.metadata === "object"
      ? (heroProduct.metadata as Record<string, unknown>)
      : null

  // 1) Medusa Product Metadata Overrides
  const metaDesktop =
    (typeof meta?.hero_desktop_image === "string" &&
      meta.hero_desktop_image.trim()) ||
    (typeof meta?.hero_image === "string" && meta.hero_image.trim()) ||
    ""

  const metaMobile =
    typeof meta?.hero_mobile_image === "string" && meta.hero_mobile_image.trim()
      ? meta.hero_mobile_image.trim()
      : ""

  // 2) Local Static Folder Auto-Discovery (storefront/public/images/hero/)
  const localDesktop = metaDesktop ? null : findLocalHeroFile("hero-desktop")
  const localMobile = metaMobile ? null : findLocalHeroFile("hero-mobile")

  // 3) Catalog Product Image Fallback
  const firstProductImageUrl =
    heroProduct?.images?.find((img) => Boolean(img?.url?.trim()))?.url?.trim() ||
    ""
  const productThumbnailUrl = heroProduct?.thumbnail?.trim() || ""
  const cleanExistingFallback = existingFallbackImage?.trim() || ""

  const desktopFallback =
    cleanExistingFallback ||
    firstProductImageUrl ||
    productThumbnailUrl ||
    DEFAULT_EDITORIAL_FALLBACK

  // Mobile prefers heroProduct.images[0].url (native 4:5 portrait) before generic fallback
  const mobileFallback =
    firstProductImageUrl ||
    productThumbnailUrl ||
    cleanExistingFallback ||
    DEFAULT_EDITORIAL_FALLBACK

  return {
    desktopImage: metaDesktop || localDesktop || desktopFallback,
    mobileImage: metaMobile || localMobile || mobileFallback,
  }
}
