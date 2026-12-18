import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { sendCustomerPasswordResetEmail } from "../lib/transactional-emails"

export default async function passwordResetEmailSubscriber({
  event: { data },
  container,
}: SubscriberArgs<{
  entity_id: string
  actor_type: string
  token: string
  metadata?: Record<string, unknown>
}>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  if (data?.actor_type !== "customer") {
    return
  }

  const email = (data?.entity_id || "").trim()
  const token = (data?.token || "").trim()

  if (!email || !token) {
    logger.warn(
      "[password-reset-email] auth.password_reset event for customer received without email or token."
    )
    return
  }

  try {
    const result = await sendCustomerPasswordResetEmail({ email, token })
    logger.info(
      `[password-reset-email] Sent customer password reset email to ${result.sentTo} (Message-ID: ${result.messageId}).`
    )
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    logger.error(
      `[password-reset-email] Non-fatal SMTP error sending customer password reset email to ${email}: ${message}`
    )
  }
}

export const config: SubscriberConfig = {
  event: "auth.password_reset",
}
