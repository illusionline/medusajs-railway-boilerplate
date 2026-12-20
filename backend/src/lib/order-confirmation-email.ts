import { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils"
import {
  EmailAddressRecord,
  escapeHtml,
  extractStandardSizeLabel,
  formatAddressLines,
  formatAED,
  formatEditorialDate,
  formatUtcTimestamp,
  renderEditorialEmailShell,
  resolveEmailEnv,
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

type OrderLineItem = {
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
  payment_collections?: Array<{
    payments?: Array<{
      id?: string
      provider_id?: string | null
      amount?: unknown
      captured_at?: string | Date | null
      data?: Record<string, unknown> | null
    }> | null
  }> | null
}

function extractPaymentAuditSummary(
  order: OrderGraphRecord,
  formattedTotal: string
): {
  settlementLine: string
  referenceLine: string
} {
  const payment = order.payment_collections?.[0]?.payments?.[0]
  const data =
    payment?.data && typeof payment.data === "object"
      ? (payment.data as Record<string, unknown>)
      : {}
  const summary =
    data.paymentSummary && typeof data.paymentSummary === "object"
      ? (data.paymentSummary as Record<string, unknown>)
      : {}

  const origin = String(summary.origin || "").trim().toUpperCase()
  const scheme = String(summary.scheme || "").trim().toUpperCase()
  const maskedPan = String(summary.maskedPan || "").trim()
  const authCode = String(summary.authCode || "").trim()
  const paymentRef = String(
    summary.paymentReference || data.ngeniusOrderRef || payment?.id || ""
  ).trim()
  const ngeniusOrderRef = String(data.ngeniusOrderRef || "").trim()
  const rawState = String(
    summary.state ||
      data.ngeniusState ||
      (payment?.captured_at ? "CAPTURED" : "CAPTURED")
  )
    .trim()
    .toUpperCase()

  const methodParts: string[] = []
  if (origin.includes("APPLE")) {
    methodParts.push("APPLE_PAY")
  }
  if (scheme) {
    methodParts.push(scheme)
  } else if (!methodParts.length) {
    methodParts.push("CARD")
  }
  if (maskedPan) {
    methodParts.push(maskedPan)
  }

  const settlementStatus =
    rawState === "CAPTURED" || rawState === "PURCHASED"
      ? "CAPTURED"
      : rawState || "CAPTURED"

  const settlementLine = `${formattedTotal} — ${settlementStatus} (${methodParts.join(
    " · "
  )})`

  const refParts: string[] = []
  if (authCode) refParts.push(`Auth Code: ${authCode}`)
  if (ngeniusOrderRef) refParts.push(`Order Ref: ${ngeniusOrderRef}`)
  if (paymentRef && paymentRef !== ngeniusOrderRef) {
    refParts.push(`Payment Ref: ${paymentRef}`)
  }

  return {
    settlementLine,
    referenceLine: refParts.join(" · ") || "Verified Electronic Settlement",
  }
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
      "customer.first_name",
      "shipping_address.*",
      "billing_address.*",
      "shipping_methods.*",
      "payment_collections.payments.*",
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
  const refundPolicyUrl = `${env.storefrontUrl}/ae/policies/refund-policy`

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
      thumbnail:
        item.thumbnail && /^https?:\/\//i.test(item.thumbnail)
          ? item.thumbnail
          : null,
      quantity: qty,
      unitPriceFormatted: formatAED(unitPrice),
      lineTotalFormatted: formatAED(lineTotal),
    }
  })

  const termsAcceptedUtc = formatUtcTimestamp(
    existingMeta.terms_accepted_at || order.created_at
  )
  const paymentAudit = extractPaymentAuditSummary(order, formattedTotal)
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
            <td style="padding:5px 0;color:#767676;">Shipping (${escapeHtml(
              shippingMethodName
            )})</td>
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
            <td style="padding:14px 0 6px 0;border-top:1px solid #111111;font-size:12px;letter-spacing:0.18em;text-transform:uppercase;font-weight:600;color:#111111;">
              Total Settled (AED)
            </td>
            <td align="right" style="padding:14px 0 6px 0;border-top:1px solid #111111;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:600;color:#111111;">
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
      <td style="padding:24px 36px;border-top:1px solid #E5E5E5;border-bottom:1px solid #E5E5E5;background-color:#FAFAFA;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td valign="top" width="50%" style="padding-right:16px;">
              <div style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:#767676;margin-bottom:8px;">
                Shipping Address
              </div>
              <div style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.65;color:#111111;">
                ${shippingAddressLines.map((l) => escapeHtml(l)).join("<br />")}
              </div>
            </td>
            <td valign="top" width="50%" style="padding-left:16px;">
              <div style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:#767676;margin-bottom:8px;">
                Billing Address
              </div>
              <div style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.65;color:#111111;">
                ${billingAddressLines.map((l) => escapeHtml(l)).join("<br />")}
              </div>
            </td>
          </tr>
          <tr>
            <td colspan="2" style="padding-top:16px;">
              <div style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:#767676;margin-bottom:4px;">
                Dispatch Method
              </div>
              <div style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;color:#111111;font-weight:500;">
                ${escapeHtml(shippingMethodName)}
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- Ready-to-Wear Delivery, Customs & Returns Summary -->
    <tr>
      <td style="padding:28px 36px;">
        <div style="border:1px solid #E5E5E5;background-color:#FFFFFF;padding:20px 22px;">
          <div style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:11px;letter-spacing:0.18em;text-transform:uppercase;font-weight:600;color:#111111;margin-bottom:12px;border-bottom:1px solid #E5E5E5;padding-bottom:8px;">
            Dispatch, Delivery &amp; Client Policy Summary
          </div>

          <p style="margin:0 0 9px 0;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:11.5px;line-height:1.6;color:#333333;">
            <strong style="color:#111111;">Preparation &amp; Dispatch:</strong> Orders are prepared and quality-inspected prior to courier dispatch (typically 1&ndash;5 business days, depending on availability).
          </p>

          <p style="margin:0 0 9px 0;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:11.5px;line-height:1.6;color:#333333;">
            <strong style="color:#111111;">Regional Delivery Estimates:</strong> UAE complimentary courier delivery (1&ndash;2 business days from dispatch) &middot; GCC express delivery (2&ndash;3 business days from dispatch) &middot; International DHL Express worldwide delivery (2&ndash;5 business days from dispatch; international shipments outside the UAE ship DDU, where destination import duties and local taxes are the responsibility of the recipient).
          </p>

          <p style="margin:0 0 14px 0;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:11.5px;line-height:1.6;color:#333333;">
            <strong style="color:#111111;">Returns &amp; Size Exchanges:</strong> Unworn, unaltered items with original tags and security ribbon intact are eligible for Store Credit (in AED) or a standard size exchange within 15 days of delivery per our <a href="${escapeHtml(
              refundPolicyUrl
            )}" style="color:#111111;text-decoration:underline;">Refund &amp; Returns Policy</a>.
          </p>

          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid #E5E5E5;padding-top:10px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:11px;line-height:1.7;color:#111111;">
            <tr>
              <td style="padding-top:8px;color:#767676;width:44%;">&bull; Terms Accepted Timestamp (UTC):</td>
              <td style="padding-top:8px;font-weight:600;color:#111111;">${escapeHtml(
                termsAcceptedUtc
              )}</td>
            </tr>
            <tr>
              <td valign="top" style="color:#767676;">&bull; Payment Settlement:</td>
              <td style="font-weight:600;color:#111111;">
                ${escapeHtml(paymentAudit.settlementLine)}<br />
                <span style="font-weight:400;font-size:10px;color:#555555;">${escapeHtml(
                  paymentAudit.referenceLine
                )}</span>
              </td>
            </tr>
          </table>
        </div>
      </td>
    </tr>
  `

  const emailSubject = `ILLUSION — Order Confirmation (${illusionOrderNumber})`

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
    introHtml:
      "Thank you for shopping with ILLUSION. Your order has been confirmed and settled in United Arab Emirates Dirhams (AED).",
    ctaLabel: "View Order Online",
    ctaUrl: orderConfirmedUrl,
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
    `ILLUSION — ORDER CONFIRMATION`,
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
    `Shipping (${shippingMethodName}): ${formattedShipping}`,
    ...(discountAmount > 0
      ? [`Discount: - ${formatAED(discountAmount)}`]
      : []),
    ...(taxAmount > 0 ? [`Taxes: ${formatAED(taxAmount)}`] : []),
    `TOTAL SETTLED (AED): ${formattedTotal}`,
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
    "------------------------------------------------------------",
    "DISPATCH, DELIVERY & CLIENT POLICY SUMMARY",
    "------------------------------------------------------------",
    "• Preparation & Dispatch: Orders are prepared and quality-inspected prior to courier dispatch (typically 1–5 business days, depending on availability).",
    "• UAE Delivery: Complimentary courier delivery (1–2 business days from dispatch).",
    "• GCC Delivery: Express delivery (2–3 business days from dispatch).",
    "• International Delivery: DHL Express worldwide delivery (2–5 business days from dispatch; international shipments outside the UAE ship DDU, where destination import duties and local taxes are the responsibility of the recipient).",
    `• Returns & Size Exchanges: Unworn, unaltered items with original tags and security ribbon intact are eligible for Store Credit (in AED) or a standard size exchange within 15 days of delivery per our Refund & Returns Policy (${refundPolicyUrl}).`,
    "",
    `• Terms Accepted Timestamp (UTC): ${termsAcceptedUtc}`,
    `• Payment Settlement: ${paymentAudit.settlementLine} (${paymentAudit.referenceLine})`,
    "",
    `Questions? Contact ${env.gmailUser}.`,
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
