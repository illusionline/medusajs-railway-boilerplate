import { Metadata } from "next"
import { notFound } from "next/navigation"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import ProductTemplate from "@modules/products/templates"
import { HttpTypes } from "@medusajs/types"

export const dynamic = "force-dynamic"

type Props = {
  params: Promise<{ countryCode: string; handle: string }>
  searchParams: Promise<{ v_id?: string }>
}

function getImagesForVariant(
  product: HttpTypes.StoreProduct,
  selectedVariantId?: string
): HttpTypes.StoreProductImage[] {
  const baseImages =
    product.images && product.images.length > 0
      ? product.images
      : product.thumbnail
      ? ([
          {
            id: "thumbnail",
            url: product.thumbnail,
            rank: 0,
          },
        ] as HttpTypes.StoreProductImage[])
      : []

  if (!selectedVariantId || !product.variants) {
    return baseImages
  }

  const variant = product.variants.find((v) => v.id === selectedVariantId)
  if (!variant || !variant.images?.length) {
    return baseImages
  }

  const imageIdsMap = new Map(variant.images.map((i) => [i.id, true]))
  const filtered = baseImages.filter((i) => imageIdsMap.has(i.id))
  return filtered.length > 0 ? filtered : baseImages
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const { handle } = params
  const region = await getRegion(params.countryCode)

  if (!region) {
    notFound()
  }

  const product = await listProducts({
    countryCode: params.countryCode,
    queryParams: { handle },
  }).then(({ response }) => response.products[0])

  if (!product) {
    notFound()
  }

  return {
    title: product.title,
    description:
      product.description ||
      `${product.title} — ILLUSIONLINE Architectural Eveningwear.`,
    openGraph: {
      title: `${product.title} | ILLUSIONLINE`,
      description:
        product.description ||
        `${product.title} — ILLUSIONLINE Architectural Eveningwear.`,
      images: product.thumbnail ? [product.thumbnail] : [],
    },
  }
}

export default async function ProductPage(props: Props) {
  const params = await props.params
  const region = await getRegion(params.countryCode)
  const searchParams = await props.searchParams

  const selectedVariantId = searchParams.v_id

  if (!region) {
    notFound()
  }

  const pricedProduct = await listProducts({
    countryCode: params.countryCode,
    queryParams: { handle: params.handle },
  }).then(({ response }) => response.products[0])

  if (!pricedProduct) {
    notFound()
  }

  const images = getImagesForVariant(pricedProduct, selectedVariantId)

  return (
    <ProductTemplate
      product={pricedProduct}
      region={region}
      countryCode={params.countryCode}
      images={images}
    />
  )
}
