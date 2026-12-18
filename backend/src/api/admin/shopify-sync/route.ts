import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  getShopifySyncJobSnapshot,
  inspectMedusaCatalogCdnHealth,
  startBackgroundShopifyCatalogSync,
} from "../../../workflows/sync-shopify-products"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const [job, catalogHealth] = await Promise.all([
    Promise.resolve(getShopifySyncJobSnapshot()),
    inspectMedusaCatalogCdnHealth(req.scope),
  ])

  const effectiveRemainingShopifyCdnCount =
    job.status === "running"
      ? catalogHealth.remainingShopifyCdnCount
      : catalogHealth.remainingShopifyCdnCount

  res.status(200).json({
    ...job,
    remainingShopifyCdnCount: effectiveRemainingShopifyCdnCount,
    totalMedusaProducts: catalogHealth.totalMedusaProducts,
    totalPublishedProducts: catalogHealth.totalPublishedProducts,
    syncedFromShopifyCount: catalogHealth.syncedFromShopifyCount,
    s3Configured: catalogHealth.s3Configured,
    sourceDomain: catalogHealth.sourceDomain,
  })
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as { limit?: number; domain?: string }
  const queryLimit =
    req.query?.limit !== undefined ? Number(req.query.limit) : undefined
  const limit = body.limit ?? queryLimit

  try {
    const { alreadyRunning, job } = startBackgroundShopifyCatalogSync(
      req.scope,
      {
        limit,
        domain: body.domain,
      }
    )

    res.status(202).json({
      success: true,
      alreadyRunning,
      ...job,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    res.status(500).json({
      success: false,
      message,
    })
  }
}
