import { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"

export const ILLUSION_ORDER_SEQUENCE_NAME = "illusion_order_number_seq"
export const ILLUSION_ORDER_CURRENT_COUNT = 1236
export const ILLUSION_ORDER_NEXT_COUNT = 1237
export const ILLUSION_SEQ_CALIBRATION_KEY = "illusion_seq_calibrated_1236"

export function formatCounterAsIllusionOrderNumber(counter: number | bigint): string {
  const numericStr = String(counter).trim()
  const padded =
    numericStr.length < 4 ? numericStr.padStart(4, "0") : numericStr
  return `29${padded}21`
}

/**
 * Idempotent PostgreSQL DDL:
 * 1. Creates `illusion_system_migrations` guard table and `illusion_order_number_seq`.
 * 2. Runs a strictly ONE-TIME calibration (`illusion_seq_calibrated_1236`):
 *    - Backfills any existing unnumbered pre-sequence test rows in `"order"` backwards from `1236`
 *      (`29123621`, `29123521`, ...) without advancing past `1236`.
 *    - Calls `PERFORM setval('illusion_order_number_seq', 1236, true)` so the current global count
 *      stands at `1236` (`29123621`) and the VERY NEXT `nextval('illusion_order_number_seq')`
 *      by ANY customer returns `1237` -> `"29123721"`.
 *    - Records `illusion_seq_calibrated_1236` so subsequent server restarts NEVER rewind live orders
 *      once `29123721+` have been issued.
 * 3. Verifies the actual Medusa v2 order table in Postgres (`information_schema.tables` where
 *    `table_name IN ('order', 'orders')` with a `metadata` column) and attaches the
 *    `BEFORE INSERT OR UPDATE OF metadata` trigger `trg_assign_illusion_order_number`.
 */
export const ILLUSION_ORDER_NUMBER_TRIGGER_SQL = `
CREATE TABLE IF NOT EXISTS illusion_system_migrations (
  key TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE SEQUENCE IF NOT EXISTS illusion_order_number_seq
  START WITH 1237
  INCREMENT BY 1
  MINVALUE 1
  NO MAXVALUE
  CACHE 1;

CREATE OR REPLACE FUNCTION assign_illusion_order_number()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  base_meta jsonb;
  existing_num text;
  old_num text;
  seq_val bigint;
  seq_middle text;
BEGIN
  IF NEW.metadata IS NULL OR jsonb_typeof(NEW.metadata) <> 'object' THEN
    base_meta := '{}'::jsonb;
  ELSE
    base_meta := NEW.metadata;
  END IF;

  existing_num := NULLIF(BTRIM(COALESCE(base_meta->>'illusion_order_number', '')), '');

  IF TG_OP = 'INSERT' THEN
    IF existing_num IS NULL THEN
      seq_val := nextval('illusion_order_number_seq');
      seq_middle := CASE
        WHEN seq_val < 10000 THEN LPAD(seq_val::text, 4, '0')
        ELSE seq_val::text
      END;
      NEW.metadata := base_meta || jsonb_build_object(
        'illusion_order_number',
        '29' || seq_middle || '21'
      );
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF existing_num IS NULL
       AND OLD.metadata IS NOT NULL
       AND jsonb_typeof(OLD.metadata) = 'object' THEN
      old_num := NULLIF(BTRIM(COALESCE(OLD.metadata->>'illusion_order_number', '')), '');
      IF old_num IS NOT NULL THEN
        NEW.metadata := base_meta || jsonb_build_object(
          'illusion_order_number',
          old_num
        );
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

DO $$
DECLARE
  tbl_rec RECORD;
  already_calibrated boolean;
  effective_val bigint;
BEGIN
  FOR tbl_rec IN
    SELECT c.table_name
    FROM information_schema.columns c
    JOIN information_schema.tables t
      ON t.table_schema = c.table_schema
     AND t.table_name = c.table_name
    WHERE c.table_schema = current_schema()
      AND c.table_name IN ('order', 'orders')
      AND c.column_name = 'metadata'
      AND t.table_type = 'BASE TABLE'
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_trigger trg
      JOIN pg_class cls ON cls.oid = trg.tgrelid
      JOIN pg_namespace nsp ON nsp.oid = cls.relnamespace
      WHERE trg.tgname = 'trg_assign_illusion_order_number'
        AND cls.relname = tbl_rec.table_name
        AND nsp.nspname = current_schema()
    ) THEN
      EXECUTE format(
        'CREATE TRIGGER trg_assign_illusion_order_number BEFORE INSERT OR UPDATE OF metadata ON %I FOR EACH ROW EXECUTE FUNCTION assign_illusion_order_number()',
        tbl_rec.table_name
      );
    END IF;
  END LOOP;

  SELECT EXISTS (
    SELECT 1
    FROM illusion_system_migrations
    WHERE key = 'illusion_seq_calibrated_1236'
  ) INTO already_calibrated;

  IF NOT already_calibrated THEN
    -- Backfill any existing unnumbered pre-sequence test orders backwards ending at 1236 (29123621)
    -- so existing orders never lack a real 29XXXX21 number while keeping 29123721 strictly for the next order.
    FOR tbl_rec IN
      SELECT c.table_name
      FROM information_schema.columns c
      JOIN information_schema.tables t
        ON t.table_schema = c.table_schema
       AND t.table_name = c.table_name
      WHERE c.table_schema = current_schema()
        AND c.table_name IN ('order', 'orders')
        AND c.column_name = 'metadata'
        AND t.table_type = 'BASE TABLE'
    LOOP
      EXECUTE format($bf$
        WITH numbered AS (
          SELECT
            id,
            (1236 - ROW_NUMBER() OVER (ORDER BY created_at DESC, id DESC) + 1) AS assigned_counter
          FROM %I
          WHERE metadata IS NULL
             OR jsonb_typeof(metadata) <> 'object'
             OR NULLIF(BTRIM(COALESCE(metadata->>'illusion_order_number', '')), '') IS NULL
        )
        UPDATE %I AS o
        SET metadata = (
          CASE
            WHEN o.metadata IS NULL OR jsonb_typeof(o.metadata) <> 'object' THEN '{}'::jsonb
            ELSE o.metadata
          END
        ) || jsonb_build_object(
          'illusion_order_number',
          '29' || LPAD(GREATEST(numbered.assigned_counter, 1)::text, 4, '0') || '21'
        )
        FROM numbered
        WHERE o.id = numbered.id
          AND numbered.assigned_counter >= 1
      $bf$, tbl_rec.table_name, tbl_rec.table_name);
    END LOOP;

    -- Lock global sequence to current count 1236 (is_called = true) so next nextval() = 1237 -> 29123721
    PERFORM setval('illusion_order_number_seq', 1236, true);

    INSERT INTO illusion_system_migrations (key)
    VALUES ('illusion_seq_calibrated_1236')
    ON CONFLICT (key) DO NOTHING;
  ELSE
    -- Subsequent restarts NEVER rewind live orders; only guard floor 1236 if sequence were ever recreated
    SELECT CASE WHEN is_called THEN last_value ELSE last_value - 1 END
    INTO effective_val
    FROM illusion_order_number_seq;

    IF effective_val < 1236 THEN
      PERFORM setval('illusion_order_number_seq', 1236, true);
    END IF;
  END IF;
END
$$;
`

type PgClientLike = {
  connect(): Promise<void>
  query(sql: string): Promise<{ rows: Array<Record<string, unknown>> }>
  end(): Promise<void>
}

function createPgClient(connStr: string): PgClientLike {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { Client } = require("pg") as {
    Client: new (cfg: { connectionString: string }) => PgClientLike
  }
  return new Client({ connectionString: connStr })
}

export async function ensureIllusionOrderNumberSequence(
  databaseUrl?: string
): Promise<{
  lastValue: number
  isCalled: boolean
  nextOrderNumber: string
} | null> {
  const connStr = (databaseUrl || process.env.DATABASE_URL || "").trim()
  if (!connStr) {
    return null
  }

  const client = createPgClient(connStr)
  try {
    await client.connect()
    await client.query(ILLUSION_ORDER_NUMBER_TRIGGER_SQL)

    // Pure read-only SELECT on sequence relation (NEVER calls nextval!)
    const { rows } = await client.query(
      "SELECT last_value, is_called FROM illusion_order_number_seq;"
    )
    const row = rows?.[0] || {}
    const lastValue = Number(row.last_value ?? ILLUSION_ORDER_CURRENT_COUNT)
    const isCalled = Boolean(row.is_called)
    const nextCounter = isCalled ? lastValue + 1 : lastValue
    const nextOrderNumber = formatCounterAsIllusionOrderNumber(nextCounter)

    return {
      lastValue,
      isCalled,
      nextOrderNumber,
    }
  } finally {
    await client.end().catch(() => undefined)
  }
}

let sequenceReadyPromise: Promise<void> | null = null

/**
 * Memoized in-process guard invoked before cart completion so even if Medusa started
 * directly without `railway/start.js`, the Postgres sequence & BEFORE INSERT trigger are guaranteed active.
 */
export async function ensureIllusionOrderNumberSequenceOnce(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    return
  }
  if (!sequenceReadyPromise) {
    sequenceReadyPromise = ensureIllusionOrderNumberSequence()
      .then(() => undefined)
      .catch((err) => {
        sequenceReadyPromise = null
        // eslint-disable-next-line no-console
        console.error(
          "[illusion-order-seq] Warning ensuring order sequence in process:",
          err instanceof Error ? err.message : err
        )
      })
  }
  await sequenceReadyPromise
}

/**
 * Application-level safety net (`order.placed` subscriber / email sender):
 * If an order ever arrives without `metadata.illusion_order_number`, atomically allocates
 * the next value from `illusion_order_number_seq` in Postgres and persists it via `orderModuleService.updateOrders`.
 */
export async function ensureOrderHasIllusionNumber(
  container: MedusaContainer,
  orderId: string
): Promise<string | null> {
  if (!orderId || !orderId.trim()) {
    return null
  }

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

  const connStr = (process.env.DATABASE_URL || "").trim()
  if (!connStr) {
    return null
  }

  await ensureIllusionOrderNumberSequenceOnce()

  const client = createPgClient(connStr)
  try {
    await client.connect()
    const { rows } = await client.query(
      "SELECT nextval('illusion_order_number_seq') AS seq_val;"
    )
    const seqVal = Number(rows?.[0]?.seq_val)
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
  } finally {
    await client.end().catch(() => undefined)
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
 * NEVER pads raw low `display_id` (`1`, `2`, `3`) into a fake `29000221` string!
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
