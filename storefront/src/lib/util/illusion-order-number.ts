export const ILLUSION_ORDER_SEQUENCE_START = 1238

export type OrderWithIllusionNumber = {
  id?: string | null
  display_id?: number | string | null
  custom_display_id?: string | null
  metadata?: Record<string, unknown> | null
  shipping_address?: { first_name?: string | null } | null
  billing_address?: { first_name?: string | null } | null
  customer?: { first_name?: string | null } | null
}

/**
 * Returns the 8-digit ILLUSION Order Number (`29XXXX21`).
 * 1. Reads `order.metadata?.illusion_order_number` assigned atomically by the Postgres `BEFORE INSERT` trigger.
 * 2. Falls back cleanly for legacy pre-sequence test orders (`#1` -> `29000121`, `#2` -> `29000221`)
 *    strictly for display without touching or advancing `illusion_order_number_seq`.
 */
export function getIllusionOrderNumber(
  order?: OrderWithIllusionNumber | null
): string {
  if (!order) {
    return ""
  }

  const rawMetaNumber =
    order.metadata && typeof order.metadata === "object"
      ? order.metadata.illusion_order_number
      : undefined

  if (
    (typeof rawMetaNumber === "string" || typeof rawMetaNumber === "number") &&
    String(rawMetaNumber).trim() !== ""
  ) {
    return String(rawMetaNumber).trim()
  }

  if (
    typeof order.custom_display_id === "string" &&
    order.custom_display_id.trim() !== ""
  ) {
    return order.custom_display_id.trim()
  }

  if (
    order.display_id !== null &&
    order.display_id !== undefined &&
    String(order.display_id).trim() !== ""
  ) {
    const cleanDisplay = String(order.display_id).trim().replace(/^#/, "")
    if (/^\d+$/.test(cleanDisplay)) {
      if (/^29\d{4,}21$/.test(cleanDisplay)) {
        return cleanDisplay
      }
      const n = Number(cleanDisplay)
      if (Number.isFinite(n) && n > 0 && n < ILLUSION_ORDER_SEQUENCE_START) {
        return `29${String(Math.trunc(n)).padStart(4, "0")}21`
      }
      return `29${cleanDisplay.padStart(4, "0")}21`
    }
    return cleanDisplay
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
