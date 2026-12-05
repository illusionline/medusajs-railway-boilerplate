import { Metadata } from "next"

import { getCategoryByHandle } from "@lib/data/categories"
import { getCollectionByHandle, listCollections } from "@lib/data/collections"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import {
  CURATED_EDITORIAL_HEADERS,
  resolveStoreEditorialHeader,
} from "@modules/store/config/catalog-editorial"
import StoreTemplate from "@modules/store/templates"

export const dynamic = "force-dynamic"

type Params = {
  searchParams: Promise<{
    sortBy?: SortOptions
    sort?: SortOptions
    page?: string
    filter?: string
    collection?: string
    category?: string
    q?: string
    size?: string
    sizes?: string
    colour?: string
    color?: string
    price?: string
    length?: string
    fabric?: string
    availability?: string
    capsule?: string
  }>
  params: Promise<{
    countryCode: string
  }>
}

export async function generateMetadata(props: Params): Promise<Metadata> {
  const searchParams = await props.searchParams
  const effectiveKey =
    searchParams.filter || searchParams.collection || searchParams.category
  const { title, description } = resolveStoreEditorialHeader({
    filter: effectiveKey,
    searchQuery: searchParams.q,
  })

  return {
    title,
    description,
  }
}

export default async function StorePage(props: Params) {
  const params = await props.params
  const searchParams = await props.searchParams
  const {
    sortBy,
    sort,
    page,
    filter,
    collection,
    category,
    q,
    size,
    sizes,
    colour,
    color,
    price,
    length,
    fabric,
    availability,
    capsule,
  } = searchParams

  const effectiveFilter = filter || collection || category
  const normalizedCollection = collection?.trim().toLowerCase()
  const normalizedCategory = category?.trim().toLowerCase()

  const [matchedCollection, matchedCategory, medusaCollections] =
    await Promise.all([
      normalizedCollection && !CURATED_EDITORIAL_HEADERS[normalizedCollection]
        ? getCollectionByHandle(normalizedCollection).catch(() => null)
        : Promise.resolve(null),
      normalizedCategory && !CURATED_EDITORIAL_HEADERS[normalizedCategory]
        ? getCategoryByHandle([normalizedCategory]).catch(() => null)
        : Promise.resolve(null),
      listCollections()
        .then((res) =>
          (res?.collections || []).map((c) => ({
            id: c.id,
            handle: c.handle,
            title: c.title,
          }))
        )
        .catch(() => []),
    ])

  const collectionMetaDesc =
    typeof matchedCollection?.metadata?.description === "string"
      ? matchedCollection.metadata.description
      : null

  return (
    <StoreTemplate
      sortBy={sortBy || sort}
      page={page}
      filter={effectiveFilter}
      collectionId={matchedCollection?.id}
      collectionTitle={matchedCollection?.title}
      collectionDescription={collectionMetaDesc}
      categoryId={matchedCategory?.id}
      categoryTitle={matchedCategory?.name}
      categoryDescription={matchedCategory?.description}
      searchQuery={q}
      filterParams={{
        size,
        sizes,
        colour,
        color,
        price,
        length,
        fabric,
        availability,
        capsule,
      }}
      collections={medusaCollections}
      countryCode={params.countryCode}
    />
  )
}
