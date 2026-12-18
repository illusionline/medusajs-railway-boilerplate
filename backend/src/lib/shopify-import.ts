import { FileTypes } from "@medusajs/framework/types"
import crypto from "crypto"
import sharp from "sharp"

export type ShopifyVariant = {
  id: number | string
  product_id?: number | string
  title: string
  option1?: string | null
  option2?: string | null
  option3?: string | null
  sku?: string | null
  price: string
  compare_at_price?: string | null
  position?: number
}

export type ShopifyOption = {
  id?: number | string
  product_id?: number | string
  name: string
  position: number
  values: string[]
}

export type ShopifyImage = {
  id?: number | string
  position?: number
  src: string
  width?: number
  height?: number
  variant_ids?: Array<number | string>
}

export type ShopifyProduct = {
  id: number | string
  title: string
  handle: string
  body_html?: string | null
  vendor?: string | null
  product_type?: string | null
  tags?: string[] | string
  options: ShopifyOption[]
  variants: ShopifyVariant[]
  images: ShopifyImage[]
}

export type NormalizedMedusaOption = {
  title: string
  values: string[]
}

export type NormalizedMedusaVariant = {
  title: string
  sku: string
  manage_inventory: boolean
  allow_backorder: boolean
  options: Record<string, string>
  prices: Array<{
    currency_code: string
    amount: number
  }>
}

export const STANDARD_RTW_SIZES = [
  "32",
  "34",
  "36",
  "38",
  "40",
  "42",
  "44",
  "46",
] as const

const STANDARD_RTW_SIZE_SET = new Set<string>(STANDARD_RTW_SIZES)

const NAMED_HTML_ENTITIES: Record<string, string> = {
  nbsp: " ",
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  "#39": "'",
  "#039": "'",
  ndash: "–",
  mdash: "—",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  hellip: "…",
  bull: "•",
  middot: "·",
  deg: "°",
  copy: "©",
  reg: "®",
  trade: "™",
  eacute: "é",
  egrave: "è",
  ecirc: "ê",
  agrave: "à",
  ccedil: "ç",
}

const CUSTOM_VARIANT_REGEX =
  /custom|bespoke|mtm|made[\s_-]*to[\s_-]*(?:measure|order)/i

/**
 * Matches legacy Made-to-Measure, custom tailoring, custom measurement, and 6–8 week lead-time sentences/bullets
 * while leaving architectural garment silhouette descriptions (e.g. "Tailored bodice", "Precision-tailored column") intact.
 */
const LEGACY_MTM_COPY_REGEX =
  /\b(?:made[\s-]*to[\s-]*(?:measure|order)|custom\s+(?:size|sizing|measurements?|tailoring|tailored|fit|orders?|made)|bespoke(?:\s+\w+)?|mtm|(?:4|5|6|8)[\s–-]+(?:6|8|10|12)\s*weeks?|atelier\s+(?:production|bespoke|sizing|tailoring|commission)|complimentary\s+adjustments?\s+available|refer\s+to\s+(?:the\s+)?(?:size\s+chart|measurement\s+guide)[^.!?\n]*custom)/i

export function isCustomOrMtmVariantLabel(val?: string | null): boolean {
  if (!val) return false
  return CUSTOM_VARIANT_REGEX.test(val.trim())
}

/**
 * Identifies zero-image Shopify shipping-fee utility placeholders (e.g. `additional-shipping-charge-us`)
 * so they never pollute the ILLUSION Ready-to-Wear dress catalog.
 */
export function isNonCatalogUtilityProduct(
  product: Pick<ShopifyProduct, "handle" | "title" | "images">
): boolean {
  const imageCount = Array.isArray(product.images) ? product.images.length : 0
  if (imageCount > 0) return false
  const combined = `${product.handle || ""} ${product.title || ""}`.trim()
  return /(?:additional|aramex|dhl|express)?[\s_-]*shipping[\s_-]*charge/i.test(
    combined
  )
}

