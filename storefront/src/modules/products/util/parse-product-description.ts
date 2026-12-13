import { HttpTypes } from "@medusajs/types"

export type ParsedProductDescription = {
  proseParagraphs: string[]
  detailBullets: string[]
  productIdLine: string | null
}

const PRODUCT_ID_LINE_REGEX = /^Product\s*ID\s*:?\s*#?[A-Za-z0-9_-]+$/i
const LEADING_BULLET_REGEX = /^[•\-*·]\s*(.*)$/

/**
 * Pure server/client-safe parser that separates `product.description` into:
 * - `proseParagraphs`: clean narrative editorial paragraphs (zero bullets or Product ID strings)
 * - `detailBullets`: structured feature bullets stripped of leading `•`, `-`, `*`, or `·` markers
 * - `productIdLine`: optional `Product ID : #...` extracted from description or `product.metadata.product_id`
 */
export function parseProductDescription(
  product: Pick<
    HttpTypes.StoreProduct,
    "description" | "subtitle" | "metadata"
  >
): ParsedProductDescription {
  const rawDesc = (product.description || "").trim()
  const explicitMetaId =
    product.metadata &&
    typeof product.metadata === "object" &&
    typeof (product.metadata as Record<string, unknown>).product_id ===
      "string" &&
    String((product.metadata as Record<string, unknown>).product_id).trim()
      ? String((product.metadata as Record<string, unknown>).product_id).trim()
      : null

  let extractedIdLine: string | null = null
  const proseParagraphs: string[] = []
  const detailBullets: string[] = []
  let currentProseLines: string[] = []

  const flushProseParagraph = () => {
    if (currentProseLines.length === 0) return
    const paragraph = currentProseLines.join(" ").replace(/\s+/g, " ").trim()
    if (paragraph) {
      proseParagraphs.push(paragraph)
    }
    currentProseLines = []
  }

  if (rawDesc) {
    const lines = rawDesc.split(/\r?\n/)

    for (const rawLine of lines) {
      const trimmed = rawLine.trim()

      if (!trimmed) {
        flushProseParagraph()
        continue
      }

      if (!extractedIdLine && PRODUCT_ID_LINE_REGEX.test(trimmed)) {
        flushProseParagraph()
        extractedIdLine = trimmed
        continue
      }

      const bulletMatch = trimmed.match(LEADING_BULLET_REGEX)
      if (bulletMatch) {
        flushProseParagraph()
        const rest = (bulletMatch[1] || "").trim()
        if (!rest) continue

        // Handle multiple inline `•` / `·` bullets placed on a single line
        if (/[•·]/.test(rest)) {
          const inlineParts = rest
            .split(/\s*[•·]\s*/)
            .map((part) => part.trim())
            .filter(Boolean)
          detailBullets.push(...inlineParts)
        } else {
          detailBullets.push(rest)
        }
        continue
      }

      // Check if an unprefixed Product ID token sits inline at the very start of a prose line
      const inlineIdMatch = trimmed.match(
        /^(Product\s*ID\s*:?\s*#?[A-Za-z0-9_-]+)\.?\s+(.*)$/i
      )
      if (!extractedIdLine && inlineIdMatch) {
        extractedIdLine = inlineIdMatch[1].trim()
        const remainingProse = inlineIdMatch[2].trim()
        if (remainingProse) {
          currentProseLines.push(remainingProse)
        }
        continue
      }

      currentProseLines.push(trimmed)
    }

    flushProseParagraph()
  }

  // Fallback to clean product.subtitle if description had no narrative prose lines
  if (proseParagraphs.length === 0 && product.subtitle?.trim()) {
    const cleanSub = product.subtitle
      .trim()
      .replace(/^[•\-*·]\s*/, "")
      .trim()
    if (cleanSub && !PRODUCT_ID_LINE_REGEX.test(cleanSub)) {
      proseParagraphs.push(cleanSub)
    }
  }

  const productIdLine =
    extractedIdLine ||
    (explicitMetaId
      ? `Product ID : #${explicitMetaId.replace(/^#/, "")}`
      : null)

  return {
    proseParagraphs,
    detailBullets,
    productIdLine,
  }
}
