import { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"

export const ILLUSION_ORDER_SEQUENCE_NAME = "illusion_order_number_seq"
export const ILLUSION_DEFAULT_DISPLAY_ID_SEQ = "public.order_display_id_seq"
export const ILLUSION_NATIVE_DISPLAY_ID_FLOOR = 29000000
export const ILLUSION_BASE_DISPLAY_ID_OFFSET = 29123421
export const ILLUSION_ANCHOR_ORDER_ID = "order_01MAEY3VV1XP8YY4K2F442ENK0"
export const ILLUSION_ANCHOR_DISPLAY_ID = 29123821
export const ILLUSION_ORDER_CURRENT_COUNT = 1238
export const ILLUSION_ORDER_NEXT_COUNT = 1239
export const ILLUSION_DISPLAY_ID_MIGRATION_FLAG =
  "order_native_display_id_29xxxx21_v1"

export function formatCounterAsIllusionOrderNumber(
  counter: number | bigint
): string {
  const numeric = Number(counter)
  if (Number.isFinite(numeric) && numeric >= ILLUSION_NATIVE_DISPLAY_ID_FLOOR) {
    return String(Math.trunc(numeric))
  }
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

/**
 * BEFORE INSERT trigger on `public."order"`:
 * 1. When Medusa inserts an order omitting `display_id`, PostgreSQL evaluates the column
 *    `DEFAULT nextval('order_display_id_seq')` first (which steps by +100: `29123921`, `29124021`...),
 *    so `NEW.display_id` arrives already valid (`>= 29000000` and `MOD(display_id, 100) = 21`)
 *    and `nextval` is NOT called a second time.
 * 2. If an insert explicitly passes `display_id = NULL` or `< 29000000` (or if the sequence
 *    ever drifted off `% 100 = 21`), allocates/heals the next `29XXXX21` integer into `NEW.display_id`.
 * 3. Synchronizes `NEW.metadata.illusion_order_number` to `NEW.display_id::text` atomically
 *    inside the same `INSERT` statement.
 *
 * NOTE: Contains ZERO `?` characters so Knex `.raw()` never misinterprets bind placeholders.
 */
export const SET_ILLUSIONLINE_ORDER_DISPLAY_ID_FN_SQL = `
CREATE OR REPLACE FUNCTION set_illusionline_order_display_id()
RETURNS TRIGGER AS $fn$
DECLARE
  base_meta jsonb;
  seq_name text;
  candidate bigint;
  max_existing bigint;
BEGIN
  IF NEW.display_id IS NULL OR NEW.display_id < 29000000 OR MOD(NEW.display_id, 100) <> 21 THEN
    seq_name := COALESCE(
      pg_get_serial_sequence('public."order"', 'display_id'),
      'public.order_display_id_seq'
    );
    candidate := nextval(seq_name);

    IF candidate < 29123921 OR MOD(candidate, 100) <> 21 THEN
      SELECT COALESCE(MAX(display_id), 29123821)
        INTO max_existing
        FROM public."order"
       WHERE display_id >= 29000000;

      IF max_existing < 29123821 THEN
        max_existing := 29123821;
      END IF;

      candidate := ((max_existing - 21) / 100) * 100 + 121;
      PERFORM setval(seq_name, candidate, true);
    END IF;

    NEW.display_id := candidate::integer;
  END IF;

  IF NEW.metadata IS NULL OR jsonb_typeof(NEW.metadata) <> 'object' THEN
    base_meta := '{}'::jsonb;
  ELSE
    base_meta := NEW.metadata;
  END IF;

  NEW.metadata := base_meta || jsonb_build_object(
    'illusion_order_number',
    NEW.display_id::text
  );

  RETURN NEW;
END;
$fn$ LANGUAGE plpgsql
`

/**
 * Idempotently upgrades `public."order".display_id` so Medusa Admin natively displays
 * ILLUSION's 8-digit `29XXXX21` order numbers (`#29123821`, `#29123921`, `#29124021`...)
 * across the Orders table, Order detail header, breadcrumbs, and search:
 *
 * 1. Backfills `order_01MAEY3VV1XP8YY4K2F442ENK0` to `display_id = 29123821` and migrates
 *    any earlier orders (`display_id < 29000000`) to collision-free `29XXXX21` values while
 *    keeping `metadata.illusion_order_number` 100% synced.
 * 2. Configures `"order".display_id`'s backing Postgres sequence (`order_display_id_seq`)
 *    with `INCREMENT BY 100` positioned at `>= 29123821` (`is_called = true`) so the next
 *    order receives `29123921`, then `29124021`, `29124121`, etc.
 * 3. Attaches `trg_set_illusionline_order_display_id` (`BEFORE INSERT ON public."order"`).
 *
 * Safety invariants:
 * - Single SQL statement per `pgConnection.raw(...)` call.
 * - Zero `?` characters in any SQL string.
 * - Wrapped in top-level `try/catch` so it can NEVER crash Medusa server startup.
 */
export async function ensureIllusionOrderNumberSequence(
  container: MedusaContainer
): Promise<{
  lastValue: number
  isCalled: boolean
  nextOrderNumber: string
} | null> {
  let logger: {
    info?: (m: string) => void
    warn?: (m: string) => void
    error?: (m: string) => void
  } = console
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

    // 1. Verify public."order" has both display_id and metadata columns
    const colRes = await pgConnection.raw(
      "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'order' AND column_name IN ('display_id', 'metadata')"
    )
    const colNames = new Set(
      extractRawRows(colRes).map((r) => String(r.column_name || ""))
    )
    if (!colNames.has("display_id") || !colNames.has("metadata")) {
      return null
    }

    // 2. System flags table
    await pgConnection.raw(
      "CREATE TABLE IF NOT EXISTS illusion_system_flags (key TEXT PRIMARY KEY, created_at TIMESTAMPTZ DEFAULT NOW())"
    )

    // 3a. Explicitly backfill anchor order `order_01MAEY3VV1XP8YY4K2F442ENK0` -> 29123821
    await pgConnection.raw(`
      UPDATE public."order"
         SET display_id = ${ILLUSION_ANCHOR_DISPLAY_ID},
             metadata = CASE
               WHEN metadata IS NULL OR jsonb_typeof(metadata) <> 'object'
                 THEN jsonb_build_object('illusion_order_number', '${ILLUSION_ANCHOR_DISPLAY_ID}')
               ELSE metadata || jsonb_build_object('illusion_order_number', '${ILLUSION_ANCHOR_DISPLAY_ID}')
             END
       WHERE id = '${ILLUSION_ANCHOR_ORDER_ID}'
         AND (display_id IS NULL OR display_id < ${ILLUSION_NATIVE_DISPLAY_ID_FLOOR})
    `)

    // 3b. Backfill any remaining legacy orders (`display_id IS NULL OR display_id < 29000000`) without collisions
    const legacyRes = await pgConnection.raw(`
      SELECT id,
             display_id,
             jsonb_extract_path_text(
               CASE
                 WHEN metadata IS NOT NULL AND jsonb_typeof(metadata) = 'object' THEN metadata
                 ELSE '{}'::jsonb
               END,
               'illusion_order_number'
             ) AS meta_order_number
        FROM public."order"
       WHERE display_id IS NULL
          OR display_id < ${ILLUSION_NATIVE_DISPLAY_ID_FLOOR}
       ORDER BY COALESCE(display_id, 0) ASC, created_at ASC, id ASC
    `)
    const legacyRows = extractRawRows(legacyRes)

    if (legacyRows.length > 0) {
      const existingNativeRes = await pgConnection.raw(`
        SELECT display_id
          FROM public."order"
         WHERE display_id IS NOT NULL
           AND display_id >= ${ILLUSION_NATIVE_DISPLAY_ID_FLOOR}
      `)
      const usedDisplayIds = new Set<number>(
        extractRawRows(existingNativeRes)
          .map((r) => Number(r.display_id))
          .filter((n) => Number.isFinite(n) && n >= ILLUSION_NATIVE_DISPLAY_ID_FLOOR)
      )

      for (const row of legacyRows) {
        const rawId = String(row.id || "").trim()
        if (!/^[A-Za-z0-9_-]+$/.test(rawId)) {
          continue
        }

        let targetDisplayId: number | null = null
        const rawMeta = String(row.meta_order_number ?? "")
          .trim()
          .replace(/^#+/, "")

        if (/^29\d{4,}21$/.test(rawMeta)) {
          const parsedMeta = Number(rawMeta)
          if (
            Number.isSafeInteger(parsedMeta) &&
            parsedMeta >= 29000021 &&
            parsedMeta <= 2147483621 &&
            parsedMeta % 100 === 21 &&
            !usedDisplayIds.has(parsedMeta)
          ) {
            targetDisplayId = parsedMeta
          }
        }

        if (targetDisplayId === null) {
          const oldDisplay = Number(row.display_id ?? 0)
          let candidate =
            Number.isFinite(oldDisplay) && oldDisplay > 0
              ? ILLUSION_BASE_DISPLAY_ID_OFFSET + Math.trunc(oldDisplay) * 100
              : ILLUSION_BASE_DISPLAY_ID_OFFSET + 100

          while (usedDisplayIds.has(candidate)) {
            candidate += 100
          }
          targetDisplayId = candidate
        }

        usedDisplayIds.add(targetDisplayId)

        await pgConnection.raw(`
          UPDATE public."order"
             SET display_id = ${targetDisplayId},
                 metadata = CASE
                   WHEN metadata IS NULL OR jsonb_typeof(metadata) <> 'object'
                     THEN jsonb_build_object('illusion_order_number', '${targetDisplayId}')
                   ELSE metadata || jsonb_build_object('illusion_order_number', '${targetDisplayId}')
                 END
           WHERE id = '${rawId}'
        `)
      }
    }

    // 3c. Ensure all native `display_id >= 29000000` rows keep `metadata.illusion_order_number` synced
    await pgConnection.raw(`
      UPDATE public."order"
         SET metadata = CASE
           WHEN metadata IS NULL OR jsonb_typeof(metadata) <> 'object'
             THEN jsonb_build_object('illusion_order_number', display_id::text)
           ELSE metadata || jsonb_build_object('illusion_order_number', display_id::text)
         END
       WHERE display_id >= ${ILLUSION_NATIVE_DISPLAY_ID_FLOOR}
         AND COALESCE(
               jsonb_extract_path_text(
                 CASE
                   WHEN metadata IS NOT NULL AND jsonb_typeof(metadata) = 'object' THEN metadata
                   ELSE '{}'::jsonb
                 END,
                 'illusion_order_number'
               ),
               ''
             ) <> display_id::text
    `)

    // 4. Configure `"order".display_id` backing Postgres sequence (`INCREMENT BY 100`, floor >= 29123821)
    const serialSeqRes = await pgConnection.raw(
      `SELECT pg_get_serial_sequence('public."order"', 'display_id') AS seq_name`
    )
    const rawSeqName = String(
      extractRawRows(serialSeqRes)[0]?.seq_name ?? ""
    ).trim()

    let seqIdent = ILLUSION_DEFAULT_DISPLAY_ID_SEQ
    if (rawSeqName && /^[A-Za-z0-9_."]+$/.test(rawSeqName)) {
      seqIdent = rawSeqName
    } else {
      await pgConnection.raw(
        "CREATE SEQUENCE IF NOT EXISTS public.order_display_id_seq START WITH 29123921 INCREMENT BY 100 MINVALUE 1"
      )
      await pgConnection.raw(
        "ALTER TABLE public.\"order\" ALTER COLUMN display_id SET DEFAULT nextval('public.order_display_id_seq'::regclass)"
      )
    }

    const maxRes = await pgConnection.raw(`
      SELECT COALESCE(MAX(display_id), 0) AS max_display_id
        FROM public."order"
       WHERE display_id >= ${ILLUSION_NATIVE_DISPLAY_ID_FLOOR}
    `)
    const maxExisting = Number(extractRawRows(maxRes)[0]?.max_display_id ?? 0)
    let floorDisplayId = Math.max(
      Number.isFinite(maxExisting) ? Math.trunc(maxExisting) : 0,
      ILLUSION_ANCHOR_DISPLAY_ID
    )
    if (floorDisplayId % 100 !== 21) {
      floorDisplayId = Math.floor((floorDisplayId - 21) / 100) * 100 + 121
    }

    await pgConnection.raw(
      `ALTER SEQUENCE ${seqIdent} MINVALUE 1 INCREMENT BY 100`
    )

    const seqStateRes = await pgConnection.raw(
      `SELECT last_value, is_called FROM ${seqIdent}`
    )
    const seqStateRow = extractRawRows(seqStateRes)[0] || {}
    const currentLast = Number(seqStateRow.last_value ?? 0)
    const currentCalled = Boolean(seqStateRow.is_called)
    const projectedNext = currentCalled ? currentLast + 100 : currentLast

    if (
      !Number.isFinite(projectedNext) ||
      projectedNext < floorDisplayId + 100 ||
      projectedNext % 100 !== 21
    ) {
      const escapedSeqLiteral = seqIdent.replace(/'/g, "''")
      await pgConnection.raw(
        `SELECT setval('${escapedSeqLiteral}', ${floorDisplayId}, true)`
      )
    }

    // Keep auxiliary `illusion_order_number_seq` synchronized in parallel
    await pgConnection.raw(
      "CREATE SEQUENCE IF NOT EXISTS illusion_order_number_seq START WITH 1239 INCREMENT BY 1 MINVALUE 1"
    )
    await pgConnection.raw(
      "ALTER SEQUENCE illusion_order_number_seq MINVALUE 1 INCREMENT BY 1"
    )
    const auxFloorCounter = Math.max(
      Math.trunc((floorDisplayId - 29000021) / 100),
      ILLUSION_ORDER_CURRENT_COUNT
    )
    const auxStateRes = await pgConnection.raw(
      "SELECT last_value, is_called FROM illusion_order_number_seq"
    )
    const auxRow = extractRawRows(auxStateRes)[0] || {}
    const auxLast = Number(auxRow.last_value ?? 0)
    const auxCalled = Boolean(auxRow.is_called)
    const auxNext = auxCalled ? auxLast + 1 : auxLast
    if (!Number.isFinite(auxNext) || auxNext < auxFloorCounter + 1) {
      await pgConnection.raw(
        `SELECT setval('illusion_order_number_seq', ${auxFloorCounter}, true)`
      )
    }

    // 5. Replace BEFORE INSERT trigger on public."order"
    await pgConnection.raw(SET_ILLUSIONLINE_ORDER_DISPLAY_ID_FN_SQL)
    await pgConnection.raw(
      'DROP TRIGGER IF EXISTS trg_assign_illusion_order_number ON public."order"'
    )
    await pgConnection.raw(
      'DROP TRIGGER IF EXISTS trg_set_illusionline_order_display_id ON public."order"'
    )
    await pgConnection.raw(
      'CREATE TRIGGER trg_set_illusionline_order_display_id BEFORE INSERT ON public."order" FOR EACH ROW EXECUTE FUNCTION set_illusionline_order_display_id()'
    )

    await pgConnection.raw(
      `INSERT INTO illusion_system_flags (key) VALUES ('${ILLUSION_DISPLAY_ID_MIGRATION_FLAG}') ON CONFLICT (key) DO NOTHING`
    )

    // 6. Report final sequence position
    const finalSeqRes = await pgConnection.raw(
      `SELECT last_value, is_called FROM ${seqIdent}`
    )
    const finalRow = extractRawRows(finalSeqRes)[0] || {}
    const lastValue = Number(finalRow.last_value ?? floorDisplayId)
    const isCalled = Boolean(finalRow.is_called)
    const nextDisplayId = isCalled ? lastValue + 100 : lastValue
    const nextOrderNumber = String(nextDisplayId)

    logger.info?.(
      `[illusion-order-seq] Ready on public."order" (sequence=${seqIdent}, is_called=${isCalled}, last_value=${lastValue} -> next native display_id: #${nextOrderNumber})`
    )

    return {
      lastValue,
      isCalled,
      nextOrderNumber,
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    logger.error?.(
      `[illusion-order-seq] Non-fatal error ensuring order display_id sequence/trigger (server continuing): ${msg}`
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
 * Verifies the order carries a native `29XXXX21` `display_id` (`>= 29000000`) and
 * matching `metadata.illusion_order_number`.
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
      fields: ["id", "display_id", "metadata"],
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

    const numericDisplay = Number(
      String(order.display_id ?? "")
        .trim()
        .replace(/^#+/, "")
    )

    if (
      Number.isFinite(numericDisplay) &&
      numericDisplay >= ILLUSION_NATIVE_DISPLAY_ID_FLOOR
    ) {
      const canonical = String(Math.trunc(numericDisplay))
      const currentMetaVal = String(
        existingMeta.illusion_order_number ?? ""
      )
        .trim()
        .replace(/^#+/, "")

      if (currentMetaVal !== canonical) {
        await orderModuleService.updateOrders(order.id, {
          metadata: {
            ...existingMeta,
            illusion_order_number: canonical,
          },
        })
      }
      return canonical
    }

    // If an order ever arrived with display_id < 29000000, run the idempotent backfill/sequence sync
    await ensureIllusionOrderNumberSequence(container)

    const { data: refreshedOrders } = await query.graph({
      entity: "order",
      fields: ["id", "display_id", "metadata"],
      filters: { id: orderId },
    })

    const refreshed = refreshedOrders?.[0]
    if (!refreshed) {
      return null
    }

    return getIllusionOrderNumber(refreshed as OrderWithIllusionNumber) || null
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
 *
 * Idempotency Guard:
 * 1. If `order.display_id` is already in the native 8-digit `29XXXX21` range (`>= 29000000`),
 *    returns `String(Math.trunc(Number(display_id)))` directly (never double-applying any offset).
 * 2. Otherwise reads `order.metadata?.illusion_order_number`, then `order.custom_display_id`.
 * 3. NEVER pads raw low `display_id` (`1`, `2`, `3`) into a misleading `29000221` string.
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
