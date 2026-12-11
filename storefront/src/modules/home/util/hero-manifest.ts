import heroManifestData from "@lib/hero-manifest.json"

export type HeroManifestEntry = {
  filename: string
  src: string
  width: number
  height: number
  blurDataURL: string
  fileHash?: string
  byteSize?: number
}

const IMAGE_EXT_REGEX = /\.(webp|avif|jpg|jpeg|png)$/i

const HERO_MANIFEST_ENTRIES: HeroManifestEntry[] = Array.isArray(
  heroManifestData
)
  ? (heroManifestData as HeroManifestEntry[])
  : []

const MANIFEST_BY_FILENAME = new Map<string, HeroManifestEntry>()
const MANIFEST_BY_STEM = new Map<string, HeroManifestEntry>()

for (const entry of HERO_MANIFEST_ENTRIES) {
  if (!entry?.filename || !entry?.src) continue
  const lowerFilename = entry.filename.trim().toLowerCase()
  const lowerStem = lowerFilename.replace(IMAGE_EXT_REGEX, "")
  MANIFEST_BY_FILENAME.set(lowerFilename, entry)
  if (lowerStem) {
    MANIFEST_BY_STEM.set(lowerStem, entry)
  }
}

export function getHeroManifestEntries(): HeroManifestEntry[] {
  return HERO_MANIFEST_ENTRIES
}

/**
 * Resolves any local `/images/hero/<file>` (or bare hero filename, even if
 * referencing a pre-conversion `.jpg`/`.jpeg`/`.png` extension) to its
 * build-time pre-optimized Q92 WebP manifest entry (`?v=<hash>`, exact dimensions,
 * and inline base64 tonal `blurDataURL`).
 */
export function lookupHeroManifestAsset(
  rawPath?: string | null
): HeroManifestEntry | null {
  if (!rawPath || typeof rawPath !== "string") return null
  const trimmed = rawPath.trim()
  if (!trimmed) return null
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return null
  }

  const withoutQuery = trimmed.split("?")[0].split("#")[0]

  if (withoutQuery.startsWith("/")) {
    if (!withoutQuery.toLowerCase().startsWith("/images/hero/")) {
      return null
    }
  }

  const segments = withoutQuery.split("/").filter(Boolean)
  const basename = segments[segments.length - 1]
  if (!basename) return null

  const lowerFilename = basename.toLowerCase()
  const exact = MANIFEST_BY_FILENAME.get(lowerFilename)
  if (exact) return exact

  const lowerStem = lowerFilename.replace(IMAGE_EXT_REGEX, "")
  return MANIFEST_BY_STEM.get(lowerStem) || null
}
