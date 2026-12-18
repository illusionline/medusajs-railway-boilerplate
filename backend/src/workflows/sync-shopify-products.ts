import { MedusaContainer, ProductTypes } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
  ProductStatus,
} from "@medusajs/framework/utils"
import {
  createProductOptionsWorkflow,
  createProductsWorkflow,
  createProductVariantsWorkflow,
  createSalesChannelsWorkflow,
  createShippingProfilesWorkflow,
  deleteProductVariantsWorkflow,
  updateProductOptionsWorkflow,
  updateProductsWorkflow,
  updateProductVariantsWorkflow,
} from "@medusajs/medusa/core-flows"
import {
  AWS_ACCESS_KEY_ID,
  AWS_DEFAULT_REGION,
  AWS_S3_BUCKET_NAME,
  AWS_SECRET_ACCESS_KEY,
} from "../lib/constants"
import {
  fetchAllShopifyProducts,
  isCustomOrMtmVariantLabel,
  isNonCatalogUtilityProduct,
  isShopifyCdnImageUrl,
  normalizeShopifyOptionsAndVariants,
  rehostProductImagesToS3Webp,
  sanitizeShopifyProductCopy,
  ShopifyImage,
} from "../lib/shopify-import"

export type SyncedProductSummary = {
  id: string
  action: "created" | "updated"
  title: string
  handle: string
  shopifyId: string | number
  productId: string | null
  aedPrice: number
  imageCount: number
  imagesUploaded: number
  imagesReused: number
  variantCount: number
  customVariantsRemoved: number
  thumbnail?: string | null
}

export type SkippedProductSummary = {
  title: string
  handle: string
  reason: "missing_handle" | "non_catalog_utility_item"
}

export type FailedProductSummary = {
  title: string
  handle: string
  error: string
}

export type ShopifyCatalogSyncResult = {
  totalFetched: number
  processedCount: number
  createdCount: number
  updatedCount: number
  skippedCount: number
  errorCount: number
  imagesUploadedCount: number
  imagesReusedCount: number
  customVariantsRemovedCount: number
  remainingShopifyCdnCount: number
  totalPublishedProducts: number
  salesChannelId: string
  shippingProfileId: string
  synced: SyncedProductSummary[]
  skipped: SkippedProductSummary[]
  errors: FailedProductSummary[]
}

export type ShopifySyncJobStatus = "idle" | "running" | "completed" | "failed"

export type ShopifySyncJobSnapshot = {
  status: ShopifySyncJobStatus
  startedAt: string | null
  completedAt: string | null
  currentHandle: string | null
  processedCount: number
  totalCount: number
  createdCount: number
  updatedCount: number
  imagesUploadedCount: number
  imagesReusedCount: number
  customVariantsRemovedCount: number
  remainingShopifyCdnCount: number
  recentLogs: string[]
  errors: string[]
}

export type CatalogCdnHealthSummary = {
  totalMedusaProducts: number
  totalPublishedProducts: number
  syncedFromShopifyCount: number
  remainingShopifyCdnCount: number
  s3Configured: boolean
  sourceDomain: string
}

const MAX_RECENT_LOGS = 45

const singletonJobState: ShopifySyncJobSnapshot = {
  status: "idle",
  startedAt: null,
  completedAt: null,
  currentHandle: null,
  processedCount: 0,
  totalCount: 0,
  createdCount: 0,
  updatedCount: 0,
  imagesUploadedCount: 0,
  imagesReusedCount: 0,
  customVariantsRemovedCount: 0,
  remainingShopifyCdnCount: 0,
  recentLogs: [],
  errors: [],
}

function appendJobLog(line: string) {
  const timestamp = new Date().toISOString().slice(11, 19)
  singletonJobState.recentLogs.push(`[${timestamp}] ${line}`)
  if (singletonJobState.recentLogs.length > MAX_RECENT_LOGS) {
    singletonJobState.recentLogs.splice(
      0,
      singletonJobState.recentLogs.length - MAX_RECENT_LOGS
    )
  }
}

export function getShopifySyncJobSnapshot(): ShopifySyncJobSnapshot {
  return {
    ...singletonJobState,
    recentLogs: [...singletonJobState.recentLogs],
    errors: [...singletonJobState.errors],
  }
}

