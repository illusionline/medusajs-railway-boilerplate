import "server-only"

import fs from "fs"
import path from "path"
import { listProducts } from "@lib/data/products"
import {
  cleanEditorialDescription,
  stripCatalogIdentifiers,
} from "@lib/util/clean-editorial-text"
import { HttpTypes } from "@medusajs/types"
import {
  getHeroManifestEntries,
  lookupHeroManifestAsset,
} from "./hero-manifest"

const DEFAULT_EDITORIAL_FALLBACK = "/images/hero-editorial.jpg"
const DEFAULT_HERO_KICKER = "COLLECTION I — NOCTURNE"
const DEFAULT_HERO_TITLE = "ARCHITECTURAL\nEVENINGWEAR"
const DEFAULT_HERO_SUBTITLE =
  "Sculpted evening silhouettes crafted\nwith architectural precision."
const DEFAULT_HERO_CTA = "SHOP THE GOWN"

const IMAGE_EXT_REGEX = /\.(webp|avif|jpg|jpeg|png)$/i

export type HeroJsonConfig = {
  handle?: string
  desktopImage?: string
  mobileImage?: string
  objectPosition?: string
  kicker?: string
  title?: string
  subtitle?: string
  ctaText?: string
  href?: string
}

export type ResolvedHomepageHero = {
  heroProduct: HttpTypes.StoreProduct | null
  href: string
  desktopImage: string
  desktopWidth: number
  desktopHeight: number
  desktopBlurDataURL: string | null
  mobileImage: string
  mobileWidth: number
  mobileHeight: number
  mobileBlurDataURL: string | null
  objectPosition: string | null
  imageAlt: string
  kicker: string
  title: string
  subtitle: string
  ctaLabel: string
}

type HandleDesktopCandidate = {
  handle: string
  publicPath: string
  mtimeMs: number
  isExplicitDesktop: boolean
  extRank: number
}

type ScannedHeroDirectory = {
  heroJson: HeroJsonConfig | null
  topHandleDesktop: HandleDesktopCandidate | null
  desktopByHandle: Map<string, string>
  mobileByHandle: Map<string, string>
  legacyDesktop: string | null
  legacyMobile: string | null
}

function getExtRank(filename: string): number {
  const lower = filename.toLowerCase()
  if (lower.endsWith(".webp")) return 5
  if (lower.endsWith(".avif")) return 4
  if (lower.endsWith(".jpg")) return 3
  if (lower.endsWith(".jpeg")) return 2
  if (lower.endsWith(".png")) return 1
  return 0
}

function resolveHeroPublicDirectory(): string | null {
  const candidates = [
    path.join(process.cwd(), "public", "images", "hero"),
    path.join(process.cwd(), "storefront", "public", "images", "hero"),
  ]

  for (const dir of candidates) {
    try {
      if (fs.existsSync(dir) && fs.statSync(dir).isDirectory()) {
        return dir
      }
    } catch {
      // ignore fs errors in restricted runtimes
    }
  }

  return null
}

