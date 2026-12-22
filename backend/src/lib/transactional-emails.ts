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
  formatAEDAmountOnly,
  formatEditorialDate,
  formatOrderDisplayId,
  renderEditorialEmailShell,
  resolveEmailEnv,
  resolveItemThumbnail,
  sendGmailSmtpMail,
  toSafeNumber,
} from "./gmail-smtp"
import { ensureOrderHasIllusionNumber } from "./illusion-order-number"
import { normalizePhoneToE164 } from "./phone-e164"

export type TransactionalEmailResult = {
  skipped: boolean
  reason?: string
  messageId: string
  sentTo: string
  sentAt: string
}

type OrderItemRecord = EmailThumbnailCandidateItem & {
  id: string
  title?: string | null
  product_title?: string | null
  subtitle?: string | null
  variant_title?: string | null
  variant_sku?: string | null
  thumbnail?: string | null
  quantity?: unknown
  unit_price?: unknown
  total?: unknown
  subtotal?: unknown
  metadata?: Record<string, unknown> | null
  variant?: {
    id?: string
    sku?: string | null
    title?: string | null
    thumbnail?: string | null
    images?: Array<{ url?: string | null } | null> | null
  } | null
  product?: {
    id?: string
    thumbnail?: string | null
    images?: Array<{ url?: string | null } | null> | null
    mid_code?: string | null
    metadata?: Record<string, unknown> | null
  } | null
}

type OrderRecord = {
  id: string
  display_id?: number | string | null
  email?: string | null
  created_at?: string | Date | null
  canceled_at?: string | Date | null
  currency_code?: string | null
  total?: unknown
  subtotal?: unknown
  item_subtotal?: unknown
  shipping_total?: unknown
  shipping_subtotal?: unknown
  metadata?: Record<string, unknown> | null
  items?: OrderItemRecord[] | null
  shipping_address?: EmailAddressRecord | null
  billing_address?: EmailAddressRecord | null
  shipping_methods?: Array<{
    id?: string
    name?: string | null
    amount?: unknown
  }> | null
  payment_collections?: Array<{
    status?: string | null
    payments?: Array<{
      id?: string
      provider_id?: string | null
      amount?: unknown
      captured_at?: string | Date | null
      data?: Record<string, unknown> | null
    }> | null
  }> | null
}

type FulfillmentLabelRecord = {
  id?: string
  tracking_number?: string | null
  tracking_url?: string | null
  label_url?: string | null
}

type FulfillmentItemRecord = {
  id?: string
  title?: string | null
  sku?: string | null
  quantity?: unknown
  line_item_id?: string | null
}

type FulfillmentGraphRecord = {
  id: string
  shipped_at?: string | Date | null
  canceled_at?: string | Date | null
  labels?: FulfillmentLabelRecord[] | null
  items?: FulfillmentItemRecord[] | null
  delivery_address?: EmailAddressRecord | null
  order?: OrderRecord | null
}

function resolveItemSkuOrProductId(item: OrderItemRecord): string {
  const productMetaId =
    item.product?.metadata &&
    typeof item.product.metadata === "object" &&
    typeof item.product.metadata.product_id === "string"
      ? item.product.metadata.product_id.trim()
      : ""

  const itemMetaId =
    item.metadata &&
    typeof item.metadata === "object" &&
    typeof item.metadata.product_id === "string"
      ? item.metadata.product_id.trim()
      : ""

  return (
    (item.variant_sku || "").trim() ||
    (item.variant?.sku || "").trim() ||
    productMetaId ||
    (item.product?.mid_code || "").trim() ||
    itemMetaId ||
    "—"
  )
}

function resolveCustomerFullName(order: OrderRecord): string {
  const shipName = [
    order.shipping_address?.first_name,
    order.shipping_address?.last_name,
  ]
    .map((s) => (s || "").trim())
    .filter(Boolean)
    .join(" ")
  if (shipName) return shipName

  const billName = [
    order.billing_address?.first_name,
    order.billing_address?.last_name,
  ]
    .map((s) => (s || "").trim())
    .filter(Boolean)
    .join(" ")
  if (billName) return billName

  return (order.email || "Guest Client").trim()
}

function resolvePaymentStatusSummary(
  order: OrderRecord,
  formattedTotal: string
): string {
  const payment = order.payment_collections?.[0]?.payments?.[0]
  const data =
    payment?.data && typeof payment.data === "object"
      ? (payment.data as Record<string, unknown>)
      : {}
  const summary =
    data.paymentSummary && typeof data.paymentSummary === "object"
      ? (data.paymentSummary as Record<string, unknown>)
      : {}

  const scheme = String(summary.scheme || "").trim().toUpperCase()
  const maskedPan = String(summary.maskedPan || "").trim()
  const rawState = String(
    summary.state ||
      data.ngeniusState ||
      (payment?.captured_at ? "CAPTURED" : "AUTHORIZED / CAPTURED")
  )
    .trim()
    .toUpperCase()

  const details = [scheme, maskedPan].filter(Boolean).join(" · ")
  return details
    ? `${formattedTotal} — ${rawState} (${details})`
    : `${formattedTotal} — ${rawState}`
}

