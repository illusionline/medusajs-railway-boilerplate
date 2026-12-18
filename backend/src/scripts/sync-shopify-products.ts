import { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { runShopifyCatalogSync } from "../workflows/sync-shopify-products"

export default async function syncShopifyProductsScript({
  container,
}: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  logger.info(
    "[CLI Shopify Sync] Starting full Ready-to-Wear Shopify -> Medusa v2 + S3 Q92 WebP migration..."
  )

  const result = await runShopifyCatalogSync(container)

  const summaryTable = {
    totalFetched: result.totalFetched,
    created: result.createdCount,
    updated: result.updatedCount,
    imagesUploadedToS3: result.imagesUploadedCount,
    imagesReusedFromS3: result.imagesReusedCount,
    customVariantsRemoved: result.customVariantsRemovedCount,
    remainingShopifyCdnUrls: result.remainingShopifyCdnCount,
    errors: result.errorCount,
  }

  // eslint-disable-next-line no-console
  console.log("\n=== ILLUSION SHOPIFY -> MEDUSA S3 WEBP SYNC SUMMARY ===")
  // eslint-disable-next-line no-console
  console.table([summaryTable])

  if (result.errors.length > 0) {
    logger.warn(
      `[CLI Shopify Sync] Completed with ${result.errors.length} error(s):`
    )
    for (const err of result.errors) {
      logger.warn(`  - ${err.handle} (${err.title}): ${err.error}`)
    }
  } else {
    logger.info("[CLI Shopify Sync] Completed cleanly with 0 errors.")
  }
}
