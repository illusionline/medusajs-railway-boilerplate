import { Suspense } from "react"

import { HttpTypes } from "@medusajs/types"
import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"
import CatalogHeader from "@modules/store/components/catalog-header"
import CatalogUtilityBar from "@modules/store/components/catalog-utility-bar"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import {
  normalizeSortOption,
  resolveCollectionEditorialHeader,
} from "@modules/store/config/catalog-editorial"
import PaginatedProducts from "@modules/store/templates/paginated-products"

export default function CollectionTemplate({
  sortBy,
  collection,
  page,
  sizes,
  availability,
  price,
  capsule,
  countryCode,
}: {
  sortBy?: SortOptions | string
  collection: HttpTypes.StoreCollection
  page?: string
  sizes?: string
  availability?: string
  price?: string
  capsule?: string
  countryCode: string
}) {
  const pageNumber = page ? Math.max(1, parseInt(page, 10) || 1) : 1
  const sort = normalizeSortOption(sortBy)

  const { title, description, isMadeToMeasure } =
    resolveCollectionEditorialHeader(collection)

  return (
    <div
      className="w-full bg-[#FFFFFF] text-[#0A0A0A]"
      data-testid="collection-container"
    >
      {/* 1. Centered Editorial Page Header */}
      <CatalogHeader
        title={title}
        description={description}
        isMadeToMeasure={isMadeToMeasure}
        titleTestId="collection-page-title"
      />

      {/* 2. Full-Width Hairline Utility Bar (FILTER + & SORT ▾ on Left, No Column Toggle) */}
      <Suspense
        fallback={
          <div className="w-full border-t border-b border-[#EAEAEA] bg-white h-[46px] px-4" />
        }
      >
        <CatalogUtilityBar sortBy={sort} showCapsuleSection={false} />
      </Suspense>

      {/* 3. Locked 4-Column Babyboo Margin & Gutter Grid */}
      <div className="w-full max-w-none px-4 pt-6 pb-16 bg-white">
        <Suspense
          fallback={
            <SkeletonProductGrid
              numberOfProducts={collection.products?.length || 8}
            />
          }
        >
          <PaginatedProducts
            sortBy={sort}
            page={pageNumber}
            collectionId={collection.id}
            sizes={sizes}
            availability={availability}
            price={price}
            capsule={capsule}
            resetHref={`/collections/${collection.handle}`}
            countryCode={countryCode}
          />
        </Suspense>
      </div>
    </div>
  )
}
