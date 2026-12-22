export type OrderWithIllusionNumber = {
  id?: string | null
  display_id?: number | string | null
  custom_display_id?: string | null
  metadata?: Record<string, unknown> | null
  shipping_address?: { first_name?: string | null } | null
  billing_address?: { first_name?: string | null } | null
  customer?: { first_name?: string | null } | null
}

export const ILLUSION_NATIVE_DISPLAY_ID_FLOOR = 29000000

/**
 * Returns the 8-digit ILLUSION Order Number (`29XXXX21`).
 *
 * Idempotency Guard:
 * 1. If `order.display_id` is already in the native 8-digit `29XXXX21` range (`>= 29000000`),
 *    returns `String(Math.trunc(Number(display_id)))` directly (never double-applying any offset).
 * 2. Otherwise reads `order.metadata?.illusion_order_number`, then `order.custom_display_id`.
 * 3. NEVER pads raw low `display_id` (`1`, `2`, `3`) into a misleading `29000221` string!
 */
export function getIllusionOrderNumber(
  order?: OrderWithIllusionNumber | null
): string {
  if (!order) {
    return ""
  }

  if (
    order.display_id !== null &&
    order.display_id !== undefined &&
    String(order.display_id).trim() !== ""
  ) {
    const cleanedDisplay = String(order.display_id).trim().replace(/^#+/, "")
    const numericDisplay = Number(cleanedDisplay)
    if (
      Number.isFinite(numericDisplay) &&
      numericDisplay >= ILLUSION_NATIVE_DISPLAY_ID_FLOOR
    ) {
      return String(Math.trunc(numericDisplay))
    }
  }

  const rawMetaNumber =
    order.metadata && typeof order.metadata === "object"
      ? order.metadata.illusion_order_number
      : undefined

  if (
    (typeof rawMetaNumber === "string" || typeof rawMetaNumber === "number") &&
    String(rawMetaNumber).trim() !== ""
  ) {
    return String(rawMetaNumber).trim().replace(/^#+/, "")
  }

  if (
    typeof order.custom_display_id === "string" &&
    order.custom_display_id.trim() !== ""
  ) {
    return order.custom_display_id.trim().replace(/^#+/, "")
  }

  if (
    order.display_id !== null &&
    order.display_id !== undefined &&
    String(order.display_id).trim() !== ""
  ) {
    return String(order.display_id).trim().replace(/^#+/, "")
  }

  const fallbackId = (order.id || "").trim()
  return fallbackId
    ? fallbackId.replace(/^order_/, "").slice(-8).toUpperCase()
    : ""
}

/**
 * Formats a customer first name cleanly into Title Case (e.g. `"POOYA"` / `"pooya"` -> `"Pooya"`).
 */
export function formatCustomerFirstName(raw?: unknown): string {
  if (typeof raw !== "string") {
    return ""
  }
  const cleaned = raw.trim().replace(/\s+/g, " ")
  if (!cleaned) {
    return ""
  }
  let capitalizeNext = true
  let result = ""
  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i]
    if (ch === " " || ch === "-" || ch === "'" || ch === "’") {
      result += ch
      capitalizeNext = true
    } else if (capitalizeNext) {
      result += ch.toUpperCase()
      capitalizeNext = false
    } else {
      result += ch.toLowerCase()
    }
  }
  return result
}

export function resolveOrderCustomerFirstName(
  order?: OrderWithIllusionNumber | null
): string {
  if (!order) {
    return ""
  }
  const rawFirst =
    order.shipping_address?.first_name ||
    order.billing_address?.first_name ||
    order.customer?.first_name ||
    ""
  return formatCustomerFirstName(rawFirst)
}
