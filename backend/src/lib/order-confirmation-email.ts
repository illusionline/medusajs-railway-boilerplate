import { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils"
import {
  EmailAddressRecord,
  EmailThumbnailCandidateItem,
  escapeHtml,
  extractStandardSizeLabel,
  formatAddressLines,
  formatAED,
  formatEditorialDate,
  renderEditorialEmailShell,
  resolveEmailEnv,
  resolveItemThumbnail,
  sendGmailSmtpMail,
  toSafeNumber,
} from "./gmail-smtp"
import {
  ensureOrderHasIllusionNumber,
  getIllusionOrderNumber,
  resolveOrderCustomerFirstName,
} from "./illusion-order-number"

export type SendOrderConfirmationResult = {
  skipped: boolean
  reason?: string
  messageId: string
  sentTo: string
  sentAt: string
}

type OrderLineItem = EmailThumbnailCandidateItem & {
  id: string
  title?: string | null
  product_title?: string | null
  subtitle?: string | null
  variant_title?: string | null
  thumbnail?: string | null
  quantity?: unknown
  unit_price?: unknown
  total?: unknown
  subtotal?: unknown
  metadata?: Record<string, unknown> | null
}

type OrderGraphRecord = {
  id: string
  display_id?: number | string | null
  custom_display_id?: string | null
  email?: string | null
  created_at?: string | Date | null
  currency_code?: string | null
  total?: unknown
  subtotal?: unknown
  item_subtotal?: unknown
  shipping_total?: unknown
  shipping_subtotal?: unknown
  discount_total?: unknown
  tax_total?: unknown
  metadata?: Record<string, unknown> | null
  items?: OrderLineItem[] | null
  customer?: {
    first_name?: string | null
  } | null
  shipping_address?: EmailAddressRecord | null
  billing_address?: EmailAddressRecord | null
  shipping_methods?: Array<{
    id?: string
    name?: string | null
    amount?: unknown
  }> | null
}

/**
 * Queries the full Medusa v2 Order, renders the Ready-to-Wear Luxury Order Confirmation
 * HTML + plain-text receipt, dispatches via Gmail SMTP (`smtp.gmail.com:465`),
 * and records delivery metadata on the order for idempotency.
 */
export async function sendOrderConfirmationEmail(
  container: MedusaContainer,
  orderId: string,
  options?: { force?: boolean }
): Promise<SendOrderConfirmationResult> {
  if (!orderId || !orderId.trim()) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Order ID is required to send order confirmation email."
    )
  }

  const env = resolveEmailEnv()
  await ensureOrderHasIllusionNumber(container, orderId).catch(() => null)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const orderModuleService = container.resolve(Modules.ORDER)

  const { data: orders } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "display_id",
      "custom_display_id",
      "email",
      "created_at",
      "currency_code",
      "total",
      "subtotal",
      "item_subtotal",
      "shipping_total",
      "shipping_subtotal",
      "discount_total",
      "tax_total",
      "metadata",
      "items.*",
      "items.thumbnail",
      "items.variant.*",
      "items.product.thumbnail",
      "items.product.images.*",
      "customer.first_name",
      "shipping_address.*",
      "billing_address.*",
      "shipping_methods.*",
    ],
    filters: { id: orderId },
  })

  const order = (orders?.[0] || null) as OrderGraphRecord | null
  if (!order) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Order ${orderId} not found.`
    )
  }

  const recipientEmail = (order.email || "").trim()
  if (!recipientEmail) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Order ${orderId} has no customer email address.`
    )
  }

  const existingMeta =
    order.metadata && typeof order.metadata === "object"
      ? (order.metadata as Record<string, unknown>)
      : {}

  if (!options?.force && existingMeta.confirmation_email_sent_at) {
    return {
      skipped: true,
      reason: "already_sent",
      messageId: String(existingMeta.confirmation_email_message_id || ""),
      sentTo: String(existingMeta.confirmation_email_to || recipientEmail),
      sentAt: String(existingMeta.confirmation_email_sent_at),
    }
  }

  const illusionOrderNumber = getIllusionOrderNumber(order)
  const customerFirstName = resolveOrderCustomerFirstName(order)
  const greetingHeading = customerFirstName
    ? `Thank you, ${customerFirstName}!`
    : "Thank you!"
  const orderConfirmedUrl = `${env.storefrontUrl}/ae/order/${encodeURIComponent(
    order.id
  )}/confirmed`

  const totalAmount = toSafeNumber(order.total)
  const subtotalAmount =
    toSafeNumber(order.item_subtotal) || toSafeNumber(order.subtotal)
  const shippingAmount =
    toSafeNumber(order.shipping_total) || toSafeNumber(order.shipping_subtotal)
  const discountAmount = toSafeNumber(order.discount_total)
  const taxAmount = toSafeNumber(order.tax_total)

  const formattedTotal = formatAED(totalAmount)
  const formattedSubtotal = formatAED(subtotalAmount)
  const formattedShipping =
    shippingAmount === 0 ? "Complimentary (AED 0)" : formatAED(shippingAmount)

  const displayCurrencyViewed = String(
    existingMeta.display_currency_viewed || ""
  )
    .trim()
    .toUpperCase()
  const showDisplayCurrencyNote =
    Boolean(displayCurrencyViewed) && displayCurrencyViewed !== "AED"

  const shippingCountry = (order.shipping_address?.country_code || "")
    .trim()
    .toLowerCase()
  const defaultShippingLabel =
    shippingCountry === "ae"
      ? "Complimentary UAE Courier"
      : "DHL Express Worldwide"
  const shippingMethodName =
    order.shipping_methods?.[0]?.name?.trim() || defaultShippingLabel

  const shippingAddressLines = formatAddressLines(order.shipping_address)
  const billingAddressLines = formatAddressLines(
    order.billing_address || order.shipping_address
  )

  const items = Array.isArray(order.items) ? order.items : []
  const enrichedItems = items.map((item) => {
    const qty = Math.max(1, Math.round(toSafeNumber(item.quantity) || 1))
    const lineTotal =
      toSafeNumber(item.total) ||
      toSafeNumber(item.subtotal) ||
      toSafeNumber(item.unit_price) * qty
    const unitPrice = toSafeNumber(item.unit_price) || lineTotal / qty

    return {
      title: (item.product_title || item.title || "ILLUSION Gown").trim(),
      size: extractStandardSizeLabel(item),
      thumbnail: resolveItemThumbnail(item),
      quantity: qty,
      unitPriceFormatted: formatAED(unitPrice),
      lineTotalFormatted: formatAED(lineTotal),
    }
  })

  const orderDateFormatted = formatEditorialDate(order.created_at)

  const itemsHtml = enrichedItems
    .map((item) => {
      const thumbCell = item.thumbnail
        ? `<img src="${escapeHtml(item.thumbnail)}" alt="${escapeHtml(
            item.title
          )}" width="60" height="75" style="display:block;width:60px;height:75px;object-fit:cover;border:1px solid #E5E5E5;background:#F7F7F7;" />`
        : `<div style="width:60px;height:75px;border:1px solid #E5E5E5;background:#F7F7F7;text-align:center;line-height:75px;font-family:Georgia,serif;font-size:11px;color:#767676;">IL</div>`

      return `
        <tr>
          <td valign="top" width="74" style="padding:16px 14px 16px 0;border-bottom:1px solid #E5E5E5;">
            ${thumbCell}
          </td>
          <td valign="top" style="padding:16px 12px 16px 0;border-bottom:1px solid #E5E5E5;">
            <div style="font-family:Georgia,'Times New Roman',serif;font-size:15px;line-height:1.35;color:#111111;">
              ${escapeHtml(item.title)}
            </div>
            ${
              item.size
                ? `<div style="margin-top:4px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:11px;letter-spacing:0.1em;text-transform:uppercase;color:#767676;">Size: ${escapeHtml(
                    item.size
                  )}</div>`
                : ""
            }
            <div style="margin-top:3px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:11px;color:#767676;">
              Qty: ${item.quantity} &times; ${escapeHtml(item.unitPriceFormatted)}
            </div>
          </td>
          <td valign="top" align="right" style="padding:16px 0;border-bottom:1px solid #E5E5E5;white-space:nowrap;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:13px;font-weight:500;color:#111111;">
            ${escapeHtml(item.lineTotalFormatted)}
          </td>
        </tr>
      `
    })
    .join("")

  const bodyRowsHtml = `
    <!-- Selected Pieces -->
    <tr>
      <td style="padding:28px 36px 12px 36px;">
        <div style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:#767676;margin-bottom:8px;">
          Selected Pieces
        </div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          ${itemsHtml}
        </table>
      </td>
    </tr>

    <!-- Totals in AED -->
    <tr>
      <td style="padding:16px 36px 28px 36px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:13px;color:#333333;">
          <tr>
            <td style="padding:5px 0;color:#767676;">Subtotal</td>
            <td align="right" style="padding:5px 0;color:#111111;">${escapeHtml(
              formattedSubtotal
            )}</td>
          </tr>
          <tr>
            <td style="padding:5px 0;color:#767676;">Shipping</td>
            <td align="right" style="padding:5px 0;color:#111111;">${escapeHtml(
              formattedShipping
            )}</td>
          </tr>
          ${
            discountAmount > 0
              ? `<tr>
                  <td style="padding:5px 0;color:#767676;">Discount</td>
                  <td align="right" style="padding:5px 0;color:#111111;">- ${escapeHtml(
                    formatAED(discountAmount)
                  )}</td>
                </tr>`
              : ""
          }
          ${
            taxAmount > 0
              ? `<tr>
                  <td style="padding:5px 0;color:#767676;">Taxes</td>
                  <td align="right" style="padding:5px 0;color:#111111;">${escapeHtml(
                    formatAED(taxAmount)
                  )}</td>
                </tr>`
              : ""
          }
          <tr>
            <td style="padding:14px 0 6px 0;border-top:1px solid #111111;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.4;letter-spacing:0.18em;text-transform:uppercase;font-weight:600;color:#111111;">
              TOTAL
            </td>
            <td align="right" style="padding:14px 0 6px 0;border-top:1px solid #111111;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.4;letter-spacing:0.18em;text-transform:uppercase;font-weight:600;color:#111111;white-space:nowrap;">
              ${escapeHtml(formattedTotal)}
            </td>
          </tr>
        </table>
        ${
          showDisplayCurrencyNote
            ? `<div style="margin-top:10px;padding:8px 12px;background:#FAFAFA;border:1px solid #E5E5E5;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:11px;color:#555555;">
                Display Currency Viewed at Checkout: <strong style="color:#111111;">${escapeHtml(
                  displayCurrencyViewed
                )}</strong> &mdash; Settled 100% in <strong style="color:#111111;">AED</strong>
              </div>`
            : ""
        }
      </td>
    </tr>

    <!-- Addresses & Dispatch Method -->
    <tr>
      <td style="padding:24px 36px 28px 36px;border-top:1px solid #E5E5E5;background-color:#FAFAFA;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td valign="top" width="50%" style="padding-right:16px;">
              <div style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:#767676;margin-bottom:8px;">
                Shipping Address
              </div>
              <div style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;font-weight:400;line-height:1.65;color:#111111;">
                ${shippingAddressLines.map((l) => escapeHtml(l)).join("<br />")}
              </div>
            </td>
            <td valign="top" width="50%" style="padding-left:16px;">
              <div style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:#767676;margin-bottom:8px;">
                Billing Address
              </div>
              <div style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;font-weight:400;line-height:1.65;color:#111111;">
                ${billingAddressLines.map((l) => escapeHtml(l)).join("<br />")}
              </div>
            </td>
          </tr>
          <tr>
            <td colspan="2" style="padding-top:16px;">
              <div style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:#767676;margin-bottom:4px;">
                Dispatch Method
              </div>
              <div style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;font-weight:400;line-height:1.65;color:#111111;">
                ${escapeHtml(shippingMethodName)}
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  `

  const emailSubject = `ILLUSIONLINE — Order Confirmation #${illusionOrderNumber}`

  const html = renderEditorialEmailShell({
    documentTitle: emailSubject,
    heading: greetingHeading,
    subheadline: "Your order has been received.",
    preserveHeadingCase: true,
    preserveSubheadlineCase: true,
    metaLines: [
      `Order Number: ${illusionOrderNumber}`,
      `Order Date: ${orderDateFormatted}`,
    ],
    ctaLabel: "View Order Online",
    ctaUrl: orderConfirmedUrl,
    ctaBackgroundColor: "#b5b5b5",
    bodyRowsHtml,
    supportEmail: env.gmailUser,
  })

  const plainTextItems = enrichedItems
    .map(
      (item) =>
        `- ${item.title}${item.size ? ` (Size: ${item.size})` : ""} | Qty: ${
          item.quantity
        } | ${item.lineTotalFormatted}`
    )
    .join("\n")

  const text = [
    `ILLUSIONLINE — ORDER CONFIRMATION #${illusionOrderNumber}`,
    greetingHeading,
    `Your order has been received.`,
    "",
    `Order Number: ${illusionOrderNumber}`,
    `Order Date: ${orderDateFormatted}`,
    `View Order Online: ${orderConfirmedUrl}`,
    "",
    "SELECTED PIECES",
    plainTextItems,
    "",
    `Subtotal: ${formattedSubtotal}`,
    `Shipping: ${formattedShipping}`,
    ...(discountAmount > 0
      ? [`Discount: - ${formatAED(discountAmount)}`]
      : []),
    ...(taxAmount > 0 ? [`Taxes: ${formatAED(taxAmount)}`] : []),
    `TOTAL: ${formattedTotal}`,
    ...(showDisplayCurrencyNote
      ? [
          `Display Currency Viewed at Checkout: ${displayCurrencyViewed} — Settled 100% in AED`,
        ]
      : []),
    "",
    "SHIPPING ADDRESS",
    ...shippingAddressLines,
    "",
    "BILLING ADDRESS",
    ...billingAddressLines,
    "",
    `DISPATCH METHOD: ${shippingMethodName}`,
    "",
    `Client Care: ${env.gmailUser}`,
    `© ${new Date().getUTCFullYear()} ILLUSION`,
  ].join("\n")

  const dispatched = await sendGmailSmtpMail({
    to: recipientEmail,
    subject: emailSubject,
    text,
    html,
  })

  const { data: latestOrders } = await query.graph({
    entity: "order",
    fields: ["id", "metadata"],
    filters: { id: order.id },
  })
  const latestMeta =
    latestOrders?.[0]?.metadata && typeof latestOrders[0].metadata === "object"
      ? (latestOrders[0].metadata as Record<string, unknown>)
      : existingMeta

  await orderModuleService.updateOrders(order.id, {
    metadata: {
      ...latestMeta,
      confirmation_email_message_id: dispatched.messageId,
      confirmation_email_sent_at: dispatched.sentAt,
      confirmation_email_to: recipientEmail,
    },
  })

  return {
    skipped: false,
    messageId: dispatched.messageId,
    sentTo: recipientEmail,
    sentAt: dispatched.sentAt,
  }
}
