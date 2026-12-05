import { Metadata } from "next"
import { notFound } from "next/navigation"

import { getCategoryByHandle, listCategories } from "@lib/data/categories"
import { listRegions } from "@lib/data/regions"
import { StoreRegion } from "@medusajs/types"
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
    sizes?: string
    availability?: string
    price?: string
    capsule?: string
  }>
}

export async function generateStaticParams() {
  try {
    const product_categories = await listCategories()

    if (!product_categories) {
      return []
    }

    const countryCodes = await listRegions().then((regions: StoreRegion[]) =>
      regions?.map((r) => r.countries?.map((c) => c.iso_2)).flat()
    )

    const categoryHandles = product_categories.map(
      (category: any) => category.handle
    )

    const staticParams = countryCodes
      ?.map((countryCode: string | undefined) =>
        categoryHandles.map((handle: any) => ({
          countryCode,
          category: [handle],
        }))
      )
      .flat()

    return staticParams || []
  } catch {
    return []
  }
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
  const { sortBy, sort, page, sizes, availability, price, capsule } =
    searchParams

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
          sizes={sizes}
          availability={availability}
          price={price}
          capsule={capsule}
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
      sizes={sizes}
      availability={availability}
      price={price}
      capsule={capsule}
      countryCode={params.countryCode}
    />
  )
}