/**
 * Decodes named, decimal (&#123;), and hex (&#x1F;) HTML entities cleanly.
 */
export function decodeHtmlEntities(input: string): string {
  if (!input) return ""

  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_match, hex) => {
      const code = parseInt(hex, 16)
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : ""
    })
    .replace(/&#(\d+);/g, (_match, dec) => {
      const code = parseInt(dec, 10)
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : ""
    })
    .replace(/&([a-zA-Z0-9#]+);/g, (full, name) => {
      const lower = name.toLowerCase()
      return Object.prototype.hasOwnProperty.call(NAMED_HTML_ENTITIES, lower)
        ? NAMED_HTML_ENTITIES[lower]
        : full
    })
}

function normalizeExtractedProductIdToken(rawToken?: string | null): string | null {
  if (!rawToken) return null
  const compact = rawToken
    .trim()
    .replace(/^#/, "")
    .replace(/\s+/g, "")
    .toUpperCase()
  if (!compact) return null
  if (/^ILS[A-Z0-9_-]{3,}$/.test(compact)) {
    return compact
  }
  if (/^\d{3}[A-Z]{2,8}$/.test(compact)) {
    return `ILS${compact}`
  }
  return null
}

function stripLegacyMtmSentencesFromLine(line: string): string {
  const isBullet = line.startsWith("• ")
  if (isBullet) {
    return LEGACY_MTM_COPY_REGEX.test(line) ? "" : line
  }

  if (!LEGACY_MTM_COPY_REGEX.test(line)) {
    return line
  }

  const sentences = line
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean)

  if (sentences.length <= 1) {
    return ""
  }

  const kept = sentences.filter((s) => !LEGACY_MTM_COPY_REGEX.test(s))
  return kept.join(" ").trim()
}

/**
 * Extracts `#ILS...` Product ID cleanly for `product.metadata.product_id` and converts Shopify `body_html`
 * into Ready-to-Wear editorial prose paragraphs + `• ` construction bullets with zero MTM/lead-time copy.
 */
