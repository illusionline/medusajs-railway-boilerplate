import { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"

export const ILLUSION_ORDER_SEQUENCE_NAME = "illusion_order_number_seq"
export const ILLUSION_ORDER_CURRENT_COUNT = 1236
export const ILLUSION_ORDER_NEXT_COUNT = 1237
export const ILLUSION_SEQ_CALIBRATION_FLAG = "order_seq_calibrated_1236"

export function formatCounterAsIllusionOrderNumber(
  counter: number | bigint
): string {
  const numericStr = String(counter).trim()
  const padded =
    numericStr.length < 4 ? numericStr.padStart(4, "0") : numericStr
  return `29${padded}21`
}

type KnexRawConnection = {
  raw(sql: string): Promise<{ rows?: Array<Record<string, unknown>> } | unknown>
}

function extractRawRows(result: unknown): Array<Record<string, unknown>> {
  if (!result || typeof result !== "object") {
    return []
  }
  const maybeRows = (result as { rows?: unknown }).rows
  if (Array.isArray(maybeRows)) {
    return maybeRows as Array<Record<string, unknown>>
  }
  if (Array.isArray(result)) {
    return result as Array<Record<string, unknown>>
  }
  return []
}

export const ASSIGN_ILLUSION_ORDER_NUMBER_FN_SQL = `
CREATE OR REPLACE FUNCTION assign_illusion_order_number()
RETURNS TRIGGER AS $fn$
DECLARE
  base_meta jsonb;
BEGIN
  IF NEW.metadata IS NULL OR jsonb_typeof(NEW.metadata) <> 'object' THEN
    base_meta := '{}'::jsonb;
  ELSE
    base_meta := NEW.metadata;
  END IF;

  IF NULLIF(BTRIM(COALESCE(jsonb_extract_path_text(base_meta, 'illusion_order_number'), '')), '') IS NULL THEN
    NEW.metadata := base_meta || jsonb_build_object(
      'illusion_order_number',
      '29' || LPAD(nextval('illusion_order_number_seq')::text, 4, '0') || '21'
    );
  END IF;

  RETURN NEW;
END;
$fn$ LANGUAGE plpgsql
`

/**
 * Safely bootstraps `illusion_order_number_seq` (calibrated once to 1236 so the next `nextval`
 * yields 1237 -> `29123721`) and attaches `trg_assign_illusion_order_number` on `"order"`
 * using Medusa's native Knex `ContainerRegistrationKeys.PG_CONNECTION`.
 *
 * - Executes each DDL statement individually (no multi-statement `.raw()` calls).
 * - Uses `jsonb_extract_path_text` with zero `?` characters to avoid Knex bind-parameter traps.
 * - Runs `ALTER SEQUENCE illusion_order_number_seq MINVALUE 1` before `setval(..., 1236, true)`
 *   so an earlier sequence created with `MINVALUE 1238` never throws an out-of-bounds error.
 * - Wrapped in a top-level `try/catch` so it can NEVER crash Medusa server startup.
 */
export async function ensureIllusionOrderNumberSequence(
  container: MedusaContainer
): Promise<{
  lastValue: number
  isCalled: boolean
  nextOrderNumber: string
} | null> {
  let logger: { info?: (m: string) => void; warn?: (m: string) => void; error?: (m: string) => void } =
    console
  try {
    logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  } catch {
    logger = console
  }

  try {
    const pgConnection = container.resolve(
      ContainerRegistrationKeys.PG_CONNECTION
    ) as unknown as KnexRawConnection | undefined

    if (!pgConnection || typeof pgConnection.raw !== "function") {
      return null
    }

    // 1. One-time calibration flag table
    await pgConnection.raw(
      "CREATE TABLE IF NOT EXISTS illusion_system_flags (key TEXT PRIMARY KEY, created_at TIMESTAMPTZ DEFAULT NOW())"
    )

    // 2. Global sequence + explicit MINVALUE 1 relaxation (prevents setval 1236 out-of-bounds if MINVALUE was 1238)
    await pgConnection.raw(
      "CREATE SEQUENCE IF NOT EXISTS illusion_order_number_seq START WITH 1237 INCREMENT BY 1 MINVALUE 1"
    )
    await pgConnection.raw(
      "ALTER SEQUENCE illusion_order_number_seq MINVALUE 1"
    )

    // 3. One-time calibration to (1236, true) -> next nextval() = 1237 (29123721)
    const flagRes = await pgConnection.raw(
      "SELECT 1 FROM illusion_system_flags WHERE key = 'order_seq_calibrated_1236' LIMIT 1"
    )
    const flagRows = extractRawRows(flagRes)

    if (flagRows.length === 0) {
      const seqStateRes = await pgConnection.raw(
        "SELECT last_value, is_called FROM illusion_order_number_seq"
      )
      const seqStateRow = extractRawRows(seqStateRes)[0] || {}
      const currentLast = Number(seqStateRow.last_value ?? 1237)
      const currentCalled = Boolean(seqStateRow.is_called)

      if ((!currentCalled && currentLast <= 1238) || currentLast < 1236) {
        await pgConnection.raw(
          "SELECT setval('illusion_order_number_seq', 1236, true)"
        )
      }

      await pgConnection.raw(
        "INSERT INTO illusion_system_flags (key) VALUES ('order_seq_calibrated_1236') ON CONFLICT (key) DO NOTHING"
      )
    }

    // 4. Verify public."order".metadata exists before attaching BEFORE INSERT trigger
    const colRes = await pgConnection.raw(
      "SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'order' AND column_name = 'metadata' LIMIT 1"
    )
    const colRows = extractRawRows(colRes)

    if (colRows.length > 0) {
      await pgConnection.raw(ASSIGN_ILLUSION_ORDER_NUMBER_FN_SQL)
      await pgConnection.raw(
        'DROP TRIGGER IF EXISTS trg_assign_illusion_order_number ON "order"'
      )
      await pgConnection.raw(
        'CREATE TRIGGER trg_assign_illusion_order_number BEFORE INSERT ON "order" FOR EACH ROW EXECUTE FUNCTION assign_illusion_order_number()'
      )
    }

    const finalSeqRes = await pgConnection.raw(
      "SELECT last_value, is_called FROM illusion_order_number_seq"
    )
    const finalRow = extractRawRows(finalSeqRes)[0] || {}
    const lastValue = Number(finalRow.last_value ?? ILLUSION_ORDER_CURRENT_COUNT)
    const isCalled = Boolean(finalRow.is_called)
    const nextCounter = isCalled ? lastValue + 1 : lastValue
    const nextOrderNumber = formatCounterAsIllusionOrderNumber(nextCounter)

    logger.info?.(
      `[illusion-order-seq] Ready on "order" (is_called=${isCalled}, last_value=${lastValue} -> next order: ${nextOrderNumber})`
    )

    return {
      lastValue,
      isCalled,
      nextOrderNumber,
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    logger.error?.(
      `[illusion-order-seq] Non-fatal error ensuring order sequence/trigger (server continuing): ${msg}`
    )
    return null
  }
}

let sequenceReadyPromise: Promise<void> | null = null

export async function ensureIllusionOrderNumberSequenceOnce(
  container: MedusaContainer
): Promise<void> {
  if (!sequenceReadyPromise) {
    sequenceReadyPromise = ensureIllusionOrderNumberSequence(container)
      .then((res) => {
        if (!res) {
          sequenceReadyPromise = null
        }
      })
      .catch(() => {
        sequenceReadyPromise = null
      })
  }
  await sequenceReadyPromise
}

/**
 * Application-level safety net (`order.placed` subscriber / email sender):
 * If an order ever arrives without `metadata.illusion_order_number`, atomically allocates
 * the next value from `illusion_order_number_seq` via `PG_CONNECTION` and persists it.
 */
export async function ensureOrderHasIllusionNumber(
  container: MedusaContainer,
  orderId: string
): Promise<string | null> {
  if (!orderId || !orderId.trim()) {
    return null
  }

  try {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const orderModuleService = container.resolve(Modules.ORDER)

    const { data: orders } = await query.graph({
      entity: "order",
      fields: ["id", "metadata"],
      filters: { id: orderId },
    })

    const order = orders?.[0]
    if (!order) {
      return null
    }

    const existingMeta =
      order.metadata && typeof order.metadata === "object"
        ? (order.metadata as Record<string, unknown>)
        : {}

    const existingNum =
      (typeof existingMeta.illusion_order_number === "string" ||
        typeof existingMeta.illusion_order_number === "number") &&
      String(existingMeta.illusion_order_number).trim() !== ""
        ? String(existingMeta.illusion_order_number).trim()
        : ""

    if (existingNum) {
      return existingNum
    }

    await ensureIllusionOrderNumberSequenceOnce(container)

    const pgConnection = container.resolve(
      ContainerRegistrationKeys.PG_CONNECTION
    ) as unknown as KnexRawConnection | undefined

    if (!pgConnection || typeof pgConnection.raw !== "function") {
      return null
    }

    const seqRes = await pgConnection.raw(
      "SELECT nextval('illusion_order_number_seq') AS seq_val"
    )
    const seqVal = Number(extractRawRows(seqRes)[0]?.seq_val)
    if (!Number.isFinite(seqVal) || seqVal <= 0) {
      return null
    }

    const allocatedNumber = formatCounterAsIllusionOrderNumber(seqVal)

    await orderModuleService.updateOrders(order.id, {
      metadata: {
        ...existingMeta,
        illusion_order_number: allocatedNumber,
      },
    })

    return allocatedNumber
  } catch (err) {
    try {
      const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
      logger.error(
        `[illusion-order-seq] Non-fatal error in ensureOrderHasIllusionNumber(${orderId}): ${
          err instanceof Error ? err.message : String(err)
        }`
      )
    } catch {
      // swallow safely
    }
    return null
  }
}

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
 * Reads `order.metadata?.illusion_order_number` first, then `custom_display_id`.
 * NEVER pads raw low `display_id` (`1`, `2`, `3`) into a misleading `29000221` string.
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
    return String(order.display_id).trim().replace(/^#/, "")
  }

  const fallbackId = (order.id || "").trim()
  return fallbackId
    ? fallbackId.replace(/^order_/, "").slice(-8).toUpperCase()
    : ""
}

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