async function readFreshOrderMetadata(
  container: MedusaContainer,
  orderId: string
): Promise<Record<string, unknown>> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: ["id", "metadata"],
    filters: { id: orderId },
  })
  const raw = data?.[0]?.metadata
  return raw && typeof raw === "object"
    ? (raw as Record<string, unknown>)
    : {}
}

/**
 * 1. Internal Concierge New-Order Alert (`order.placed`)
 * Sends an actionable order summary to `ADMIN_ALERT_EMAIL` (default `support@illusionline.com`).
 */
export async function sendInternalNewOrderAlertEmail(
  container: MedusaContainer,
  orderId: string,
  options?: { force?: boolean }
): Promise<TransactionalEmailResult> {
  if (!orderId || !orderId.trim()) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Order ID is required to send internal new-order alert."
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
      "email",
      "created_at",
      "currency_code",
      "total",
      "subtotal",
      "item_subtotal",
      "shipping_total",
      "shipping_subtotal",
      "metadata",
      "items.*",
      "items.thumbnail",
      "items.variant.*",
      "items.variant.sku",
      "items.product.id",
      "items.product.thumbnail",
      "items.product.images.*",
      "items.product.mid_code",
      "items.product.metadata",
      "shipping_address.*",
      "billing_address.*",
      "shipping_methods.*",
      "payment_collections.status",
      "payment_collections.payments.*",
    ],
    filters: { id: orderId },
  })

  const order = (orders?.[0] || null) as OrderRecord | null
  if (!order) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Order ${orderId} not found.`
    )
  }

  const existingMeta =
    order.metadata && typeof order.metadata === "object"
      ? (order.metadata as Record<string, unknown>)
      : {}

  if (!options?.force && existingMeta.admin_alert_email_sent_at) {
    return {
      skipped: true,
      reason: "already_sent",
      messageId: String(existingMeta.admin_alert_email_message_id || ""),
      sentTo: env.adminAlertEmail,
      sentAt: String(existingMeta.admin_alert_email_sent_at),
    }
  }

  const displayId = formatOrderDisplayId(order)
  const customerName = resolveCustomerFullName(order)
  const countryCode = (
    order.shipping_address?.country_code ||
    order.billing_address?.country_code ||
    "AE"
  )
    .trim()
    .toUpperCase()

  const totalAmount = toSafeNumber(order.total)
  const formattedTotalAmountOnly = formatAEDAmountOnly(totalAmount)
  const formattedTotal = formatAED(totalAmount)
  const shippingAmount =
    toSafeNumber(order.shipping_total) || toSafeNumber(order.shipping_subtotal)
  const shippingMethodName =
    order.shipping_methods?.[0]?.name?.trim() ||
    (countryCode === "AE"
      ? "Complimentary UAE Courier"
      : "DHL Express Worldwide")

  const customerEmail = (order.email || "Not provided").trim()
  const rawPhone = (
    order.shipping_address?.phone ||
    order.billing_address?.phone ||
    ""
  ).trim()
  const customerPhone = rawPhone
    ? normalizePhoneToE164(rawPhone, countryCode) || rawPhone
    : "Not provided"
  const shippingAddressLines = formatAddressLines(order.shipping_address)
  const paymentStatus = resolvePaymentStatusSummary(order, formattedTotal)
  const adminOrderUrl = `${env.backendUrl}/app/orders/${encodeURIComponent(
    order.id
  )}`
  const orderDateFormatted = formatEditorialDate(order.created_at)

  const items = Array.isArray(order.items) ? order.items : []
  const alertItems = items.map((item) => {
    const qty = Math.max(1, Math.round(toSafeNumber(item.quantity) || 1))
    const lineTotal =
      toSafeNumber(item.total) ||
      toSafeNumber(item.subtotal) ||
      toSafeNumber(item.unit_price) * qty
    const unitPrice = toSafeNumber(item.unit_price) || lineTotal / qty

    return {
      title: (item.product_title || item.title || "ILLUSION Gown").trim(),
      sku: resolveItemSkuOrProductId(item),
      size: extractStandardSizeLabel(item) || "Standard",
      thumbnail: resolveItemThumbnail(item),
      quantity: qty,
      unitPriceFormatted: formatAED(unitPrice),
      lineTotalFormatted: formatAED(lineTotal),
    }
  })

  const itemsRowsHtml = alertItems
    .map((item) => {
      const thumbCell = item.thumbnail
        ? `<img src="${escapeHtml(item.thumbnail)}" alt="${escapeHtml(
            item.title
          )}" width="56" height="72" style="display:block;width:56px;height:72px;object-fit:cover;border:1px solid #E5E5E5;background-color:#F7F7F7;" />`
        : `<div style="width:56px;height:72px;border:1px solid #E5E5E5;background-color:#F7F7F7;text-align:center;line-height:72px;font-family:Georgia,serif;font-size:11px;color:#767676;">IL</div>`

      return `
      <tr>
        <td valign="top" width="68" style="padding:12px 12px 12px 0;border-bottom:1px solid #E5E5E5;">
          ${thumbCell}
        </td>
        <td valign="top" style="padding:12px 10px 12px 0;border-bottom:1px solid #E5E5E5;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:13px;color:#111111;">
          <strong>${escapeHtml(item.title)}</strong><br />
          <span style="font-size:11px;color:#767676;">SKU / ID: ${escapeHtml(
            item.sku
          )} &middot; Size: ${escapeHtml(item.size)}</span>
        </td>
        <td valign="top" align="center" style="padding:12px 8px;border-bottom:1px solid #E5E5E5;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;color:#111111;">
          ${item.quantity}
        </td>
        <td valign="top" align="right" style="padding:12px 0 12px 8px;border-bottom:1px solid #E5E5E5;white-space:nowrap;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;color:#111111;">
          ${escapeHtml(item.unitPriceFormatted)}
        </td>
      </tr>`
    })
    .join("")

  const bodyRowsHtml = `
      <tr>
        <td style="padding:26px 36px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.65;color:#111111;background:#FAFAFA;border:1px solid #E5E5E5;padding:16px 18px;">
            <tr>
              <td style="color:#767676;width:36%;">Order Number:</td>
              <td><strong>${escapeHtml(displayId)}</strong></td>
            </tr>
            <tr>
              <td style="color:#767676;width:36%;">Client:</td>
              <td><strong>${escapeHtml(customerName)}</strong></td>
            </tr>
          <tr>
            <td style="color:#767676;">Email:</td>
            <td><a href="mailto:${escapeHtml(
              customerEmail
            )}" style="color:#111111;">${escapeHtml(customerEmail)}</a></td>
          </tr>
          <tr>
            <td style="color:#767676;">Telephone:</td>
            <td>${escapeHtml(customerPhone)}</td>
          </tr>
          <tr>
            <td style="color:#767676;">Destination Country:</td>
            <td><strong>${escapeHtml(countryCode)}</strong></td>
          </tr>
          <tr>
            <td style="color:#767676;">Shipping Method:</td>
            <td>${escapeHtml(shippingMethodName)} (${
    shippingAmount === 0 ? "AED 0" : escapeHtml(formatAED(shippingAmount))
  })</td>
          </tr>
          <tr>
            <td style="color:#767676;">Payment Status:</td>
            <td><strong>${escapeHtml(paymentStatus)}</strong></td>
          </tr>
        </table>
      </td>
    </tr>

    <tr>
      <td style="padding:0 36px 24px 36px;">
        <div style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:#767676;margin-bottom:8px;">
          Ordered Items
        </div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <th colspan="2" align="left" style="padding:6px 0;border-bottom:1px solid #111111;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:10px;letter-spacing:0.14em;text-transform:uppercase;color:#767676;">Item / SKU / Size</th>
            <th align="center" style="padding:6px 8px;border-bottom:1px solid #111111;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:10px;letter-spacing:0.14em;text-transform:uppercase;color:#767676;">Qty</th>
            <th align="right" style="padding:6px 0;border-bottom:1px solid #111111;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:10px;letter-spacing:0.14em;text-transform:uppercase;color:#767676;">Unit Price</th>
          </tr>
          ${itemsRowsHtml}
        </table>
        <div style="margin-top:14px;text-align:right;font-family:Georgia,'Times New Roman',serif;font-size:18px;font-weight:600;color:#111111;">
          Total: ${escapeHtml(formattedTotal)}
        </div>
      </td>
    </tr>

    <tr>
      <td style="padding:20px 36px 28px 36px;border-top:1px solid #E5E5E5;background:#FAFAFA;">
        <div style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:#767676;margin-bottom:6px;">
          Shipping Destination
        </div>
        <div style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.65;color:#111111;">
          ${shippingAddressLines.map((l) => escapeHtml(l)).join("<br />")}
        </div>
      </td>
    </tr>
  `

  const subject = `[NEW ORDER ${displayId}] ${customerName} — AED ${formattedTotalAmountOnly} (${countryCode})`

  const html = renderEditorialEmailShell({
    documentTitle: subject,
    heading: `New Order ${displayId}`,
    subheadline: `${orderDateFormatted} · ${countryCode} · ${formattedTotal}`,
    introHtml: `A new Ready-to-Wear order has been placed by <strong>${escapeHtml(
      customerName
    )}</strong> and is ready for preparation and quality inspection.`,
    ctaLabel: "Open Order in Medusa Admin",
    ctaUrl: adminOrderUrl,
    bodyRowsHtml,
    supportEmail: env.gmailUser,
  })

  const text = [
    subject,
    `Order Number: ${displayId}`,
    `Date: ${orderDateFormatted}`,
    `Order ID: ${order.id}`,
    `Medusa Admin Link: ${adminOrderUrl}`,
    "",
    `Client: ${customerName}`,
    `Email: ${customerEmail}`,
    `Phone: ${customerPhone}`,
    `Country: ${countryCode}`,
    `Shipping Method: ${shippingMethodName} (${
      shippingAmount === 0 ? "AED 0" : formatAED(shippingAmount)
    })`,
    `Payment Status: ${paymentStatus}`,
    "",
    "ORDERED ITEMS",
    ...alertItems.map(
      (item) =>
        `- ${item.title} | SKU: ${item.sku} | Size: ${item.size} | Qty: ${item.quantity} | Unit: ${item.unitPriceFormatted}`
    ),
    "",
    `TOTAL: ${formattedTotal}`,
    "",
    "SHIPPING ADDRESS",
    ...shippingAddressLines,
  ].join("\n")

  const dispatched = await sendGmailSmtpMail({
    to: env.adminAlertEmail,
    replyTo: customerEmail.includes("@") ? customerEmail : env.gmailUser,
    subject,
    text,
    html,
  })

  const latestMeta = await readFreshOrderMetadata(container, order.id)
  await orderModuleService.updateOrders(order.id, {
    metadata: {
      ...latestMeta,
      admin_alert_email_message_id: dispatched.messageId,
      admin_alert_email_sent_at: dispatched.sentAt,
      admin_alert_email_to: env.adminAlertEmail,
    },
  })

  return {
    skipped: false,
    messageId: dispatched.messageId,
    sentTo: env.adminAlertEmail,
    sentAt: dispatched.sentAt,
  }
}