export async function inspectMedusaCatalogCdnHealth(
  container: MedusaContainer
): Promise<CatalogCdnHealthSummary> {
  const productModuleService = container.resolve(Modules.PRODUCT)
  const products = await productModuleService.listProducts(
    {},
    {
      select: ["id", "handle", "status", "thumbnail", "metadata"],
      relations: ["images"],
      take: 5000,
    }
  )

  let totalPublishedProducts = 0
  let syncedFromShopifyCount = 0
  let remainingShopifyCdnCount = 0

  for (const prod of products) {
    if (prod.status === ProductStatus.PUBLISHED) {
      totalPublishedProducts += 1
    }
    if (
      prod.metadata &&
      typeof prod.metadata === "object" &&
      (prod.metadata as Record<string, unknown>).source === "shopify_sync"
    ) {
      syncedFromShopifyCount += 1
    }

    const urlsToCheck = new Set<string>()
    if (prod.thumbnail) {
      urlsToCheck.add(prod.thumbnail)
    }
    for (const img of prod.images || []) {
      if (img?.url) {
        urlsToCheck.add(img.url)
      }
    }
    for (const url of urlsToCheck) {
      if (isShopifyCdnImageUrl(url)) {
        remainingShopifyCdnCount += 1
      }
    }
  }

  const s3Configured = Boolean(
    AWS_DEFAULT_REGION &&
      AWS_ACCESS_KEY_ID &&
      AWS_SECRET_ACCESS_KEY &&
      AWS_S3_BUCKET_NAME
  )

  return {
    totalMedusaProducts: products.length,
    totalPublishedProducts,
    syncedFromShopifyCount,
    remainingShopifyCdnCount,
    s3Configured,
    sourceDomain: (process.env.SHOPIFY_DOMAIN || "illusionline.com").trim(),
  }
}

async function resolveDefaultSalesChannelId(
  container: MedusaContainer
): Promise<string> {
  const storeModuleService = container.resolve(Modules.STORE)
  const salesChannelModuleService = container.resolve(Modules.SALES_CHANNEL)

  const stores = await storeModuleService.listStores()
  if (stores[0]?.default_sales_channel_id) {
    return stores[0].default_sales_channel_id
  }

  const namedDefault = await salesChannelModuleService.listSalesChannels({
    name: "Default Sales Channel",
  })
  if (namedDefault.length > 0) {
    return namedDefault[0].id
  }

  const anyChannels = await salesChannelModuleService.listSalesChannels()
  if (anyChannels.length > 0) {
    return anyChannels[0].id
  }

  const { result } = await createSalesChannelsWorkflow(container).run({
    input: {
      salesChannelsData: [{ name: "Default Sales Channel" }],
    },
  })
  return result[0].id
}

async function resolveDefaultShippingProfileId(
  container: MedusaContainer
): Promise<string> {
  const fulfillmentModuleService = container.resolve(Modules.FULFILLMENT)

  const defaultProfiles = await fulfillmentModuleService.listShippingProfiles({
    type: "default",
  })
  if (defaultProfiles.length > 0) {
    return defaultProfiles[0].id
  }

  const allProfiles = await fulfillmentModuleService.listShippingProfiles()
  if (allProfiles.length > 0) {
    return allProfiles[0].id
  }

  const { result } = await createShippingProfilesWorkflow(container).run({
    input: {
      data: [
        {
          name: "Default Shipping Profile",
          type: "default",
        },
      ],
    },
  })
  return result[0].id
}

function collectExistingProductImageUrls(
  product?: ProductTypes.ProductDTO | null
): string[] {
  if (!product) return []
  const urls: string[] = []
  if (product.thumbnail) {
    urls.push(product.thumbnail)
  }
  for (const img of product.images || []) {
    if (img?.url && !urls.includes(img.url)) {
      urls.push(img.url)
    }
  }
  return urls
}

function extractExistingVariantSizeValue(
  variant: ProductTypes.ProductVariantDTO,
  sizeOptionTitle: string
): string {
  for (const optVal of variant.options || []) {
    const optTitle = optVal.option?.title || ""
    if (
      !optTitle ||
      optTitle.toLowerCase() === sizeOptionTitle.toLowerCase() ||
      /size|fit|taille/i.test(optTitle)
    ) {
      if (optVal.value) {
        return optVal.value.trim()
      }
    }
  }
  return (variant.title || "").trim()
}