function scanHeroDirectory(): ScannedHeroDirectory {
  const empty: ScannedHeroDirectory = {
    heroJson: null,
    topHandleDesktop: null,
    desktopByHandle: new Map(),
    mobileByHandle: new Map(),
    legacyDesktop: null,
    legacyMobile: null,
  }

  const dir = resolveHeroPublicDirectory()

  // Optional hero.json override
  if (dir) {
    const heroJsonPath = path.join(dir, "hero.json")
    try {
      if (fs.existsSync(heroJsonPath)) {
        const raw = fs.readFileSync(heroJsonPath, "utf8").trim()
        if (raw) {
          const parsed = JSON.parse(raw)
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            empty.heroJson = parsed as HeroJsonConfig
          }
        }
      }
    } catch {
      // ignore malformed hero.json and continue safe filename scan
    }
  }

  // Deduplicate by lowercase basename (preferring build-time pre-optimized .webp entries)
  const dedupedByStem = new Map<
    string,
    {
      name: string
      publicPath: string
      mtimeMs: number
      extRank: number
    }
  >()

  for (const entry of getHeroManifestEntries()) {
    const stem = entry.filename.replace(IMAGE_EXT_REGEX, "")
    const key = stem.toLowerCase()
    if (!key) continue
    dedupedByStem.set(key, {
      name: entry.filename,
      publicPath: entry.src,
      mtimeMs: 0,
      extRank: getExtRank(entry.filename),
    })
  }

  if (dir) {
    let entries: string[] = []
    try {
      entries = fs.readdirSync(dir)
    } catch {
      entries = []
    }

    for (const name of entries) {
      if (!name || name.startsWith(".")) continue
      const lower = name.toLowerCase()
      if (lower === "readme.md" || lower === "hero.json") continue
      if (!IMAGE_EXT_REGEX.test(name)) continue

      try {
        const stat = fs.statSync(path.join(dir, name))
        if (!stat.isFile()) continue
        const stem = name.replace(IMAGE_EXT_REGEX, "")
        const key = stem.toLowerCase()
        if (!key) continue

        const manifestMatch = lookupHeroManifestAsset(name)
        const rank = getExtRank(name)
        const existing = dedupedByStem.get(key)

        if (!existing || rank > existing.extRank) {
          dedupedByStem.set(key, {
            name: manifestMatch?.filename || name,
            publicPath:
              manifestMatch && manifestMatch.filename.toLowerCase() === lower
                ? manifestMatch.src
                : `/images/hero/${name}`,
            mtimeMs: stat.mtimeMs,
            extRank: rank,
          })
        } else if (rank === existing.extRank && stat.mtimeMs > existing.mtimeMs) {
          existing.mtimeMs = stat.mtimeMs
        }
      } catch {
        // ignore unreadable entry
      }
    }
  }

  const fileInfos = Array.from(dedupedByStem.values())

  // Sort all discovered images newest-first (deterministic tie-breaker on extension rank)
  fileInfos.sort((a, b) => {
    if (Math.abs(b.mtimeMs - a.mtimeMs) >= 5) {
      return b.mtimeMs - a.mtimeMs
    }
    if (b.extRank !== a.extRank) {
      return b.extRank - a.extRank
    }
    return a.name.localeCompare(b.name)
  })

  const handleDesktopCandidates: HandleDesktopCandidate[] = []

  for (const info of fileInfos) {
    const publicPath = info.publicPath
    const stem = info.name.replace(IMAGE_EXT_REGEX, "")
    const lowerStem = stem.toLowerCase()

    if (lowerStem === "hero-desktop") {
      if (!empty.legacyDesktop) {
        empty.legacyDesktop = publicPath
      }
      continue
    }

    if (lowerStem === "hero-mobile") {
      if (!empty.legacyMobile) {
        empty.legacyMobile = publicPath
      }
      continue
    }

    if (lowerStem.endsWith("--mobile")) {
      const handle = stem.slice(0, -8).trim().toLowerCase()
      if (handle && handle !== "hero" && !empty.mobileByHandle.has(handle)) {
        empty.mobileByHandle.set(handle, publicPath)
      }
      continue
    }

    if (lowerStem.endsWith("--desktop")) {
      const handle = stem.slice(0, -9).trim().toLowerCase()
      if (handle && handle !== "hero") {
        handleDesktopCandidates.push({
          handle,
          publicPath,
          mtimeMs: info.mtimeMs,
          isExplicitDesktop: true,
          extRank: info.extRank,
        })
      }
      continue
    }

    // Bare <product-handle>.<ext> (excluding hero-desktop / hero-mobile)
    const bareHandle = lowerStem.trim()
    if (bareHandle && bareHandle !== "hero") {
      handleDesktopCandidates.push({
        handle: bareHandle,
        publicPath,
        mtimeMs: info.mtimeMs,
        isExplicitDesktop: false,
        extRank: info.extRank,
      })
    }
  }

  // Sort handle desktop candidates by mtimeMs desc, preferring explicit `--desktop` on git-clone timestamp ties
  handleDesktopCandidates.sort((a, b) => {
    if (Math.abs(b.mtimeMs - a.mtimeMs) >= 5) {
      return b.mtimeMs - a.mtimeMs
    }
    if (a.isExplicitDesktop !== b.isExplicitDesktop) {
      return a.isExplicitDesktop ? -1 : 1
    }
    if (b.extRank !== a.extRank) {
      return b.extRank - a.extRank
    }
    return a.handle.localeCompare(b.handle)
  })

  for (const candidate of handleDesktopCandidates) {
    if (!empty.desktopByHandle.has(candidate.handle)) {
      empty.desktopByHandle.set(candidate.handle, candidate.publicPath)
    }
  }

  empty.topHandleDesktop = handleDesktopCandidates[0] || null
  return empty
}

