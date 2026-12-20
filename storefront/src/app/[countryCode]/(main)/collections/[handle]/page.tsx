import { Metadata } from "next"
import { notFound } from "next/navigation"

import { getCollectionByHandle } from "@lib/data/collections"
import CollectionTemplate from "@modules/collections/templates"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import {
  CURATED_EDITORIAL_HEADERS,
  resolveCollectionEditorialHeader,
} from "@modules/store/config/catalog-editorial"
import StoreTemplate from "@modules/store/templates"

export const dynamic = "force-dynamic"

type Props = {
  params: Promise<{ handle: string; countryCode: string }>
  searchParams: Promise<{
    page?: string
    sortBy?: SortOptions
    sort?: SortOptions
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

export const PRODUCT_LIMIT = 12

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const handleKey = params.handle?.trim().toLowerCase()
  const collection = await getCollectionByHandle(params.handle).catch(
    () => null
  )

  if (!collection) {
    if (handleKey && CURATED_EDITORIAL_HEADERS[handleKey]) {
      return {
        title: CURATED_EDITORIAL_HEADERS[handleKey].title,
        description: CURATED_EDITORIAL_HEADERS[handleKey].description,
      }
    }
    notFound()
  }

  const { title, description } = resolveCollectionEditorialHeader(collection)

  return {
    title,
    description,
  }
}

export default async function CollectionPage(props: Props) {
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

  const handleKey = params.handle?.trim().toLowerCase()
  const collection = await getCollectionByHandle(params.handle).catch(
    () => null
  )

  if (!collection) {
    if (handleKey && CURATED_EDITORIAL_HEADERS[handleKey]) {
      return (
        <StoreTemplate
          sortBy={sortBy || sort}
          page={page}
          filter={handleKey === "all-dresses" ? undefined : handleKey}
          filterParams={filterParams}
          countryCode={params.countryCode}
        />
      )
    }
    notFound()
  }

  return (
    <CollectionTemplate
      collection={collection}
      page={page}
      sortBy={sortBy || sort}
      filterParams={filterParams}
      countryCode={params.countryCode}
    />
  )
}