function isVariantCustomOrMtm(variant: ProductTypes.ProductVariantDTO): boolean {
  if (isCustomOrMtmVariantLabel(variant.title)) {
    return true
  }
  for (const optVal of variant.options || []) {
    if (isCustomOrMtmVariantLabel(optVal?.value)) {
      return true
    }
  }
  return false
}

function sortOptionValuesNaturally(values: string[]): string[] {
  return [...values].sort((a, b) => {
    const numA = Number(a)
    const numB = Number(b)
    const aIsNum = Number.isFinite(numA) && /^\d+$/.test(a)
    const bIsNum = Number.isFinite(numB) && /^\d+$/.test(b)
    if (aIsNum && bIsNum) return numA - numB
    if (aIsNum) return -1
    if (bIsNum) return 1
    return a.localeCompare(b)
  })
}

async function removeCustomVariantsFromExistingProduct(
  container: MedusaContainer,
  existingProduct: ProductTypes.ProductDTO,
  onWarn: (msg: string) => void
): Promise<{
  removedCount: number
  survivingVariants: ProductTypes.ProductVariantDTO[]
}> {
  const existingVariants = existingProduct.variants || []
  const survivingVariants: ProductTypes.ProductVariantDTO[] = []
  let removedCount = 0

  for (const variant of existingVariants) {
    if (!isVariantCustomOrMtm(variant)) {
      survivingVariants.push(variant)
      continue
    }

    try {
      await deleteProductVariantsWorkflow(container).run({
        input: {
          ids: [variant.id],
        },
      })
      removedCount += 1
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      onWarn(
        `Could not remove legacy Custom variant ${variant.id} on "${existingProduct.handle}" (likely referenced by historical record): ${msg}`
      )
      survivingVariants.push(variant)
    }
  }

  return {
    removedCount,
    survivingVariants,
  }
}

export type RunShopifySyncProgressEvent = {
  currentHandle: string | null
  processedCount: number
  totalCount: number
  createdCount: number
  updatedCount: number
  imagesUploadedCount: number
  imagesReusedCount: number
  customVariantsRemovedCount: number
  logMessage?: string
  errorMessage?: string
}

/**
 * Full, idempotent Shopify -> Medusa v2 + S3 Q92 WebP Ready-to-Wear Catalog Sync Engine.
 * - Paginates `https://illusionline.com/products.json?limit=250&page=1..N` until empty `products: []`
 * - Re-hosts every product photo to our S3-compatible Railway Bucket (`Modules.FILE`) as Q92 WebP (`1800x2250` max),
 *   reusing existing permanent bucket URLs matching `-${hash8}.webp`
 * - Enforces Ready-to-Wear sizes (`32`–`46` only) and deletes legacy `"Custom"` variants off existing beta products
 * - Sanitizes descriptions (removing MTM/lead-time copy) and extracts `#ILS...` into `metadata.product_id`
 */