function isTruthyHeroFlag(value: unknown): boolean {
  if (value === true) return true
  if (typeof value === "string") {
    const lower = value.trim().toLowerCase()
    return lower === "true" || lower === "1" || lower === "yes"
  }
  return false
}

function normalizeHeroAssetPath(raw?: string | null): string | null {
  if (!raw || typeof raw !== "string") return null
  const trimmed = raw.trim()
  if (!trimmed) return null

  const manifestEntry = lookupHeroManifestAsset(trimmed)
  if (manifestEntry) {
    return manifestEntry.src
  }

  if (
    trimmed.startsWith("/") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://")
  ) {
    return trimmed
  }
  return `/images/hero/${trimmed.replace(/^\.?\//, "")}`
}

function normalizeInternalHref(
  rawHref: string | undefined,
  countryCode: string
): string | null {
  if (!rawHref || typeof rawHref !== "string") return null
  let cleaned = rawHref.trim()
  if (!cleaned) return null

  if (!cleaned.startsWith("/")) {
    cleaned = `/${cleaned}`
  }

  const prefix = `/${countryCode.trim().toLowerCase()}/`
  if (cleaned.toLowerCase().startsWith(prefix)) {
    cleaned = `/${cleaned.slice(prefix.length)}`
  }

  return cleaned
}

function humanizeHandleToTitle(handle: string): string {
  return handle
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase()
}

async function findProductByHandle(
  handle: string,
  loadedProducts: HttpTypes.StoreProduct[],
  countryCode: string
): Promise<HttpTypes.StoreProduct | null> {
  const cleanHandle = handle.trim().toLowerCase()
  if (!cleanHandle) return null

  const inMemory = loadedProducts.find(
    (p) => p.handle?.trim().toLowerCase() === cleanHandle
  )
  if (inMemory) return inMemory

  try {
    const { response } = await listProducts({
      countryCode,
      queryParams: {
        handle: cleanHandle,
        limit: 1,
        fields:
          "*images,*collection,*variants.calculated_price,+variants.inventory_quantity,*variants.images,+metadata,+tags",
      },
    })

    const exact = response.products.find(
      (p) => p.handle?.trim().toLowerCase() === cleanHandle
    )
    return exact || null
  } catch {
    return null
  }
}

