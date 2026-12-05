import { Suspense } from "react"

import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"
import CatalogHeader from "@modules/store/components/catalog-header"
import CatalogUtilityBar from "@modules/store/components/catalog-utility-bar"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import {
  normalizeSortOption,
  resolveStoreEditorialHeader,
} from "@modules/store/config/catalog-editorial"

import PaginatedProducts from "./paginated-products"

const StoreTemplate = ({
  sortBy,
  page,
  filter,
  collectionId,
  collectionTitle,
  collectionDescription,
  categoryId,
  categoryTitle,
  categoryDescription,
  searchQuery,
  sizes,
  availability,
  price,
  capsule,
  collections = [],
  countryCode,
}: {
  sortBy?: SortOptions | string
  page?: string
  filter?: string
  collectionId?: string
  collectionTitle?: string | null
  collectionDescription?: string | null
  categoryId?: string
  categoryTitle?: string | null
  categoryDescription?: string | null
  searchQuery?: string
  sizes?: string
  availability?: string
  price?: string
  capsule?: string
  collections?: { id: string; handle: string; title: string }[]
  countryCode: string
}) => {
  const pageNumber = page ? Math.max(1, parseInt(page, 10) || 1) : 1
  const sort = normalizeSortOption(sortBy)

  const { title, description, isMadeToMeasure } = resolveStoreEditorialHeader({
    filter,
    collectionTitle,
    collectionDescription,
    categoryTitle,
    categoryDescription,
    searchQuery,
  })

  const resetHref = filter
    ? `/store?filter=${encodeURIComponent(filter)}`
    : "/store"

  return (
    <div
      className="w-full bg-[#FFFFFF] text-[#0A0A0A]"
      data-testid="category-container"
    >
      {/* 1. Centered Editorial Page Header */}
      <CatalogHeader
        title={title}
        description={description}
        isMadeToMeasure={isMadeToMeasure}
        titleTestId="store-page-title"
      />

      {/* 2. Full-Width Hairline Utility Bar (FILTER + & SORT ▾ on Left, No Column Toggle) */}
      <Suspense
        fallback={
          <div className="w-full border-t border-b border-[#EAEAEA] bg-white h-[46px] px-4" />
        }
      >
        <CatalogUtilityBar
          sortBy={sort}
          collections={collections}
          showCapsuleSection
        />
      </Suspense>

      {/* 3. Locked 4-Column Babyboo Margin & Gutter Grid */}
      <div className="w-full max-w-none px-4 pt-6 pb-16 bg-white">
        <Suspense fallback={<SkeletonProductGrid />}>
          <PaginatedProducts
            sortBy={sort}
            page={pageNumber}
            collectionId={collectionId}
            categoryId={categoryId}
            filter={filter}
            searchQuery={searchQuery}
            sizes={sizes}
            availability={availability}
            price={price}
            capsule={capsule}
            resetHref={resetHref}
            countryCode={countryCode}
          />
        </Suspense>
      </div>
    </div>
  )
}

export default StoreTemplate