function resolveTrackingUrlForLabel({
  trackingNumber,
  trackingUrl,
  destinationCountry,
  shippingMethodName,
}: {
  trackingNumber: string
  trackingUrl: string
  destinationCountry: string
  shippingMethodName: string
}): string {
  if (trackingUrl && /^https?:\/\//i.test(trackingUrl)) {
    return trackingUrl
  }
  const cleanNumber = trackingNumber.trim()
  if (!cleanNumber) {
    return ""
  }
  const compactDigits = cleanNumber.replace(/\s+/g, "")
  const isDhlShipment =
    destinationCountry.toLowerCase() !== "ae" ||
    /^\d{10}$/.test(compactDigits) ||
    /dhl/i.test(shippingMethodName)

  if (isDhlShipment) {
    return `https://www.dhl.com/en/express/tracking.html?AWB=${encodeURIComponent(
      compactDigits
    )}`
  }

  return ""
}

/**
 * 2. Shipment Dispatched + Tracking Email (`shipment.created`)
 * Triggered when a fulfillment is marked shipped in Medusa Admin (`createOrderShipmentWorkflow`).
 */
export async function sendShipmentDispatchedEmail(
  container: MedusaContainer,
  fulfillmentId: string,
  options?: { noNotification?: boolean; force?: boolean }
): Promise<TransactionalEmailResult> {
  if (!fulfillmentId || !fulfillmentId.trim()) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Fulfillment ID is required to send shipment dispatched email."
    )
  }

  if (options?.noNotification && !options?.force) {
    return {
      skipped: true,
      reason: "no_notification",
      messageId: "",
      sentTo: "",
      sentAt: "",
    }
  }

  const env = resolveEmailEnv()
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const orderModuleService = container.resolve(Modules.ORDER)

  const { data: fulfillments } = await query.graph({
    entity: "fulfillment",
    fields: [
      "id",
      "shipped_at",
      "canceled_at",
      "labels.*",
      "items.*",
      "delivery_address.*",
      "order.id",
      "order.display_id",
      "order.email",
      "order.currency_code",
      "order.metadata",
      "order.items.*",
      "order.items.variant.*",
      "order.items.product.thumbnail",
      "order.items.product.images.*",
      "order.shipping_address.*",
      "order.shipping_methods.*",
    ],
    filters: { id: fulfillmentId },
  })

  const fulfillment = (fulfillments?.[0] ||
    null) as FulfillmentGraphRecord | null
  if (!fulfillment) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Fulfillment ${fulfillmentId} not found.`
    )
  }

  let order = fulfillment.order || null
  if (!order) {
    const { data: links } = await query.graph({
      entity: "order_fulfillment",
      fields: ["order_id", "fulfillment_id"],
      filters: { fulfillment_id: fulfillmentId },
    })
    const linkedOrderId = links?.[0]?.order_id
    if (linkedOrderId) {
      const { data: fetchedOrders } = await query.graph({
        entity: "order",
        fields: [
          "id",
          "display_id",
          "email",
          "currency_code",
          "metadata",
          "items.*",
          "items.variant.*",
          "items.product.thumbnail",
          "items.product.images.*",
          "shipping_address.*",
          "shipping_methods.*",
        ],
        filters: { id: linkedOrderId },
      })
      order = (fetchedOrders?.[0] || null) as OrderRecord | null
    }
  }

  if (!order) {
    return {
      skipped: true,
      reason: "no_linked_order",
      messageId: "",
      sentTo: "",
      sentAt: "",
    }
  }

  const recipientEmail = (order.email || "").trim()
  if (!recipientEmail) {
    return {
      skipped: true,
      reason: "missing_customer_email",
      messageId: "",
      sentTo: "",
      sentAt: "",
    }
  }

  const existingMeta =
    order.metadata && typeof order.metadata === "object"
      ? (order.metadata as Record<string, unknown>)
      : {}

  const sentFulfillments = Array.isArray(existingMeta.shipped_email_fulfillments)
    ? existingMeta.shipped_email_fulfillments.map((v) => String(v))
    : []

  if (!options?.force && sentFulfillments.includes(fulfillment.id)) {
    return {
      skipped: true,
      reason: "already_sent_for_fulfillment",
      messageId: "",
      sentTo: recipientEmail,
      sentAt: String(existingMeta.last_shipped_email_sent_at || ""),
    }
  }

  const displayId = formatOrderDisplayId(order)
  const destinationAddr =
    order.shipping_address || fulfillment.delivery_address || null
  const destinationCountry = (destinationAddr?.country_code || "AE")
    .trim()
    .toLowerCase()
  const shippingMethodName =
    order.shipping_methods?.[0]?.name?.trim() ||
    (destinationCountry === "ae"
      ? "Complimentary UAE Courier"
      : "DHL Express Worldwide")

  const rawLabels = Array.isArray(fulfillment.labels) ? fulfillment.labels : []
  const trackingEntries = rawLabels
    .map((lbl) => {
      const trackingNumber = (lbl.tracking_number || "").trim()
      const rawUrl = (lbl.tracking_url || "").trim()
      if (!trackingNumber && !rawUrl) return null
      const resolvedUrl = resolveTrackingUrlForLabel({
        trackingNumber,
        trackingUrl: rawUrl,
        destinationCountry,
        shippingMethodName,
      })
      return {
        trackingNumber: trackingNumber || "Assigned by Courier",
        trackingUrl: resolvedUrl,
      }
    })
    .filter(
      (
        entry
      ): entry is {
        trackingNumber: string
        trackingUrl: string
      } => Boolean(entry)
    )

  const primaryTrackingUrl =
    trackingEntries.find((t) => Boolean(t.trackingUrl))?.trackingUrl || ""
  const orderOnlineUrl = `${env.storefrontUrl}/ae/order/${encodeURIComponent(
    order.id
  )}/confirmed`

  const orderItems = Array.isArray(order.items) ? order.items : []
  const orderItemById = new Map<string, OrderItemRecord>()
  for (const item of orderItems) {
    if (item?.id) {
      orderItemById.set(item.id, item)
    }
  }

  const rawFulfillmentItems = Array.isArray(fulfillment.items)
    ? fulfillment.items
    : []

  const dispatchedItems =
    rawFulfillmentItems.length > 0
      ? rawFulfillmentItems.map((fItem) => {
          const matched = fItem.line_item_id
            ? orderItemById.get(fItem.line_item_id)
            : undefined
          const qty = Math.max(
            1,
            Math.round(
              toSafeNumber(fItem.quantity) ||
                toSafeNumber(matched?.quantity) ||
                1
            )
          )
          return {
            title: (
              matched?.product_title ||
              matched?.title ||
              fItem.title ||
              "ILLUSION Gown"
            ).trim(),
            size: matched ? extractStandardSizeLabel(matched) : "",
            thumbnail: resolveItemThumbnail(matched),
            quantity: qty,
          }
        })
      : orderItems.map((item) => ({
          title: (item.product_title || item.title || "ILLUSION Gown").trim(),
          size: extractStandardSizeLabel(item),
          thumbnail: resolveItemThumbnail(item),
          quantity: Math.max(1, Math.round(toSafeNumber(item.quantity) || 1)),
        }))

  const shippingAddressLines = formatAddressLines(destinationAddr)
  const shippedDateFormatted = formatEditorialDate(
    fulfillment.shipped_at || new Date()
  )

  const trackingBlockHtml =
    trackingEntries.length > 0
      ? `
      <tr>
        <td style="padding:24px 36px 8px 36px;">
          <div style="border:1px solid #111111;background-color:#FAFAFA;padding:18px 22px;">
            <div style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:#767676;margin-bottom:8px;">
              Courier &amp; Tracking Details
            </div>
            <div style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;color:#333333;margin-bottom:10px;">
              Service: <strong style="color:#111111;">${escapeHtml(
                shippingMethodName
              )}</strong>
            </div>
            ${trackingEntries
              .map(
                (entry) => `
              <div style="margin-top:6px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;letter-spacing:0.06em;color:#111111;">
                Waybill / Tracking No: <strong>${escapeHtml(
                  entry.trackingNumber
                )}</strong>
                ${
                  entry.trackingUrl
                    ? ` &mdash; <a href="${escapeHtml(
                        entry.trackingUrl
                      )}" target="_blank" style="color:#111111;text-decoration:underline;font-size:12px;">Track Online</a>`
                    : ""
                }
              </div>`
              )
              .join("")}
          </div>
        </td>
      </tr>`
      : `
      <tr>
        <td style="padding:24px 36px 8px 36px;">
          <div style="border:1px solid #E5E5E5;background-color:#FAFAFA;padding:16px 20px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;color:#333333;">
            Courier Service: <strong style="color:#111111;">${escapeHtml(
              shippingMethodName
            )}</strong>
          </div>
        </td>
      </tr>`

  const dispatchedItemsHtml = dispatchedItems
    .map((item) => {
      const thumbCell = item.thumbnail
        ? `<img src="${escapeHtml(item.thumbnail)}" alt="${escapeHtml(
            item.title
          )}" width="60" height="75" style="display:block;width:60px;height:75px;object-fit:cover;border:1px solid #E5E5E5;background:#F7F7F7;" />`
        : `<div style="width:60px;height:75px;border:1px solid #E5E5E5;background:#F7F7F7;text-align:center;line-height:75px;font-family:Georgia,serif;font-size:11px;color:#767676;">IL</div>`

      return `
        <tr>
          <td valign="top" width="74" style="padding:14px 14px 14px 0;border-bottom:1px solid #E5E5E5;">
            ${thumbCell}
          </td>
          <td valign="top" style="padding:14px 12px 14px 0;border-bottom:1px solid #E5E5E5;">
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
          </td>
          <td valign="top" align="right" style="padding:14px 0;border-bottom:1px solid #E5E5E5;white-space:nowrap;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;color:#111111;">
            Qty: ${item.quantity}
          </td>
        </tr>`
    })
    .join("")

  const bodyRowsHtml = `
    ${trackingBlockHtml}

    <tr>
      <td style="padding:24px 36px;">
        <div style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:#767676;margin-bottom:8px;">
          Dispatched Pieces
        </div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          ${dispatchedItemsHtml}
        </table>
      </td>
    </tr>

    <tr>
      <td style="padding:22px 36px 28px 36px;border-top:1px solid #E5E5E5;background-color:#FAFAFA;">
        <div style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:#767676;margin-bottom:8px;">
          Delivery Destination
        </div>
        <div style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.65;color:#111111;">
          ${shippingAddressLines.map((l) => escapeHtml(l)).join("<br />")}
        </div>
      </td>
    </tr>
  `

  const subject = `Your ILLUSION Order ${displayId} Has Been Dispatched`

  const html = renderEditorialEmailShell({
    documentTitle: subject,
    heading: `Order ${displayId} Dispatched`,
    subheadline: `Order Number: ${displayId} · Dispatched ${shippedDateFormatted}`,
    introHtml:
      "Your ILLUSION order has passed final quality inspection and is now in transit with our courier partner.",
    ctaLabel: primaryTrackingUrl ? "Track Shipment" : "View Order Online",
    ctaUrl: primaryTrackingUrl || orderOnlineUrl,
    bodyRowsHtml,
    supportEmail: env.gmailUser,
  })

  const text = [
    `ILLUSION — ORDER ${displayId} DISPATCHED`,
    `Order Number: ${displayId}`,
    `Dispatch Date: ${shippedDateFormatted}`,
    `Courier Service: ${shippingMethodName}`,
    ...(trackingEntries.length > 0
      ? trackingEntries.map(
          (t) =>
            `Tracking Number: ${t.trackingNumber}${
              t.trackingUrl ? ` (${t.trackingUrl})` : ""
            }`
        )
      : []),
    "",
    "DISPATCHED PIECES",
    ...dispatchedItems.map(
      (item) =>
        `- ${item.title}${item.size ? ` (Size: ${item.size})` : ""} | Qty: ${
          item.quantity
        }`
    ),
    "",
    "DELIVERY DESTINATION",
    ...shippingAddressLines,
    "",
    `View Order Online: ${orderOnlineUrl}`,
    `Questions? Contact ${env.gmailUser}.`,
  ].join("\n")

  const dispatched = await sendGmailSmtpMail({
    to: recipientEmail,
    subject,
    text,
    html,
  })

  const latestMeta = await readFreshOrderMetadata(container, order.id)
  const latestFulfillments = Array.isArray(
    latestMeta.shipped_email_fulfillments
  )
    ? latestMeta.shipped_email_fulfillments.map((v) => String(v))
    : []
  const mergedFulfillments = Array.from(
    new Set([...latestFulfillments, fulfillment.id])
  )

  await orderModuleService.updateOrders(order.id, {
    metadata: {
      ...latestMeta,
      shipped_email_fulfillments: mergedFulfillments,
      last_shipped_email_sent_at: dispatched.sentAt,
      last_shipped_email_message_id: dispatched.messageId,
    },
  })

  return {
    skipped: false,
    messageId: dispatched.messageId,
    sentTo: recipientEmail,
    sentAt: dispatched.sentAt,
  }
}

