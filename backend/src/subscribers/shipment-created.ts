import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { sendShipmentDispatchedEmail } from "../lib/transactional-emails"

export default async function shipmentCreatedEmailSubscriber({
  event: { data },
  container,
}: SubscriberArgs<{ id: string; no_notification?: boolean }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const fulfillmentId = data?.id

  if (!fulfillmentId) {
    logger.warn(
      "[shipment-email] shipment.created event received without fulfillment id."
    )
    return
  }

  try {
    const result = await sendShipmentDispatchedEmail(container, fulfillmentId, {
      noNotification: Boolean(data?.no_notification),
      force: false,
    })

    if (result.skipped) {
      logger.info(
        `[shipment-email] Skipped shipment dispatched email for fulfillment ${fulfillmentId} (reason: ${result.reason || "skipped"}).`
      )
    } else {
      logger.info(
        `[shipment-email] Sent shipment dispatched email for fulfillment ${fulfillmentId} to ${result.sentTo} (Message-ID: ${result.messageId}).`
      )
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    logger.error(
      `[shipment-email] Non-fatal SMTP error sending shipment email for fulfillment ${fulfillmentId}: ${message}`
    )
  }
}

export const config: SubscriberConfig = {
  event: "shipment.created",
}
