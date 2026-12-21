import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { assignDefaultRankToNewProduct } from "../lib/merchandising"

export default async function productCreatedRankSubscriber({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const productId = data?.id

  if (!productId) {
    return
  }

  try {
    const assignedRank = await assignDefaultRankToNewProduct(
      container,
      productId
    )
    if (assignedRank !== null) {
      logger.info(
        `[merchandising] Assigned default sort_rank=${assignedRank} to newly created product ${productId}.`
      )
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    logger.warn(
      `[merchandising] Non-fatal warning assigning sort_rank on product.created (${productId}): ${msg}`
    )
  }
}

export const config: SubscriberConfig = {
  event: "product.created",
}
