import { listProductsWithSort } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ProductPreview from "@modules/products/components/product-preview"
import { Pagination } from "@modules/store/components/pagination"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import {
  isMadeToMeasureProduct,
  matchesNoirKeywords,
  matchesProductAvailabilityFilter,
  matchesProductCapsuleFilter,
  matchesProductPriceFilter,
  matchesProductSizeFilter,
  parseCatalogRefinements,
} from "@modules/store/config/catalog-editorial"

const PRODUCT_LIMIT = 12

type PaginatedProductsParams = {
  limit: number
  collection_id?: string[]
  category_id?: string[]
  id?: string[]
  order?: string
}

export default async function PaginatedProducts({
  sortBy,
  page,
  collectionId,
  categoryId,
  productsIds,
  filter,
  searchQuery,
  sizes,
  availability,
  price,
  capsule,
  resetHref = "/store",
  countryCode,
}: {
  sortBy?: SortOptions
  page: number
  collectionId?: string
  categoryId?: string
  productsIds?: string[]
  filter?: string
  searchQuery?: string
  sizes?: string
  availability?: string
  price?: string
  capsule?: string
  resetHref?: string
  countryCode: string
}) {
  const queryParams: PaginatedProductsParams = {
    limit: 100,
  }

  if (collectionId) {
    queryParams["collection_id"] = [collectionId]
  }

  if (categoryId) {
    queryParams["category_id"] = [categoryId]
  }

  if (productsIds) {
    queryParams["id"] = productsIds
  }

  if (sortBy === "created_at") {
    queryParams["order"] = "created_at"
  }

  const region = await getRegion(countryCode)

  if (!region) {
    return null
  }

  const {
    response: { products: allFetchedProducts },
  } = await listProductsWithSort({
    page: 1,
    queryParams,
    sortBy,
    countryCode,
  })

  let filteredProducts = allFetchedProducts

  // 1. Primary search or navbar edit curation
  if (searchQuery && searchQuery.trim()) {
    const q = searchQuery.trim().toLowerCase()
    filteredProducts = filteredProducts.filter((p) => {
      const hay = `${p.title || ""} ${p.subtitle || ""} ${
        p.description || ""
      } ${p.handle || ""}`.toLowerCase()
      return hay.includes(q)
    })
  } else if (filter === "noir-edit") {
    const noirMatches = filteredProducts.filter(matchesNoirKeywords)
    if (noirMatches.length > 0) {
      filteredProducts = noirMatches
    }
  } else if (filter === "made-to-measure") {
    const mtmMatches = filteredProducts.filter(isMadeToMeasureProduct)
    if (mtmMatches.length > 0) {
      filteredProducts = mtmMatches
    }
  }

  // 2. Explicit FILTER + drawer refinements (Size, Availability, Price, Category/Capsule)
  const refinements = parseCatalogRefinements({
    sizes,
    availability,
    price,
    capsule,
  })

  if (refinements.activeFilterCount > 0) {
    filteredProducts = filteredProducts.filter(
      (product) =>
        matchesProductSizeFilter(product, refinements.selectedSizes) &&
        matchesProductAvailabilityFilter(product, refinements.availability) &&
        matchesProductPriceFilter(product, refinements.price) &&
        matchesProductCapsuleFilter(product, refinements.capsule)
    )
  }

  const totalCount = filteredProducts.length
  const totalPages = Math.ceil(totalCount / PRODUCT_LIMIT)
  const offset = Math.max(0, (page - 1) * PRODUCT_LIMIT)
  const paginated = filteredProducts.slice(offset, offset + PRODUCT_LIMIT)

  if (paginated.length === 0) {
    return (
      <div className="py-16 px-6 border border-[#EAEAEA] bg-[#FAFAFA] text-center rounded-none">
        <p className="text-[13px] uppercase tracking-[0.18em] font-medium text-[#0A0A0A] mb-2.5">
          No Matching Silhouettes Found
        </p>
        <p className="text-[12px] text-[#4A4A4A] mb-6 max-w-md mx-auto leading-relaxed">
          {refinements.activeFilterCount > 0
            ? "No eveningwear pieces match your current filter selection. Clear your active filters or explore the full ILLUSION archive."
            : "Explore the complete ILLUSION eveningwear archive below."}
        </p>
        <LocalizedClientLink
          href={resetHref}
          className="inline-block px-7 py-3 bg-[#000000] text-white text-[11px] uppercase tracking-[0.16em] font-medium hover:bg-neutral-800 transition-colors rounded-none"
        >
          {refinements.activeFilterCount > 0
            ? "Clear Filters"
            : "View All Dresses"}
        </LocalizedClientLink>
      </div>
    )
  }

  return (
    <>
      <ul
        className="grid grid-cols-2 lg:grid-cols-4 gap-x-2 gap-y-8 w-full"
        data-testid="products-list"
      >
        {paginated.map((p) => {
          return (
            <li key={p.id}>
              <ProductPreview product={p} region={region} />
            </li>
          )
        })}
      </ul>
      {totalPages > 1 && (
        <Pagination
          data-testid="product-pagination"
          page={page}
          totalPages={totalPages}
        />
      )}
    </>
  )
}
