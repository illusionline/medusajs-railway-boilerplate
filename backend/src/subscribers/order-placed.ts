import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { ensureOrderHasIllusionNumber } from "../lib/illusion-order-number"
import { sendOrderConfirmationEmail } from "../lib/order-confirmation-email"
import { syncOrderAndCustomerPhoneE164 } from "../lib/phone-e164"
import { sendInternalNewOrderAlertEmail } from "../lib/transactional-emails"

export default async function orderPlacedEmailSubscriber({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const orderId = data?.id

  if (!orderId) {
    logger.warn("[order-email] order.placed event received without order id.")
    return
  }

  // Ensure global 8-digit ILLUSION Order Number (29XXXX21) is persisted on order.metadata before dispatching emails
  try {
    await ensureOrderHasIllusionNumber(container, orderId)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    logger.warn(
      `[order-email] Non-fatal warning verifying illusion_order_number for ${orderId}: ${message}`
    )
  }

  // Ensure order shipping/billing phones and linked customer.phone are normalized to strict E.164 (+xxxxxxxxxxxx)
  try {
    await syncOrderAndCustomerPhoneE164(container, orderId)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    logger.warn(
      `[order-email] Non-fatal warning syncing E.164 phone for ${orderId}: ${message}`
    )
  }

  // 1. Customer Ready-to-Wear Order Confirmation Receipt
  try {
    const result = await sendOrderConfirmationEmail(container, orderId, {
      force: false,
    })

    if (result.skipped) {
      logger.info(
        `[order-email] Skipped duplicate confirmation email for order ${orderId} (already sent at ${result.sentAt}).`
      )
    } else {
      logger.info(
        `[order-email] Sent order confirmation email for order ${orderId} to ${result.sentTo} (Message-ID: ${result.messageId}).`
      )
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    logger.error(
      `[order-email] Non-fatal SMTP error sending confirmation for order ${orderId}: ${message}`
    )
  }

  // 2. Internal Concierge New-Order Alert (isolated try/catch so it never blocks customer receipts)
  try {
    const alertResult = await sendInternalNewOrderAlertEmail(
      container,
      orderId,
      { force: false }
    )

    if (alertResult.skipped) {
      logger.info(
        `[order-email] Skipped duplicate internal new-order alert for order ${orderId} (already sent at ${alertResult.sentAt}).`
      )
    } else {
      logger.info(
        `[order-email] Sent internal new-order alert for order ${orderId} to ${alertResult.sentTo} (Message-ID: ${alertResult.messageId}).`
      )
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    logger.error(
      `[order-email] Non-fatal SMTP error sending internal alert for order ${orderId}: ${message}`
    )
  }
}

export const config: SubscriberConfig = {
  event: "order.placed",
}
