"use server"

import { sdk } from "@lib/config"
import { sortProducts } from "@lib/util/sort-products"
import { HttpTypes } from "@medusajs/types"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import { getAuthHeaders, getCacheOptions } from "./cookies"
import { getRegion, retrieveRegion } from "./regions"

export const listProducts = async ({
  pageParam = 1,
  queryParams,
  countryCode,
  regionId,
}: {
  pageParam?: number
  queryParams?: HttpTypes.FindParams & HttpTypes.StoreProductListParams
  countryCode?: string
  regionId?: string
}): Promise<{
  response: { products: HttpTypes.StoreProduct[]; count: number }
  nextPage: number | null
  queryParams?: HttpTypes.FindParams & HttpTypes.StoreProductListParams
}> => {
  if (!countryCode && !regionId) {
    throw new Error("Country code or region ID is required")
  }

  const limit = queryParams?.limit || 12
  const _pageParam = Math.max(pageParam, 1)
  const offset = _pageParam === 1 ? 0 : (_pageParam - 1) * limit

  let region: HttpTypes.StoreRegion | undefined | null

  if (countryCode) {
    region = await getRegion(countryCode)
  } else {
    region = await retrieveRegion(regionId!)
  }

  if (!region) {
    return {
      response: { products: [], count: 0 },
      nextPage: null,
    }
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  const next = {
    ...(await getCacheOptions("products")),
  }

  const defaultFields =
    "*variants.calculated_price,+variants.inventory_quantity,*variants.images,+metadata,+tags,*collection"
  const rawFields =
    typeof queryParams?.fields === "string" && queryParams.fields.trim() !== ""
      ? queryParams.fields.trim()
      : defaultFields
  const ensuredFields = rawFields
    .split(",")
    .map((part) => part.trim())
    .some((part) => part === "metadata" || part === "+metadata")
    ? rawFields
    : `${rawFields},+metadata`

  return sdk.client
    .fetch<{ products: HttpTypes.StoreProduct[]; count: number }>(
      `/store/products`,
      {
        method: "GET",
        query: {
          limit,
          offset,
          region_id: region?.id,
          ...queryParams,
          fields: ensuredFields,
        },
        headers,
        next,
        cache: "no-store",
      }
    )
    .then(({ products, count }) => {
      const nextPage = count > offset + limit ? pageParam + 1 : null

      return {
        response: {
          products,
          count,
        },
        nextPage: nextPage,
        queryParams,
      }
    })
}

/**
 * Fetches all matching published products across paginated 100-item batches,
 * sorts them accurately by `sortBy` (`metadata.sort_rank` ascending by default),
 * and returns the requested page slice.
 */
export const listProductsWithSort = async ({
  page = 1,
  queryParams,
  sortBy = "created_at",
  countryCode,
}: {
  page?: number
  queryParams?: HttpTypes.FindParams & HttpTypes.StoreProductListParams
  sortBy?: SortOptions
  countryCode: string
}): Promise<{
  response: { products: HttpTypes.StoreProduct[]; count: number }
  nextPage: number | null
  queryParams?: HttpTypes.FindParams & HttpTypes.StoreProductListParams
}> => {
  const limit = queryParams?.limit || 12
  const batchSize = 100
  const maxBatches = 10

  const allProducts: HttpTypes.StoreProduct[] = []
  const seenIds = new Set<string>()
  let totalCount = 0

  for (let batchPage = 1; batchPage <= maxBatches; batchPage++) {
    const {
      response: { products, count },
      nextPage: hasMore,
    } = await listProducts({
      pageParam: batchPage,
      queryParams: {
        order: "id",
        ...queryParams,
        limit: batchSize,
      },
      countryCode,
    })

    if (batchPage === 1) {
      totalCount = count
    }

    for (const prod of products) {
      if (prod?.id && !seenIds.has(prod.id)) {
        seenIds.add(prod.id)
        allProducts.push(prod)
      }
    }

    if (!hasMore || products.length < batchSize || allProducts.length >= count) {
      break
    }
  }

  const effectiveCount = Math.max(totalCount, allProducts.length)
  const sortedProducts = sortProducts(allProducts, sortBy)

  const normalizedPage = Math.max(1, page)
  const pageOffset = (normalizedPage - 1) * limit

  const nextPage =
    effectiveCount > pageOffset + limit ? pageOffset + limit : null

  const paginatedProducts = sortedProducts.slice(
    pageOffset,
    pageOffset + limit
  )

  return {
    response: {
      products: paginatedProducts,
      count: effectiveCount,
    },
    nextPage,
    queryParams,
  }
}