export async function runShopifyCatalogSync(
  container: MedusaContainer,
  options?: {
    limit?: number
    domain?: string
    onProgress?: (progress: RunShopifySyncProgressEvent) => void
  }
): Promise<ShopifyCatalogSyncResult> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const productModuleService = container.resolve(Modules.PRODUCT)
  const fileModuleService = container.resolve(Modules.FILE)

  const requestedLimit =
    options?.limit !== undefined && options?.limit !== null
      ? Number(options.limit)
      : 0
  const effectiveLimit =
    Number.isFinite(requestedLimit) && requestedLimit > 0
      ? Math.round(requestedLimit)
      : 0

  const [salesChannelId, shippingProfileId, existingProducts] =
    await Promise.all([
      resolveDefaultSalesChannelId(container),
      resolveDefaultShippingProfileId(container),
      productModuleService.listProducts(
        {},
        {
          select: [
            "id",
            "title",
            "handle",
            "description",
            "status",
            "thumbnail",
            "external_id",
            "metadata",
          ],
          relations: [
            "variants",
            "variants.options",
            "variants.options.option",
            "options",
            "options.values",
            "images",
          ],
          take: 5000,
        }
      ),
    ])

  const existingByHandle = new Map<string, ProductTypes.ProductDTO>()
  const usedSkus = new Set<string>()

  for (const existing of existingProducts) {
    if (existing.handle) {
      existingByHandle.set(existing.handle.trim().toLowerCase(), existing)
    }
    for (const v of existing.variants || []) {
      if (v.sku && !isVariantCustomOrMtm(v)) {
        usedSkus.add(v.sku.trim().toUpperCase())
      }
    }
  }

  logger.info(
    `[Shopify Sync] Fetching full paginated catalog from ${
      options?.domain || process.env.SHOPIFY_DOMAIN || "illusionline.com"
    }...`
  )

  const allFetchedShopifyProducts = await fetchAllShopifyProducts({
    domain: options?.domain,
    onPageFetched: (page, pageCount, totalSoFar) => {
      const msg = `Fetched page ${page} (${pageCount} items, ${totalSoFar} unique total)`
      logger.info(`[Shopify Sync] ${msg}`)
      options?.onProgress?.({
        currentHandle: null,
        processedCount: 0,
        totalCount: totalSoFar,
        createdCount: 0,
        updatedCount: 0,
        imagesUploadedCount: 0,
        imagesReusedCount: 0,
        customVariantsRemovedCount: 0,
        logMessage: msg,
      })
    },
  })

  const synced: SyncedProductSummary[] = []
  const skipped: SkippedProductSummary[] = []
  const errors: FailedProductSummary[] = []

  // Separate real catalog dresses from 0-image shipping-fee utility items
  const eligibleProducts = allFetchedShopifyProducts.filter((sp) => {
    const handle = (sp.handle || "").trim()
    if (!handle) {
      skipped.push({
        title: sp.title || "Untitled",
        handle: "",
        reason: "missing_handle",
      })
      return false
    }
    if (isNonCatalogUtilityProduct(sp)) {
      skipped.push({
        title: sp.title || handle,
        handle,
        reason: "non_catalog_utility_item",
      })
      return false
    }
    return true
  })

  const targetProducts =
    effectiveLimit > 0
      ? eligibleProducts.slice(0, effectiveLimit)
      : eligibleProducts

  let processedCount = 0
  let createdCount = 0
  let updatedCount = 0
  let imagesUploadedCount = 0
  let imagesReusedCount = 0
  let customVariantsRemovedCount = 0

  const touchedExistingIds = new Set<string>()

  logger.info(
    `[Shopify Sync] Syncing ${targetProducts.length} Ready-to-Wear products (${skipped.length} non-catalog utility items skipped, ${existingByHandle.size} existing Medusa products)...`
  )

  for (const shopifyProduct of targetProducts) {
    const handle = shopifyProduct.handle.trim()
    const lowerHandle = handle.toLowerCase()
    const existingProduct = existingByHandle.get(lowerHandle)

    options?.onProgress?.({
      currentHandle: handle,
      processedCount,
      totalCount: targetProducts.length,
      createdCount,
      updatedCount,
      imagesUploadedCount,
      imagesReusedCount,
      customVariantsRemovedCount,
    })

    try {
      // 1. Re-host or reuse all product imagery as Q92 WebP in S3/Bucket (`concurrency = 3`)
      const existingImageUrls = collectExistingProductImageUrls(existingProduct)
      const imageMigration = await rehostProductImagesToS3Webp({
        fileModuleService,
        shopifyImages: shopifyProduct.images || [],
        handle,
        existingProductImageUrls: existingImageUrls,
        concurrency: 3,
      })

      imagesUploadedCount += imageMigration.uploadedCount
      imagesReusedCount += imageMigration.reusedCount

      // 2. Sanitize description (strip MTM/lead-time copy) & extract `#ILS...` Product ID
      const { description, productId } =
        sanitizeShopifyProductCopy(shopifyProduct)

      // 3. Normalize strict Ready-to-Wear options & variants (`32`–`46` only, zero `"Custom"`)
      const normalized = normalizeShopifyOptionsAndVariants(
        shopifyProduct,
        usedSkus,
        productId
      )

      const syncedAt = new Date().toISOString()

      if (!existingProduct) {
        // CREATE NEW PUBLISHED PRODUCT
        const { result: createdProducts } = await createProductsWorkflow(
          container
        ).run({
          input: {
            products: [
              {
                title: shopifyProduct.title.trim(),
                handle,
                external_id: String(shopifyProduct.id),
                description,
                status: ProductStatus.PUBLISHED,
                thumbnail: imageMigration.urls[0] || undefined,
                images: imageMigration.urls.map((url) => ({ url })),
                options: normalized.options,
                variants: normalized.variants,
                sales_channels: [{ id: salesChannelId }],
                shipping_profile_id: shippingProfileId,
                metadata: {
                  shopify_id: shopifyProduct.id,
                  source: "shopify_sync",
                  synced_at: syncedAt,
                  ...(productId ? { product_id: productId } : {}),
                },
              },
            ],
          },
        })

        const created = createdProducts[0]
        createdCount += 1
        processedCount += 1

        synced.push({
          id: created.id,
          action: "created",
          title: created.title,
          handle: created.handle,
          shopifyId: shopifyProduct.id,
          productId,
          aedPrice: normalized.baseAedPrice,
          imageCount: imageMigration.urls.length,
          imagesUploaded: imageMigration.uploadedCount,
          imagesReused: imageMigration.reusedCount,
          variantCount: normalized.variants.length,
          customVariantsRemoved: 0,
          thumbnail: created.thumbnail,
        })

        const logMsg = `Created "${created.title}" (${handle}) — AED ${normalized.baseAedPrice}, ${imageMigration.uploadedCount} WebPs uploaded (${imageMigration.reusedCount} reused), ${normalized.variants.length} RTW sizes`
        logger.info(`[Shopify Sync] ${logMsg}`)
        options?.onProgress?.({
          currentHandle: handle,
          processedCount,
          totalCount: targetProducts.length,
          createdCount,
          updatedCount,
          imagesUploadedCount,
          imagesReusedCount,
          customVariantsRemovedCount,
          logMessage: logMsg,
        })
      } else {
        // UPDATE EXISTING PRODUCT + CLEAN "CUSTOM" VARIANTS + RE-HOST IMAGES
        touchedExistingIds.add(existingProduct.id)

        // Step A: Delete any legacy "Custom" / Bespoke / MTM variants safely
        const { removedCount, survivingVariants } =
          await removeCustomVariantsFromExistingProduct(
            container,
            existingProduct,
            (warnMsg) => {
              logger.warn(`[Shopify Sync] ${warnMsg}`)
              appendJobLog(`WARN: ${warnMsg}`)
            }
          )
        customVariantsRemovedCount += removedCount

        // Step B: Ensure `Size` option exists and clean `"Custom"` out of its option values
        const existingOptions = existingProduct.options || []
        let sizeOption =
          existingOptions.find((o) => /size|fit|taille/i.test(o.title || "")) ||
          existingOptions[0]

        const survivingCustomValues = survivingVariants
          .filter((v) => isVariantCustomOrMtm(v))
          .map((v) => extractExistingVariantSizeValue(v, sizeOption?.title || "Size"))
          .filter(Boolean)

        const survivingNonCustomValues = survivingVariants
          .filter((v) => !isVariantCustomOrMtm(v))
          .map((v) => extractExistingVariantSizeValue(v, sizeOption?.title || "Size"))
          .filter(Boolean)

        const desiredOptionTitle = sizeOption?.title || "Size"
        const mergedSizeValues = sortOptionValuesNaturally(
          Array.from(
            new Set([
              ...normalized.options[0].values,
              ...survivingNonCustomValues,
              ...survivingCustomValues,
            ])
          )
        )

        if (!sizeOption) {
          const { result: createdOpts } = await createProductOptionsWorkflow(
            container
          ).run({
            input: {
              product_options: [
                {
                  product_id: existingProduct.id,
                  title: "Size",
                  values: mergedSizeValues,
                },
              ],
            },
          })
          sizeOption = createdOpts[0]
        } else {
          await updateProductOptionsWorkflow(container).run({
            input: {
              selector: { id: sizeOption.id },
              update: {
                title: desiredOptionTitle,
                values: mergedSizeValues,
              },
            },
          })
        }

        const activeOptionTitle = sizeOption?.title || "Size"

        // Step C: Match surviving standard-size variants to update AED prices / flags, and create missing 32–46 sizes
        const survivingBySize = new Map<
          string,
          ProductTypes.ProductVariantDTO
        >()
        for (const sv of survivingVariants) {
          const sz = extractExistingVariantSizeValue(sv, activeOptionTitle)
          if (sz && !survivingBySize.has(sz)) {
            survivingBySize.set(sz, sv)
          }
        }

        const variantsToUpdate: Array<{
          id: string
          title: string
          sku?: string
          manage_inventory: boolean
          allow_backorder: boolean
          prices: Array<{ currency_code: string; amount: number }>
        }> = []

        const variantsToCreate: Array<{
          product_id: string
          title: string
          sku: string
          manage_inventory: boolean
          allow_backorder: boolean
          options: Record<string, string>
          prices: Array<{ currency_code: string; amount: number }>
        }> = []

        for (const targetVar of normalized.variants) {
          const targetSize = targetVar.options.Size || targetVar.title
          const matchedExisting = survivingBySize.get(targetSize)

          if (matchedExisting) {
            variantsToUpdate.push({
              id: matchedExisting.id,
              title: targetSize,
              ...(matchedExisting.sku ? {} : { sku: targetVar.sku }),
              manage_inventory: false,
              allow_backorder: true,
              prices: targetVar.prices,
            })
          } else {
            variantsToCreate.push({
              product_id: existingProduct.id,
              title: targetSize,
              sku: targetVar.sku,
              manage_inventory: false,
              allow_backorder: true,
              options: { [activeOptionTitle]: targetSize },
              prices: targetVar.prices,
            })
          }
        }

        if (variantsToUpdate.length > 0) {
          await updateProductVariantsWorkflow(container).run({
            input: {
              product_variants: variantsToUpdate,
            },
          })
        }

        if (variantsToCreate.length > 0) {
          await createProductVariantsWorkflow(container).run({
            input: {
              product_variants: variantsToCreate,
            },
          })
        }

        // Step D: Update product copy, permanent S3 WebP images, sales channel, shipping profile & metadata
        const existingMeta =
          existingProduct.metadata &&
          typeof existingProduct.metadata === "object"
            ? (existingProduct.metadata as Record<string, unknown>)
            : {}

        const nextImages =
          imageMigration.urls.length > 0
            ? imageMigration.urls
            : existingImageUrls

        await updateProductsWorkflow(container).run({
          input: {
            products: [
              {
                id: existingProduct.id,
                title: shopifyProduct.title.trim(),
                external_id: String(shopifyProduct.id),
                description,
                status: ProductStatus.PUBLISHED,
                ...(nextImages.length > 0
                  ? {
                      thumbnail: nextImages[0],
                      images: nextImages.map((url) => ({ url })),
                    }
                  : {}),
                sales_channels: [{ id: salesChannelId }],
                shipping_profile_id: shippingProfileId,
                metadata: {
                  ...existingMeta,
                  shopify_id: shopifyProduct.id,
                  source: "shopify_sync",
                  synced_at: syncedAt,
                  ...(productId ? { product_id: productId } : {}),
                },
              },
            ],
          },
        })

        updatedCount += 1
        processedCount += 1

        synced.push({
          id: existingProduct.id,
          action: "updated",
          title: shopifyProduct.title.trim(),
          handle,
          shopifyId: shopifyProduct.id,
          productId,
          aedPrice: normalized.baseAedPrice,
          imageCount: nextImages.length,
          imagesUploaded: imageMigration.uploadedCount,
          imagesReused: imageMigration.reusedCount,
          variantCount: variantsToUpdate.length + variantsToCreate.length,
          customVariantsRemoved: removedCount,
          thumbnail: nextImages[0] || existingProduct.thumbnail,
        })

        const logMsg = `Updated "${shopifyProduct.title.trim()}" (${handle}) — ${imageMigration.uploadedCount} WebPs uploaded (${imageMigration.reusedCount} reused)${
          removedCount > 0 ? `, ${removedCount} Custom variant removed` : ""
        }`
        logger.info(`[Shopify Sync] ${logMsg}`)
        options?.onProgress?.({
          currentHandle: handle,
          processedCount,
          totalCount: targetProducts.length,
          createdCount,
          updatedCount,
          imagesUploadedCount,
          imagesReusedCount,
          customVariantsRemovedCount,
          logMessage: logMsg,
        })
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      processedCount += 1
      const errLine = `${handle}: ${message}`
      logger.error(
        `[Shopify Sync] Failed syncing "${shopifyProduct.title}" (${handle}): ${message}`
      )
      errors.push({
        title: shopifyProduct.title,
        handle,
        error: message,
      })
      options?.onProgress?.({
        currentHandle: handle,
        processedCount,
        totalCount: targetProducts.length,
        createdCount,
        updatedCount,
        imagesUploadedCount,
        imagesReusedCount,
        customVariantsRemovedCount,
        errorMessage: errLine,
      })
    }
  }

  // Sweep any remaining non-feed Medusa products (when running a full catalog sync) to clean stray `cdn.shopify.com` images or `"Custom"` variants
  if (effectiveLimit === 0) {
    for (const existing of existingProducts) {
      if (touchedExistingIds.has(existing.id)) continue

      const existingUrls = collectExistingProductImageUrls(existing)
      const hasShopifyCdn = existingUrls.some((u) => isShopifyCdnImageUrl(u))
      const hasCustomVar = (existing.variants || []).some((v) =>
        isVariantCustomOrMtm(v)
      )

      if (!hasShopifyCdn && !hasCustomVar) continue

      try {
        if (hasCustomVar) {
          const { removedCount, survivingVariants } =
            await removeCustomVariantsFromExistingProduct(
              container,
              existing,
              (warnMsg) => logger.warn(`[Shopify Sync] ${warnMsg}`)
            )
          customVariantsRemovedCount += removedCount

          const sizeOpt =
            (existing.options || []).find((o) =>
              /size|fit|taille/i.test(o.title || "")
            ) || existing.options?.[0]
          if (sizeOpt) {
            const cleanVals = sortOptionValuesNaturally(
              Array.from(
                new Set(
                  survivingVariants
                    .map((v) =>
                      extractExistingVariantSizeValue(v, sizeOpt.title)
                    )
                    .filter(Boolean)
                )
              )
            )
            if (cleanVals.length > 0) {
              await updateProductOptionsWorkflow(container).run({
                input: {
                  selector: { id: sizeOpt.id },
                  update: { values: cleanVals },
                },
              })
            }
          }
        }

        if (hasShopifyCdn) {
          const syntheticImages: ShopifyImage[] = existingUrls.map(
            (src, idx) => ({
              src,
              position: idx + 1,
            })
          )
          const migrated = await rehostProductImagesToS3Webp({
            fileModuleService,
            shopifyImages: syntheticImages,
            handle: existing.handle || existing.id,
            existingProductImageUrls: existingUrls,
            concurrency: 3,
          })
          imagesUploadedCount += migrated.uploadedCount
          imagesReusedCount += migrated.reusedCount

          if (migrated.urls.length > 0) {
            await updateProductsWorkflow(container).run({
              input: {
                products: [
                  {
                    id: existing.id,
                    thumbnail: migrated.urls[0],
                    images: migrated.urls.map((url) => ({ url })),
                  },
                ],
              },
            })
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        logger.warn(
          `[Shopify Sync] Non-fatal sweep warning on existing product "${existing.handle}": ${msg}`
        )
      }
    }
  }

  const health = await inspectMedusaCatalogCdnHealth(container)

  logger.info(
    `[Shopify Sync] Completed: ${createdCount} created, ${updatedCount} updated, ${imagesUploadedCount} S3 WebPs uploaded, ${imagesReusedCount} S3 WebPs reused, ${customVariantsRemovedCount} Custom variants removed, ${health.remainingShopifyCdnCount} remaining cdn.shopify.com URLs, ${errors.length} errors.`
  )

  return {
    totalFetched: allFetchedShopifyProducts.length,
    processedCount,
    createdCount,
    updatedCount,
    skippedCount: skipped.length,
    errorCount: errors.length,
    imagesUploadedCount,
    imagesReusedCount,
    customVariantsRemovedCount,
    remainingShopifyCdnCount: health.remainingShopifyCdnCount,
    totalPublishedProducts: health.totalPublishedProducts,
    salesChannelId,
    shippingProfileId,
    synced,
    skipped,
    errors,
  }
}

/**
 * Starts `runShopifyCatalogSync` asynchronously in the background if no sync job is currently active.
 * Prevents overlapping runs and exposes live polling progress via `getShopifySyncJobSnapshot()`.
 */
export function startBackgroundShopifyCatalogSync(
  container: MedusaContainer,
  options?: { limit?: number; domain?: string }
): {
  alreadyRunning: boolean
  job: ShopifySyncJobSnapshot
} {
  if (singletonJobState.status === "running") {
    return {
      alreadyRunning: true,
      job: getShopifySyncJobSnapshot(),
    }
  }

  const nowIso = new Date().toISOString()
  singletonJobState.status = "running"
  singletonJobState.startedAt = nowIso
  singletonJobState.completedAt = null
  singletonJobState.currentHandle = null
  singletonJobState.processedCount = 0
  singletonJobState.totalCount = 0
  singletonJobState.createdCount = 0
  singletonJobState.updatedCount = 0
  singletonJobState.imagesUploadedCount = 0
  singletonJobState.imagesReusedCount = 0
  singletonJobState.customVariantsRemovedCount = 0
  singletonJobState.remainingShopifyCdnCount = 0
  singletonJobState.recentLogs = []
  singletonJobState.errors = []

  appendJobLog(
    `Started Shopify -> ILLUSION S3 Q92 WebP catalog sync (${
      options?.limit && options.limit > 0
        ? `limit: ${options.limit}`
        : "full catalog"
    })...`
  )

  void (async () => {
    try {
      const result = await runShopifyCatalogSync(container, {
        limit: options?.limit,
        domain: options?.domain,
        onProgress: (progress) => {
          singletonJobState.currentHandle = progress.currentHandle
          singletonJobState.processedCount = progress.processedCount
          singletonJobState.totalCount = progress.totalCount
          singletonJobState.createdCount = progress.createdCount
          singletonJobState.updatedCount = progress.updatedCount
          singletonJobState.imagesUploadedCount = progress.imagesUploadedCount
          singletonJobState.imagesReusedCount = progress.imagesReusedCount
          singletonJobState.customVariantsRemovedCount =
            progress.customVariantsRemovedCount

          if (progress.logMessage) {
            appendJobLog(progress.logMessage)
          }
          if (progress.errorMessage) {
            singletonJobState.errors.push(progress.errorMessage)
            appendJobLog(`ERROR: ${progress.errorMessage}`)
          }
        },
      })

      singletonJobState.status = "completed"
      singletonJobState.completedAt = new Date().toISOString()
      singletonJobState.currentHandle = null
      singletonJobState.processedCount = result.processedCount
      singletonJobState.totalCount = result.processedCount
      singletonJobState.createdCount = result.createdCount
      singletonJobState.updatedCount = result.updatedCount
      singletonJobState.imagesUploadedCount = result.imagesUploadedCount
      singletonJobState.imagesReusedCount = result.imagesReusedCount
      singletonJobState.customVariantsRemovedCount =
        result.customVariantsRemovedCount
      singletonJobState.remainingShopifyCdnCount =
        result.remainingShopifyCdnCount

      appendJobLog(
        `Completed: ${result.createdCount} created, ${result.updatedCount} updated, ${result.imagesUploadedCount} WebPs uploaded, ${result.imagesReusedCount} reused, ${result.customVariantsRemovedCount} Custom variants removed, ${result.remainingShopifyCdnCount} cdn.shopify.com URLs remaining.`
      )
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      singletonJobState.status = "failed"
      singletonJobState.completedAt = new Date().toISOString()
      singletonJobState.currentHandle = null
      singletonJobState.errors.push(message)
      appendJobLog(`FATAL SYNC ERROR: ${message}`)
    }
  })()

  return {
    alreadyRunning: false,
    job: getShopifySyncJobSnapshot(),
  }
}
