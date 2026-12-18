import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { sendOrderCanceledEmail } from "../lib/transactional-emails"

export default async function orderCanceledEmailSubscriber({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const orderId = data?.id

  if (!orderId) {
    logger.warn(
      "[order-canceled-email] order.canceled event received without order id."
    )
    return
  }

  try {
    const result = await sendOrderCanceledEmail(container, orderId, {
      force: false,
    })

    if (result.skipped) {
      logger.info(
        `[order-canceled-email] Skipped duplicate cancellation email for order ${orderId} (reason: ${result.reason || "already_sent"}).`
      )
    } else {
      logger.info(
        `[order-canceled-email] Sent order cancellation email for order ${orderId} to ${result.sentTo} (Message-ID: ${result.messageId}).`
      )
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    logger.error(
      `[order-canceled-email] Non-fatal SMTP error sending cancellation email for order ${orderId}: ${message}`
    )
  }
}

export const config: SubscriberConfig = {
  event: "order.canceled",
}