function buildResolvedHero({
  heroProduct,
  fallbackHandle,
  scanned,
  overrides,
  countryCode,
}: {
  heroProduct: HttpTypes.StoreProduct | null
  fallbackHandle?: string | null
  scanned: ScannedHeroDirectory
  overrides?: HeroJsonConfig
  countryCode: string
}): ResolvedHomepageHero {
  const meta =
    heroProduct?.metadata && typeof heroProduct.metadata === "object"
      ? (heroProduct.metadata as Record<string, unknown>)
      : null

  const effectiveHandle = (
    heroProduct?.handle?.trim() ||
    fallbackHandle?.trim() ||
    ""
  ).toLowerCase()

  const metaDesktop =
    normalizeHeroAssetPath(
      typeof meta?.hero_desktop_image === "string"
        ? meta.hero_desktop_image
        : typeof meta?.hero_image === "string"
        ? meta.hero_image
        : null
    ) || null

  const metaMobile =
    normalizeHeroAssetPath(
      typeof meta?.hero_mobile_image === "string"
        ? meta.hero_mobile_image
        : null
    ) || null

  const objectPosition =
    (typeof overrides?.objectPosition === "string" &&
      overrides.objectPosition.trim()) ||
    (typeof meta?.hero_object_position === "string" &&
      meta.hero_object_position.trim()) ||
    null

  const firstGalleryUrl =
    heroProduct?.images?.find((img) => Boolean(img?.url?.trim()))?.url?.trim() ||
    ""
  const thumbnailUrl = heroProduct?.thumbnail?.trim() || ""

  const rawDesktopImage =
    normalizeHeroAssetPath(overrides?.desktopImage) ||
    metaDesktop ||
    (effectiveHandle ? scanned.desktopByHandle.get(effectiveHandle) : null) ||
    scanned.legacyDesktop ||
    firstGalleryUrl ||
    thumbnailUrl ||
    DEFAULT_EDITORIAL_FALLBACK

  const desktopManifest = lookupHeroManifestAsset(rawDesktopImage)
  const desktopImage = desktopManifest?.src || rawDesktopImage
  const desktopWidth = desktopManifest?.width || 2880
  const desktopHeight = desktopManifest?.height || 1440
  const desktopBlurDataURL = desktopManifest?.blurDataURL || null

  // Mobile 4:5 resolution:
  // 1) Explicit override / metadata
  // 2) <handle>--mobile.<ext>
  // 3) hero-mobile.<ext>
  // 4) Matched product's own native 4:5 gallery portrait (images[0].url || thumbnail)
  const rawMobileImage =
    normalizeHeroAssetPath(overrides?.mobileImage) ||
    metaMobile ||
    (effectiveHandle ? scanned.mobileByHandle.get(effectiveHandle) : null) ||
    scanned.legacyMobile ||
    firstGalleryUrl ||
    thumbnailUrl ||
    desktopImage

  const mobileManifest = lookupHeroManifestAsset(rawMobileImage)
  const mobileImage = mobileManifest?.src || rawMobileImage
  const mobileWidth =
    mobileManifest?.width ||
    (mobileImage === desktopImage ? desktopWidth : 1080)
  const mobileHeight =
    mobileManifest?.height ||
    (mobileImage === desktopImage ? desktopHeight : 1350)
  const mobileBlurDataURL =
    mobileManifest?.blurDataURL ||
    (mobileImage === desktopImage ? desktopBlurDataURL : null)

  // Kicker
  const overrideKicker =
    typeof overrides?.kicker === "string" && overrides.kicker.trim()
      ? overrides.kicker.trim().toUpperCase()
      : ""
  const metaKicker =
    typeof meta?.hero_kicker === "string" && meta.hero_kicker.trim()
      ? stripCatalogIdentifiers(meta.hero_kicker).toUpperCase()
      : ""
  const collectionKicker =
    typeof heroProduct?.collection?.title === "string" &&
    heroProduct.collection.title.trim()
      ? stripCatalogIdentifiers(heroProduct.collection.title).toUpperCase()
      : ""

  const kicker =
    overrideKicker || metaKicker || collectionKicker || DEFAULT_HERO_KICKER

  // Headline
  const overrideTitle =
    typeof overrides?.title === "string" && overrides.title.trim()
      ? overrides.title.replace(/\\n/g, "\n").trim()
      : ""
  const metaTitle =
    typeof meta?.editorial_title === "string" && meta.editorial_title.trim()
      ? stripCatalogIdentifiers(meta.editorial_title.replace(/\\n/g, "\n"))
      : ""
  const productTitle = heroProduct?.title
    ? stripCatalogIdentifiers(heroProduct.title).toUpperCase()
    : ""
  const handleDerivedTitle = effectiveHandle
    ? humanizeHandleToTitle(effectiveHandle)
    : ""

  const title =
    overrideTitle ||
    metaTitle ||
    productTitle ||
    handleDerivedTitle ||
    DEFAULT_HERO_TITLE

  // Subtitle
  const overrideSubtitle =
    typeof overrides?.subtitle === "string" && overrides.subtitle.trim()
      ? overrides.subtitle.replace(/\\n/g, "\n").trim()
      : ""
  const rawMetaSubtitle =
    typeof meta?.editorial_subtitle === "string" &&
    meta.editorial_subtitle.trim()
      ? stripCatalogIdentifiers(meta.editorial_subtitle.replace(/\\n/g, "\n"))
      : ""
  const metaSubtitle = rawMetaSubtitle
    ? rawMetaSubtitle.includes("\n")
      ? rawMetaSubtitle
      : cleanEditorialDescription(rawMetaSubtitle, 110) || rawMetaSubtitle
    : ""
  const productSubtitle =
    cleanEditorialDescription(heroProduct?.subtitle, 108) ||
    cleanEditorialDescription(heroProduct?.description, 108)

  const subtitle =
    overrideSubtitle || metaSubtitle || productSubtitle || DEFAULT_HERO_SUBTITLE

  // CTA text & target href
  const overrideCta =
    typeof overrides?.ctaText === "string" && overrides.ctaText.trim()
      ? overrides.ctaText.trim().toUpperCase()
      : ""
  const metaCta =
    typeof meta?.hero_cta === "string" && meta.hero_cta.trim()
      ? stripCatalogIdentifiers(meta.hero_cta).toUpperCase()
      : ""
  const ctaLabel = overrideCta || metaCta || DEFAULT_HERO_CTA

  const overrideHref = normalizeInternalHref(overrides?.href, countryCode)
  const href =
    overrideHref ||
    (effectiveHandle ? `/products/${effectiveHandle}` : "/store")

  const imageAlt =
    title.replace(/\s+/g, " ").trim() ||
    "ILLUSION — Eveningwear & Ready-to-Wear"

  return {
    heroProduct,
    href,
    desktopImage,
    desktopWidth,
    desktopHeight,
    desktopBlurDataURL,
    mobileImage,
    mobileWidth,
    mobileHeight,
    mobileBlurDataURL,
    objectPosition,
    imageAlt,
    kicker,
    title,
    subtitle,
    ctaLabel,
  }
}