export function sanitizeShopifyProductCopy(product: {
  body_html?: string | null
  title?: string | null
  variants?: ShopifyVariant[] | null
}): {
  description: string
  productId: string | null
} {
  const rawHtml =
    typeof product.body_html === "string" ? product.body_html : ""

  // Strip non-visible blocks & inline wrapper tags first so split tokens like `#ILS<span>292MXBN</span>` join cleanly
  let preCleaned = rawHtml
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|head|noscript)[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<meta[^>]*>/gi, "")
    .replace(
      /<\/?(?:span|strong|b|em|i|u|small|mark|font|a|code|sup|sub)\b[^>]*>/gi,
      ""
    )

  let extractedProductId: string | null = null

  const decodedForIdScan = decodeHtmlEntities(
    preCleaned.replace(/<[^>]+>/g, "\n")
  )
  const explicitIdMatch =
    decodedForIdScan.match(
      /Product\s*ID\s*:?\s*#?\s*(ILS\s*[A-Z0-9_-]{3,}|\d{3}[A-Z]{2,8})\b/i
    ) || decodedForIdScan.match(/#(ILS\s*[A-Z0-9_-]{3,})\b/i)

  if (explicitIdMatch?.[1]) {
    extractedProductId = normalizeExtractedProductIdToken(explicitIdMatch[1])
  }

  if (!extractedProductId && Array.isArray(product.variants)) {
    for (const v of product.variants) {
      const candidate = normalizeExtractedProductIdToken(v.sku)
      if (candidate) {
        extractedProductId = candidate
        break
      }
    }
  }

  // Convert list items, line breaks, and block elements into structured plain text
  let text = preCleaned
    .replace(/<li[^>]*>\s*/gi, "\n• ")
    .replace(/<\/li>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(
      /<\/(p|div|section|article|ul|ol|h[1-6]|blockquote|tr)>/gi,
      "\n\n"
    )
    .replace(/<[^>]+>/g, "")

  text = decodeHtmlEntities(text)

  const normalizedTitle = (product.title || "").trim().toLowerCase()

  const rawLines = text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t\u00A0]+/g, " ").trim())

  const outputLines: string[] = []
  let previousWasBlank = true

  for (const rawLine of rawLines) {
    if (!rawLine) {
      if (!previousWasBlank) {
        outputLines.push("")
        previousWasBlank = true
      }
      continue
    }

    // 1. Omit internal legacy Toman scratch lines (e.g. "69900 T", "79,900 T")
    if (/^\d[\d,.\s]*t$/i.test(rawLine)) {
      continue
    }

    // 2. Omit standalone `Product ID : #ILS...` lines (stored cleanly in `product.metadata.product_id`)
    const lineWithoutBullet = rawLine.replace(/^[•\-*·]\s*/, "").trim()
    if (
      /^Product\s*ID\s*:?\s*#?\s*(?:ILS\s*[A-Z0-9_-]+|[A-Z0-9_-]+)?$/i.test(
        lineWithoutBullet
      ) ||
      /^#ILS\s*[A-Z0-9_-]+$/i.test(lineWithoutBullet)
    ) {
      continue
    }

    // Strip inline leading `Product ID : #ILS...` prefix if attached to prose
    let workingLine = rawLine.replace(
      /^Product\s*ID\s*:?\s*#?\s*ILS\s*[A-Z0-9_-]+\.?\s+/i,
      ""
    )

    // 3. Omit redundant standalone product title header inside body copy
    const cleanForCompare = workingLine
      .replace(/^[•\-*·]\s*/, "")
      .trim()
      .toLowerCase()
    if (normalizedTitle && cleanForCompare === normalizedTitle) {
      continue
    }

    // Normalize leading bullet characters (`•`, `·`, `- `) into canonical `• `
    const bulletPrefixMatch = workingLine.match(/^(?:[•·]|\-\s+)\s*(.+)$/)
    if (bulletPrefixMatch?.[1]) {
      workingLine = `• ${bulletPrefixMatch[1].replace(/^(?:[•·]\s*)+/, "").trim()}`
    }

    // 4. Strip legacy MTM / custom measurement / 6–8 weeks lead-time sentences or bullets
    workingLine = stripLegacyMtmSentencesFromLine(workingLine)
    if (!workingLine) {
      continue
    }

    const isBullet = workingLine.startsWith("• ")

    // Keep consecutive bullets tight without blank lines between them
    if (
      isBullet &&
      previousWasBlank &&
      outputLines.length >= 2 &&
      outputLines[outputLines.length - 1] === "" &&
      outputLines[outputLines.length - 2].startsWith("• ")
    ) {
      outputLines.pop()
    }

    outputLines.push(workingLine)
    previousWasBlank = false
  }

  while (outputLines.length > 0 && outputLines[0] === "") {
    outputLines.shift()
  }
  while (
    outputLines.length > 0 &&
    outputLines[outputLines.length - 1] === ""
  ) {
    outputLines.pop()
  }

  const description = outputLines.join("\n").replace(/\n{3,}/g, "\n\n")

  return {
    description,
    productId: extractedProductId,
  }
}

export function cleanShopifyBodyHtml(
  bodyHtml?: string | null,
  productTitle?: string
): string {
  return sanitizeShopifyProductCopy({
    body_html: bodyHtml,
    title: productTitle,
  }).description
}

/**
 * Strips Shopify CDN resize suffixes (`_800x`, `_1024x1024`, `_large`, `_grande`, `_master`, `_crop_center`, `@2x`)
 * and `width`/`height`/`crop` query params while preserving `?v=...` so we always fetch the uncompressed master photo.
 */
