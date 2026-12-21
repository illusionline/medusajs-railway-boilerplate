import { HttpTypes } from "@medusajs/types"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"

interface MinPricedProduct extends HttpTypes.StoreProduct {
  _minPrice?: number
}

export function getMerchandisingSortRank(
  product: HttpTypes.StoreProduct
): number | null {
  const meta =
    product?.metadata && typeof product.metadata === "object"
      ? (product.metadata as Record<string, unknown>)
      : null
  const raw = meta?.sort_rank
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return raw
  }
  if (typeof raw === "string" && raw.trim() !== "") {
    const parsed = Number(raw.trim())
    if (Number.isFinite(parsed)) {
      return parsed
    }
  }
  return null
}

export function compareProductsByMerchandisingRank(
  a: HttpTypes.StoreProduct,
  b: HttpTypes.StoreProduct
): number {
  const rankA = getMerchandisingSortRank(a)
  const rankB = getMerchandisingSortRank(b)

  if (rankA !== null && rankB !== null && rankA !== rankB) {
    return rankA - rankB
  }
  if (rankA !== null && rankB === null) {
    return -1
  }
  if (rankA === null && rankB !== null) {
    return 1
  }

  const timeA = a.created_at ? new Date(a.created_at).getTime() : 0
  const timeB = b.created_at ? new Date(b.created_at).getTime() : 0
  const safeTimeA = Number.isFinite(timeA) ? timeA : 0
  const safeTimeB = Number.isFinite(timeB) ? timeB : 0
  if (safeTimeA !== safeTimeB) {
    return safeTimeA - safeTimeB
  }
  return String(a.id || "").localeCompare(String(b.id || ""))
}

/**
 * Sorts products either by manual shopper price preference (`price_asc` / `price_desc`)
 * or by ILLUSION's curated `metadata.sort_rank` ascending (`1, 2, 3...`).
 */
export function sortProducts(
  products: HttpTypes.StoreProduct[],
  sortBy: SortOptions
): HttpTypes.StoreProduct[] {
  const sortedProducts = [...products] as MinPricedProduct[]

  if (sortBy === "price_asc" || sortBy === "price_desc") {
    sortedProducts.forEach((product) => {
      if (product.variants && product.variants.length > 0) {
        product._minPrice = Math.min(
          ...product.variants.map(
            (variant) => variant?.calculated_price?.calculated_amount || 0
          )
        )
      } else {
        product._minPrice = Infinity
      }
    })

    sortedProducts.sort((a, b) => {
      const diff = a._minPrice! - b._minPrice!
      if (diff !== 0) {
        return sortBy === "price_asc" ? diff : -diff
      }
      return compareProductsByMerchandisingRank(a, b)
    })

    return sortedProducts
  }

  sortedProducts.sort(compareProductsByMerchandisingRank)

  return sortedProducts
}