/**
 * Resolves the Homepage Main Hero Banner image assets AND synced product metadata/link
 * in strict 4-tier priority order:
 * 1) Medusa Admin Override (`product.metadata.is_hero === true | "true"`)
 * 2) Optional `storefront/public/images/hero/hero.json` config
 * 3) Zero-Code Filename Handle Convention (`<product-handle>--desktop.<ext>` / `<product-handle>--mobile.<ext>`)
 * 4) Legacy `hero-desktop.<ext>` / `products[0]` fallback
 */
export async function resolveHomepageHero({
  countryCode,
  products,
}: {
  countryCode: string
  products: HttpTypes.StoreProduct[]
}): Promise<ResolvedHomepageHero> {
  const scanned = scanHeroDirectory()

  // Priority 1 — Medusa Admin Override (`metadata.is_hero`)
  const adminHeroProduct =
    products.find((p) => {
      const meta =
        p.metadata && typeof p.metadata === "object"
          ? (p.metadata as Record<string, unknown>)
          : null
      return isTruthyHeroFlag(meta?.is_hero)
    }) || null

  if (adminHeroProduct) {
    return buildResolvedHero({
      heroProduct: adminHeroProduct,
      fallbackHandle: adminHeroProduct.handle,
      scanned,
      countryCode,
    })
  }

  // Priority 2 — Optional `public/images/hero/hero.json` Config
  if (scanned.heroJson) {
    const targetHandle =
      scanned.heroJson.handle?.trim().toLowerCase() ||
      (!scanned.heroJson.href && !scanned.heroJson.title
        ? scanned.topHandleDesktop?.handle || ""
        : "")

    const matchedProduct = targetHandle
      ? await findProductByHandle(targetHandle, products, countryCode)
      : !scanned.heroJson.href && !scanned.heroJson.title
      ? products[0] || null
      : null

    return buildResolvedHero({
      heroProduct: matchedProduct,
      fallbackHandle: targetHandle || matchedProduct?.handle || null,
      scanned,
      overrides: scanned.heroJson,
      countryCode,
    })
  }

  // Priority 3 — Zero-Code Filename Handle Convention (`<product-handle>--desktop.<ext>`)
  if (scanned.topHandleDesktop) {
    const matchedProduct = await findProductByHandle(
      scanned.topHandleDesktop.handle,
      products,
      countryCode
    )

    return buildResolvedHero({
      heroProduct: matchedProduct,
      fallbackHandle: scanned.topHandleDesktop.handle,
      scanned,
      overrides: {
        desktopImage: scanned.topHandleDesktop.publicPath,
      },
      countryCode,
    })
  }

  // Priority 4 — Legacy `hero-desktop.<ext>` or pure catalog fallback
  const fallbackProduct = products[0] || null
  return buildResolvedHero({
    heroProduct: fallbackProduct,
    fallbackHandle: fallbackProduct?.handle || null,
    scanned,
    overrides: scanned.legacyDesktop
      ? { desktopImage: scanned.legacyDesktop }
      : undefined,
    countryCode,
  })
}