/**
 * 3. Customer Password Reset Email (`auth.password_reset`, `actor_type === "customer"`)
 */
export async function sendCustomerPasswordResetEmail({
  email,
  token,
}: {
  email: string
  token: string
}): Promise<TransactionalEmailResult> {
  const recipientEmail = (email || "").trim()
  const cleanToken = (token || "").trim()

  if (!recipientEmail || !cleanToken) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Customer email and reset token are required for password reset email."
    )
  }

  const env = resolveEmailEnv()
  const resetUrl = `${env.storefrontUrl}/reset-password?token=${encodeURIComponent(
    cleanToken
  )}&email=${encodeURIComponent(recipientEmail)}`

  const subject = "Reset Your ILLUSION Password"

  const bodyRowsHtml = `
    <tr>
      <td style="padding:26px 36px 30px 36px;">
        <div style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.7;color:#333333;">
          <p style="margin:0 0 12px 0;">
            For your security, this password reset link remains active for <strong style="color:#111111;">15 minutes</strong> and can only be used once.
          </p>
          <p style="margin:0 0 14px 0;">
            If the button above does not open directly in your mail client, copy and paste this secure link into your browser:
          </p>
          <p style="margin:0 0 16px 0;padding:10px 12px;background:#FAFAFA;border:1px solid #E5E5E5;word-break:break-all;font-size:11px;color:#111111;">
            <a href="${escapeHtml(
              resetUrl
            )}" target="_blank" style="color:#111111;text-decoration:underline;">${escapeHtml(
    resetUrl
  )}</a>
          </p>
          <p style="margin:0;color:#767676;font-size:11.5px;">
            If you did not request a password reset for your ILLUSION client account, you can safely ignore this email — your password will remain unchanged.
          </p>
        </div>
      </td>
    </tr>
  `

  const html = renderEditorialEmailShell({
    documentTitle: subject,
    heading: "Password Reset",
    subheadline: "ILLUSION Client Account Security",
    introHtml: `We received a request to reset the password associated with <strong>${escapeHtml(
      recipientEmail
    )}</strong>.`,
    ctaLabel: "Reset Password",
    ctaUrl: resetUrl,
    bodyRowsHtml,
    supportEmail: env.gmailUser,
  })

  const text = [
    "ILLUSION — PASSWORD RESET",
    "",
    `We received a request to reset the password for your ILLUSION client account (${recipientEmail}).`,
    "",
    `Reset Your Password: ${resetUrl}`,
    "",
    "For your security, this link expires in 15 minutes.",
    "If you did not request a password reset, you can safely ignore this email and your password will remain unchanged.",
    "",
    `Questions? Contact ${env.gmailUser}.`,
  ].join("\n")

  const dispatched = await sendGmailSmtpMail({
    to: recipientEmail,
    subject,
    text,
    html,
  })

  return {
    skipped: false,
    messageId: dispatched.messageId,
    sentTo: recipientEmail,
    sentAt: dispatched.sentAt,
  }
}