export function normalizeShopifyImageUrl(rawUrl: string): string {
  if (!rawUrl || typeof rawUrl !== "string") return ""

  let trimmed = rawUrl.trim()
  if (trimmed.startsWith("//")) {
    trimmed = `https:${trimmed}`
  }

  try {
    const parsed = new URL(trimmed)
    parsed.searchParams.delete("width")
    parsed.searchParams.delete("height")
    parsed.searchParams.delete("crop")

    parsed.pathname = parsed.pathname.replace(
      /(?:_(?:(?:\d+x\d*)|(?:x\d+)|pico|icon|thumb|small|compact|medium|large|grande|master)(?:_crop_(?:center|top|bottom|left|right))?|_(?:crop_(?:center|top|bottom|left|right)))(?:@[23]x)?(?=\.(?:jpe?g|png|webp|avif|gif)$)/i,
      ""
    )

    return parsed.toString()
  } catch {
    return trimmed
  }
}

export function computeImageHash8(normalizedMasterUrl: string): string {
  return crypto
    .createHash("sha256")
    .update(normalizedMasterUrl)
    .digest("hex")
    .slice(0, 8)
}

export function buildTargetS3ImageFilename(
  handle: string,
  index: number,
  hash8: string
): string {
  const safeHandle =
    handle
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "gown"
  const paddedIndex = String(index + 1).padStart(2, "0")
  return `products/${safeHandle}/${paddedIndex}-${hash8}.webp`
}

export function isShopifyCdnImageUrl(url?: string | null): boolean {
  if (!url) return false
  return /cdn\.shopify\.com|shopify\.com\/s\/files/i.test(url)
}

