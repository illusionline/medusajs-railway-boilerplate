import { notFound } from "next/navigation"
import { Suspense } from "react"

import { HttpTypes } from "@medusajs/types"
import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"
import CatalogHeader from "@modules/store/components/catalog-header"
import CatalogUtilityBar from "@modules/store/components/catalog-utility-bar"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import {
  normalizeSortOption,
  resolveCategoryEditorialHeader,
} from "@modules/store/config/catalog-editorial"
import PaginatedProducts from "@modules/store/templates/paginated-products"

export default function CategoryTemplate({
  category,
  sortBy,
  page,
  sizes,
  availability,
  price,
  capsule,
  countryCode,
}: {
  category: HttpTypes.StoreProductCategory
  sortBy?: SortOptions | string
  page?: string
  sizes?: string
  availability?: string
  price?: string
  capsule?: string
  countryCode: string
}) {
  const pageNumber = page ? Math.max(1, parseInt(page, 10) || 1) : 1
  const sort = normalizeSortOption(sortBy)

  if (!category || !countryCode) notFound()

  const { title, description, isMadeToMeasure } =
    resolveCategoryEditorialHeader(category)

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
        titleTestId="category-page-title"
        subcategories={category.category_children}
      />

      {/* 2. Full-Width Hairline Utility Bar (FILTER + & SORT ▾ on Left, No Column Toggle) */}
      <Suspense
        fallback={
          <div className="w-full border-t border-b border-[#EAEAEA] bg-white h-[46px] px-4 data-sort" />
        }
      >
        <CatalogUtilityBar
          sortBy={sort}
          showCapsuleSection={false}
          data-testid="sort-by-container"
        />
      </Suspense>

      {/* 3. Locked 4-Column Babyboo Margin & Gutter Grid */}
      <div className="w-full max-w-none px-4 pt-6 pb-16 bg-white">
        <Suspense
          fallback={
            <SkeletonProductGrid
              numberOfProducts={category.products?.length ?? 8}
            />
          }
        >
          <PaginatedProducts
            sortBy={sort}
            page={pageNumber}
            categoryId={category.id}
            sizes={sizes}
            availability={availability}
            price={price}
            capsule={capsule}
            resetHref={`/categories/${category.handle}`}
            countryCode={countryCode}
          />
        </Suspense>
      </div>
    </div>
  )
}
