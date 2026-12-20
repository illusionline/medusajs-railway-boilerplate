import { Metadata } from "next"
import { notFound } from "next/navigation"

import { getCategoryByHandle } from "@lib/data/categories"
import CategoryTemplate from "@modules/categories/templates"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import {
  CURATED_EDITORIAL_HEADERS,
  resolveCategoryEditorialHeader,
} from "@modules/store/config/catalog-editorial"
import StoreTemplate from "@modules/store/templates"

export const dynamic = "force-dynamic"

type Props = {
  params: Promise<{ category: string[]; countryCode: string }>
  searchParams: Promise<{
    sortBy?: SortOptions
    sort?: SortOptions
    page?: string
    size?: string
    sizes?: string
    colour?: string
    color?: string
    price?: string
    length?: string
    fabric?: string
    capsule?: string
  }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const singleSlug =
    params.category?.length === 1
      ? params.category[0]?.trim().toLowerCase()
      : null

  const productCategory = await getCategoryByHandle(params.category).catch(
    () => null
  )

  if (!productCategory) {
    if (singleSlug && CURATED_EDITORIAL_HEADERS[singleSlug]) {
      return {
        title: CURATED_EDITORIAL_HEADERS[singleSlug].title,
        description: CURATED_EDITORIAL_HEADERS[singleSlug].description,
      }
    }
    notFound()
  }

  const { title, description } = resolveCategoryEditorialHeader(productCategory)

  return {
    title,
    description,
    alternates: {
      canonical: `${params.category.join("/")}`,
    },
  }
}

export default async function CategoryPage(props: Props) {
  const searchParams = await props.searchParams
  const params = await props.params
  const {
    sortBy,
    sort,
    page,
    size,
    sizes,
    colour,
    color,
    price,
    length,
    fabric,
    capsule,
  } = searchParams

  const filterParams = {
    size,
    sizes,
    colour,
    color,
    price,
    length,
    fabric,
    capsule,
  }

  const singleSlug =
    params.category?.length === 1
      ? params.category[0]?.trim().toLowerCase()
      : null

  const productCategory = await getCategoryByHandle(params.category).catch(
    () => null
  )

  if (!productCategory) {
    if (singleSlug && CURATED_EDITORIAL_HEADERS[singleSlug]) {
      return (
        <StoreTemplate
          sortBy={sortBy || sort}
          page={page}
          filter={singleSlug === "all-dresses" ? undefined : singleSlug}
          filterParams={filterParams}
          countryCode={params.countryCode}
        />
      )
    }
    notFound()
  }

  return (
    <CategoryTemplate
      category={productCategory}
      sortBy={sortBy || sort}
      page={page}
      filterParams={filterParams}
      countryCode={params.countryCode}
    />
  )
}