export function isPermanentBucketImageUrl(url?: string | null): boolean {
  if (!url || typeof url !== "string") return false
  const trimmed = url.trim()
  if (!/^https?:\/\//i.test(trimmed)) return false
  if (isShopifyCdnImageUrl(trimmed)) return false
  if (/\/static\//i.test(trimmed)) return false
  if (/^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?\//i.test(trimmed)) {
    return false
  }
  return true
}

/**
 * Checks if an existing permanent S3/Bucket URL on the Medusa product already matches `-${hash8}.webp`
 * (or `-${hash8}-<ulid>.webp` generated by `@medusajs/file-s3` from `filename`).
 */
export function findReusableBucketImageUrl(
  existingUrls: string[],
  hash8: string
): string | null {
  if (!hash8 || existingUrls.length === 0) return null
  const hashPattern = new RegExp(
    `-${hash8}(?:-[0-9A-Za-z]+)?\\.webp(?:\\?|$)`,
    "i"
  )
  for (const existingUrl of existingUrls) {
    if (
      isPermanentBucketImageUrl(existingUrl) &&
      hashPattern.test(existingUrl)
    ) {
      return normalizeReturnedBucketUrl(existingUrl)
    }
  }
  return null
}

export function normalizeReturnedBucketUrl(rawUrl: string): string {
  if (!rawUrl) return ""
  try {
    const parsed = new URL(rawUrl.trim())
    parsed.pathname = parsed.pathname
      .replace(/%2F/gi, "/")
      .replace(/\/{2,}/g, "/")
    return parsed.toString()
  } catch {
    return rawUrl.trim().replace(/([^:]\/)\/+/g, "$1")
  }
}

function sanitizeSkuSegment(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

export function allocateUniqueSku(
  baseSku: string,
  suffix: string,
  fallbackId: string | number,
  usedSkus: Set<string>
): string {
  const cleanBase =
    sanitizeSkuSegment(baseSku) ||
    `ILS-${sanitizeSkuSegment(String(fallbackId))}`
  const cleanSuffix = sanitizeSkuSegment(suffix)

  const candidate = cleanSuffix ? `${cleanBase}-${cleanSuffix}` : cleanBase
  if (!usedSkus.has(candidate)) {
    usedSkus.add(candidate)
    return candidate
  }

  let fallbackCandidate = `${candidate}-${sanitizeSkuSegment(
    String(fallbackId).slice(-6)
  )}`
  let counter = 2
  while (usedSkus.has(fallbackCandidate)) {
    fallbackCandidate = `${candidate}-${counter}`
    counter += 1
  }

  usedSkus.add(fallbackCandidate)
  return fallbackCandidate
}

/**
 * Normalizes Shopify product options & variants strictly for ILLUSION Ready-to-Wear:
 * - Completely omits `"Custom"`, `"Custom Size"`, `"Made to Measure"`, `"Bespoke"`, and `"MTM"`
 * - Preserves exact standard numeric Ready-to-Wear sizes (`32`–`46`) present on the Shopify product,
 *   or defaults cleanly to `32`–`46` when a gown only had `"Default Title"` / non-numeric legacy options
 * - Sorts sizes numerically ascending (`32` -> `46`)
 * - Allocates unique per-size SKUs (e.g. `ILS348MXBK-36`) with `manage_inventory: false`, `allow_backorder: true`,
 *   and integer major AED prices
 */
export function normalizeShopifyOptionsAndVariants(
  product: ShopifyProduct,
  usedSkus: Set<string> = new Set(),
  preferredProductId?: string | null
): {
  options: NormalizedMedusaOption[]
  variants: NormalizedMedusaVariant[]
  baseAedPrice: number
} {
  const rawOptions = Array.isArray(product.options) ? product.options : []
  const rawVariants = Array.isArray(product.variants) ? product.variants : []

  const firstPositivePrice = rawVariants
    .filter((v) => !isCustomOrMtmVariantLabel(v.title))
    .map((v) => Math.round(Number(v.price) || 0))
    .find((p) => p > 0)
  const fallbackPositivePrice = rawVariants
    .map((v) => Math.round(Number(v.price) || 0))
    .find((p) => p > 0)
  const baseAedPrice = firstPositivePrice ?? fallbackPositivePrice ?? 0

  const rawSkuCandidate = rawVariants
    .map((v) => (v.sku || "").trim())
    .find(Boolean)
  const normalizedRawSku = normalizeExtractedProductIdToken(rawSkuCandidate)
  const primaryBaseSku =
    (preferredProductId || "").trim() ||
    normalizedRawSku ||
    rawSkuCandidate ||
    `ILS-${product.id}`

  // Locate which option position holds Size (0 -> option1, 1 -> option2, 2 -> option3)
  let sizeOptionIdx = rawOptions.findIndex((o) =>
    /size|fit|taille/i.test(o.name || "")
  )
  if (sizeOptionIdx < 0) {
    sizeOptionIdx = 0
  }

  const priceByStandardSize = new Map<string, number>()

  // Collect standard numeric sizes (32–46) from variants
  for (const sv of rawVariants) {
    if (isCustomOrMtmVariantLabel(sv.title)) {
      continue
    }
    const candidates = [
      sizeOptionIdx === 0
        ? sv.option1
        : sizeOptionIdx === 1
        ? sv.option2
        : sv.option3,
      sv.option1,
      sv.title,
    ]

    for (const rawVal of candidates) {
      const cleaned = (rawVal || "").trim()
      if (!cleaned || isCustomOrMtmVariantLabel(cleaned)) continue
      if (STANDARD_RTW_SIZE_SET.has(cleaned)) {
        const variantPrice = Math.round(Number(sv.price) || baseAedPrice)
        if (!priceByStandardSize.has(cleaned)) {
          priceByStandardSize.set(
            cleaned,
            variantPrice > 0 ? variantPrice : baseAedPrice
          )
        }
        break
      }
    }
  }

  // Also check declared option values in case a size was listed on options
  const declaredOptionValues = rawOptions[sizeOptionIdx]?.values || []
  for (const rawVal of declaredOptionValues) {
    const cleaned = String(rawVal || "").trim()
    if (!cleaned || isCustomOrMtmVariantLabel(cleaned)) continue
    if (STANDARD_RTW_SIZE_SET.has(cleaned) && !priceByStandardSize.has(cleaned)) {
      priceByStandardSize.set(cleaned, baseAedPrice)
    }
  }

  // Default to full 32–46 Ready-to-Wear range if product only had "Default Title" or non-standard labels
  const activeSizes =
    priceByStandardSize.size > 0
      ? Array.from(priceByStandardSize.keys()).sort(
          (a, b) => Number(a) - Number(b)
        )
      : [...STANDARD_RTW_SIZES]

  const variants: NormalizedMedusaVariant[] = activeSizes.map((size) => {
    const aedPrice = priceByStandardSize.get(size) ?? baseAedPrice
    const sku = allocateUniqueSku(primaryBaseSku, size, product.id, usedSkus)

    return {
      title: size,
      sku,
      manage_inventory: false,
      allow_backorder: true,
      options: { Size: size },
      prices: [{ currency_code: "aed", amount: aedPrice }],
    }
  })

  return {
    options: [
      {
        title: "Size",
        values: activeSizes,
      },
    ],
    variants,
    baseAedPrice,
  }
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * Polite HTTP fetch wrapper with `AbortSignal.timeout(25000)` and up to 3 retries with backoff.
 */
export async function fetchWithRetry(
  url: string,
  init: RequestInit = {},
  options?: { timeoutMs?: number; maxRetries?: number }
): Promise<Response> {
  const timeoutMs = options?.timeoutMs ?? 25_000
  const maxRetries = options?.maxRetries ?? 3
  let lastError: unknown

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(timeoutMs),
      })

      if (res.status === 429 || (res.status >= 500 && res.status <= 599)) {
        const retryAfterSec = Number(res.headers.get("retry-after") || "0")
        const waitMs =
          retryAfterSec > 0
            ? Math.min(retryAfterSec * 1000, 10_000)
            : 800 * Math.pow(2, attempt - 1)
        if (attempt < maxRetries) {
          await sleep(waitMs)
          continue
        }
      }

      return res
    } catch (err) {
      lastError = err
      if (attempt < maxRetries) {
        await sleep(800 * Math.pow(2, attempt - 1))
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error(`HTTP request failed after ${maxRetries} attempts: ${url}`)
}

/**
 * Fetches a single page (`limit=250`) of active/published products from Shopify.
 */
export async function fetchShopifyProductsPage({
  page = 1,
  pageLimit = 250,
  pageInfo,
  domain,
  adminToken,
}: {
  page?: number
  pageLimit?: number
  pageInfo?: string
  domain?: string
  adminToken?: string
}): Promise<{ products: ShopifyProduct[]; nextPageInfo?: string }> {
  const cleanDomain = (
    domain ||
    process.env.SHOPIFY_DOMAIN ||
    "illusionline.com"
  )
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "")

  const clampedLimit = Math.max(1, Math.min(Math.round(pageLimit), 250))
  const token = (adminToken || process.env.SHOPIFY_ADMIN_TOKEN || "").trim()

  if (token) {
    const adminUrl = pageInfo
      ? `https://${cleanDomain}/admin/api/2024-10/products.json?limit=${clampedLimit}&page_info=${encodeURIComponent(
          pageInfo
        )}`
      : `https://${cleanDomain}/admin/api/2024-10/products.json?limit=${clampedLimit}&status=active`

    const res = await fetchWithRetry(adminUrl, {
      headers: {
        "X-Shopify-Access-Token": token,
        Accept: "application/json",
      },
    })

    if (!res.ok) {
      const errBody = await res.text().catch(() => "")
      throw new Error(
        `Shopify Admin API error (${res.status}) from ${cleanDomain}: ${errBody.slice(
          0,
          300
        )}`
      )
    }

    const linkHeader = res.headers.get("link") || ""
    const nextMatch = linkHeader.match(
      /<[^>]*[?&]page_info=([^>&]+)[^>]*>;\s*rel="next"/i
    )
    const nextPageInfo = nextMatch
      ? decodeURIComponent(nextMatch[1])
      : undefined
    const json = (await res.json()) as { products?: ShopifyProduct[] }

    return {
      products: Array.isArray(json.products) ? json.products : [],
      nextPageInfo,
    }
  }

  const publicUrl = `https://${cleanDomain}/products.json?limit=${clampedLimit}&page=${page}`
  const res = await fetchWithRetry(publicUrl, {
    headers: {
      Accept: "application/json",
      "User-Agent": "ILLUSIONLINE-Medusa-Catalog-Sync/2.0",
    },
  })

  if (!res.ok) {
    const errBody = await res.text().catch(() => "")
    throw new Error(
      `Shopify public feed error (${res.status}) from ${publicUrl}: ${errBody.slice(
        0,
        300
      )}`
    )
  }

  const json = (await res.json()) as { products?: ShopifyProduct[] }
  return {
    products: Array.isArray(json.products) ? json.products : [],
  }
}

/**
 * Paginates `https://illusionline.com/products.json?limit=250&page=1..N` until an empty `products: []` page
 * is returned, deduplicating across pages by `handle` and Shopify `id`.
 */
export async function fetchAllShopifyProducts(options?: {
  domain?: string
  adminToken?: string
  onPageFetched?: (page: number, pageCount: number, totalSoFar: number) => void
}): Promise<ShopifyProduct[]> {
  const allProducts: ShopifyProduct[] = []
  const seenHandles = new Set<string>()
  const seenIds = new Set<string>()
  const usingAdminApi = Boolean(
    (options?.adminToken || process.env.SHOPIFY_ADMIN_TOKEN || "").trim()
  )

  let page = 1
  let nextPageInfo: string | undefined = undefined
  const maxSafetyPages = 100

  while (page <= maxSafetyPages) {
    const { products, nextPageInfo: cursor } = await fetchShopifyProductsPage({
      page,
      pageLimit: 250,
      pageInfo: nextPageInfo,
      domain: options?.domain,
      adminToken: options?.adminToken,
    })

    if (!products || products.length === 0) {
      break
    }

    for (const prod of products) {
      const handleKey = (prod.handle || "").trim().toLowerCase()
      const idKey = prod.id !== undefined && prod.id !== null ? String(prod.id) : ""

      if ((handleKey && seenHandles.has(handleKey)) || (idKey && seenIds.has(idKey))) {
        continue
      }
      if (handleKey) seenHandles.add(handleKey)
      if (idKey) seenIds.add(idKey)

      allProducts.push(prod)
    }

    options?.onPageFetched?.(page, products.length, allProducts.length)

    if (usingAdminApi) {
      if (!cursor) {
        break
      }
      nextPageInfo = cursor
    }

    page += 1
  }

  return allProducts
}

/**
 * Converts any downloaded source image buffer (JPEG/PNG/WebP/AVIF) into a high-fidelity editorial Q92 WebP buffer:
 * - Auto-orients EXIF via `.rotate()`
 * - Fits inside `1800 × 2250` (`4:5` master editorial frame) with `withoutEnlargement: true`
 * - Encodes Q92 WebP (`preset: "photo"`, `smartSubsample: true`)
 */
export async function convertImageBufferToEditorialWebp(
  sourceBuffer: Buffer
): Promise<Buffer> {
  return sharp(sourceBuffer, { failOn: "none" })
    .rotate()
    .resize({
      width: 1800,
      height: 2250,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({
      quality: 92,
      preset: "photo",
      smartSubsample: true,
    })
    .toBuffer()
}

async function downloadMasterImageBuffer(masterUrl: string): Promise<Buffer> {
  const res = await fetchWithRetry(
    masterUrl,
    {
      headers: {
        "User-Agent": "ILLUSIONLINE-Medusa-Catalog-Sync/2.0",
        Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
      },
    },
    { timeoutMs: 25_000, maxRetries: 3 }
  )

  if (!res.ok) {
    throw new Error(`HTTP ${res.status} downloading image ${masterUrl}`)
  }

  const arrayBuffer = await res.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)
  if (buffer.length === 0) {
    throw new Error(`Empty image payload returned from ${masterUrl}`)
  }

  return buffer
}

export type RehostedProductImagesResult = {
  urls: string[]
  uploadedCount: number
  reusedCount: number
}

/**
 * Deterministic, idempotent S3/Bucket Q92 WebP image re-hosting pipeline:
 * - Computes `hash8` of the normalized uncompressed Shopify master URL
 * - Reuses existing permanent S3/Bucket image URLs matching `-${hash8}.webp` without re-downloading
 * - Re-hosts any new, `cdn.shopify.com`, or `/static/` image by converting to Q92 WebP via `sharp`
 *   and uploading through `fileModuleService.createFiles` (base64 content for `@medusajs/file-s3@2.13.1`)
 * - Bounded concurrency (`concurrency = 3`) to keep Railway memory footprint low
 */
export async function rehostProductImagesToS3Webp({
  fileModuleService,
  shopifyImages,
  handle,
  existingProductImageUrls = [],
  concurrency = 3,
}: {
  fileModuleService: FileTypes.IFileModuleService
  shopifyImages: ShopifyImage[]
  handle: string
  existingProductImageUrls?: string[]
  concurrency?: number
}): Promise<RehostedProductImagesResult> {
  const sorted = [...(shopifyImages || [])]
    .filter((img) => Boolean(img?.src && String(img.src).trim()))
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))

  if (sorted.length === 0) {
    return { urls: [], uploadedCount: 0, reusedCount: 0 }
  }

  const finalUrls: Array<string | null> = new Array(sorted.length).fill(null)
  let uploadedCount = 0
  let reusedCount = 0
  let cursor = 0

  const worker = async () => {
    while (cursor < sorted.length) {
      const idx = cursor
      cursor += 1

      const masterUrl = normalizeShopifyImageUrl(sorted[idx].src)
      if (!masterUrl) continue

      const hash8 = computeImageHash8(masterUrl)
      const reusableUrl = findReusableBucketImageUrl(
        existingProductImageUrls,
        hash8
      )

      if (reusableUrl) {
        finalUrls[idx] = reusableUrl
        reusedCount += 1
        continue
      }

      const rawBuffer = await downloadMasterImageBuffer(masterUrl)
      const webpBuffer = await convertImageBufferToEditorialWebp(rawBuffer)
      const targetFilename = buildTargetS3ImageFilename(handle, idx, hash8)

      // `@medusajs/file-s3@2.13.1` (`S3FileService.upload`) decodes `file.content` via `Buffer.from(file.content, "base64")`
      // when `decoded.toString("base64") === file.content`, preserving exact raw WebP bytes without corruption.
      const created = await fileModuleService.createFiles([
        {
          filename: targetFilename,
          mimeType: "image/webp",
          content: webpBuffer.toString("base64"),
          access: "public",
        },
      ])

      const uploadedFile = Array.isArray(created) ? created[0] : created
      const cleanUrl = normalizeReturnedBucketUrl(uploadedFile?.url || "")
      if (!cleanUrl) {
        throw new Error(
          `File provider returned an empty URL for ${targetFilename}`
        )
      }

      finalUrls[idx] = cleanUrl
      uploadedCount += 1
    }
  }

  const workerCount = Math.max(1, Math.min(concurrency, sorted.length))
  await Promise.all(Array.from({ length: workerCount }, () => worker()))

  return {
    urls: finalUrls.filter((u): u is string => Boolean(u)),
    uploadedCount,
    reusedCount,
  }
}