/**
 * 4. Order Canceled Email (`order.canceled`)
 */
export async function sendOrderCanceledEmail(
  container: MedusaContainer,
  orderId: string,
  options?: { force?: boolean }
): Promise<TransactionalEmailResult> {
  if (!orderId || !orderId.trim()) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Order ID is required to send order cancellation email."
    )
  }

  const env = resolveEmailEnv()
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const orderModuleService = container.resolve(Modules.ORDER)

  const { data: orders } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "display_id",
      "email",
      "created_at",
      "canceled_at",
      "currency_code",
      "total",
      "metadata",
      "items.*",
      "items.variant.*",
      "items.product.thumbnail",
      "items.product.images.*",
    ],
    filters: { id: orderId },
  })

  const order = (orders?.[0] || null) as OrderRecord | null
  if (!order) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Order ${orderId} not found.`
    )
  }

  const recipientEmail = (order.email || "").trim()
  if (!recipientEmail) {
    return {
      skipped: true,
      reason: "missing_customer_email",
      messageId: "",
      sentTo: "",
      sentAt: "",
    }
  }

  const existingMeta =
    order.metadata && typeof order.metadata === "object"
      ? (order.metadata as Record<string, unknown>)
      : {}

  if (!options?.force && existingMeta.cancellation_email_sent_at) {
    return {
      skipped: true,
      reason: "already_sent",
      messageId: String(existingMeta.cancellation_email_message_id || ""),
      sentTo: recipientEmail,
      sentAt: String(existingMeta.cancellation_email_sent_at),
    }
  }

  const displayId = formatOrderDisplayId(order)
  const canceledDateFormatted = formatEditorialDate(
    order.canceled_at || new Date()
  )
  const formattedTotal = formatAED(toSafeNumber(order.total))

  const items = Array.isArray(order.items) ? order.items : []
  const canceledItems = items.map((item) => {
    const qty = Math.max(1, Math.round(toSafeNumber(item.quantity) || 1))
    const lineTotal =
      toSafeNumber(item.total) ||
      toSafeNumber(item.subtotal) ||
      toSafeNumber(item.unit_price) * qty

    return {
      title: (item.product_title || item.title || "ILLUSION Gown").trim(),
      size: extractStandardSizeLabel(item),
      thumbnail: resolveItemThumbnail(item),
      quantity: qty,
      lineTotalFormatted: formatAED(lineTotal),
    }
  })

  const itemsHtml = canceledItems
    .map((item) => {
      const thumbCell = item.thumbnail
        ? `<img src="${escapeHtml(item.thumbnail)}" alt="${escapeHtml(
            item.title
          )}" width="60" height="75" style="display:block;width:60px;height:75px;object-fit:cover;border:1px solid #E5E5E5;background:#F7F7F7;" />`
        : `<div style="width:60px;height:75px;border:1px solid #E5E5E5;background:#F7F7F7;text-align:center;line-height:75px;font-family:Georgia,serif;font-size:11px;color:#767676;">IL</div>`

      return `
        <tr>
          <td valign="top" width="74" style="padding:14px 14px 14px 0;border-bottom:1px solid #E5E5E5;">
            ${thumbCell}
          </td>
          <td valign="top" style="padding:14px 12px 14px 0;border-bottom:1px solid #E5E5E5;">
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
              Qty: ${item.quantity}
            </div>
          </td>
          <td valign="top" align="right" style="padding:14px 0;border-bottom:1px solid #E5E5E5;white-space:nowrap;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:13px;color:#111111;">
            ${escapeHtml(item.lineTotalFormatted)}
          </td>
        </tr>`
    })
    .join("")

  const bodyRowsHtml = `
    <tr>
      <td style="padding:26px 36px 20px 36px;">
        <div style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:#767676;margin-bottom:8px;">
          Canceled Items
        </div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          ${itemsHtml}
        </table>
        <div style="margin-top:14px;text-align:right;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:13px;color:#333333;">
          Order Total: <strong style="color:#111111;">${escapeHtml(
            formattedTotal
          )}</strong>
        </div>
      </td>
    </tr>

    <tr>
      <td style="padding:20px 36px 28px 36px;border-top:1px solid #E5E5E5;background:#FAFAFA;">
        <p style="margin:0;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.65;color:#333333;">
          If you have any questions regarding this cancellation or require assistance selecting another piece, please contact our client care team at <a href="mailto:${escapeHtml(
            env.gmailUser
          )}" style="color:#111111;text-decoration:underline;">${escapeHtml(
    env.gmailUser
  )}</a>.
        </p>
      </td>
    </tr>
  `

  const subject = `Your ILLUSION Order ${displayId} Has Been Canceled`

  const html = renderEditorialEmailShell({
    documentTitle: subject,
    heading: `Order ${displayId} Canceled`,
    subheadline: `Order Number: ${displayId} · ${canceledDateFormatted}`,
    introHtml: `This email confirms that your ILLUSION order <strong>${escapeHtml(
      displayId
    )}</strong> has been canceled.`,
    ctaLabel: "Explore Ready-to-Wear",
    ctaUrl: `${env.storefrontUrl}/ae/store`,
    bodyRowsHtml,
    supportEmail: env.gmailUser,
  })

  const text = [
    `ILLUSION — ORDER ${displayId} CANCELED`,
    `Order Number: ${displayId}`,
    `Date: ${canceledDateFormatted}`,
    `Order Reference: ${order.id}`,
    "",
    "CANCELED ITEMS",
    ...canceledItems.map(
      (item) =>
        `- ${item.title}${item.size ? ` (Size: ${item.size})` : ""} | Qty: ${
          item.quantity
        } | ${item.lineTotalFormatted}`
    ),
    "",
    `Order Total: ${formattedTotal}`,
    "",
    `If you have any questions regarding this cancellation, please contact ${env.gmailUser}.`,
  ].join("\n")

  const dispatched = await sendGmailSmtpMail({
    to: recipientEmail,
    subject,
    text,
    html,
  })

  const latestMeta = await readFreshOrderMetadata(container, order.id)
  await orderModuleService.updateOrders(order.id, {
    metadata: {
      ...latestMeta,
      cancellation_email_message_id: dispatched.messageId,
      cancellation_email_sent_at: dispatched.sentAt,
      cancellation_email_to: recipientEmail,
    },
  })

  return {
    skipped: false,
    messageId: dispatched.messageId,
    sentTo: recipientEmail,
    sentAt: dispatched.sentAt,
  }
}
