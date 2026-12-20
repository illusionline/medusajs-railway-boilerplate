export const ILLUSION_ORDER_SEQUENCE_NAME = "illusion_order_number_seq"
export const ILLUSION_ORDER_SEQUENCE_START = 1238

/**
 * Idempotent PostgreSQL DDL that creates `illusion_order_number_seq` starting at `1238`
 * (`29123821` for the very next inserted order) and attaches a `BEFORE INSERT` (plus
 * `BEFORE UPDATE OF metadata` preservation) trigger on Medusa v2's `"order"` table.
 *
 * CRITICAL:
 * - `CREATE SEQUENCE IF NOT EXISTS` NEVER calls `nextval` and NEVER resets/advances an existing sequence.
 * - On a fresh installation, `last_value = 1238` and `is_called = false`, so the very first
 *   `nextval('illusion_order_number_seq')` returns `1238` -> `"29123821"`, followed by `"29123921"`, `"29124021"`, etc.
 */
export const ILLUSION_ORDER_NUMBER_TRIGGER_SQL = `
CREATE SEQUENCE IF NOT EXISTS illusion_order_number_seq
  START WITH 1238
  INCREMENT BY 1
  MINVALUE 1238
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
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relname = 'order'
      AND c.relkind = 'r'
      AND n.nspname = current_schema()
  ) THEN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_trigger t
      JOIN pg_class c ON c.oid = t.tgrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE t.tgname = 'trg_assign_illusion_order_number'
        AND c.relname = 'order'
        AND n.nspname = current_schema()
    ) THEN
      CREATE TRIGGER trg_assign_illusion_order_number
      BEFORE INSERT OR UPDATE OF metadata ON "order"
      FOR EACH ROW
      EXECUTE FUNCTION assign_illusion_order_number();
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

  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { Client } = require("pg") as {
    Client: new (cfg: { connectionString: string }) => PgClientLike
  }

  const client = new Client({ connectionString: connStr })
  try {
    await client.connect()
    await client.query(ILLUSION_ORDER_NUMBER_TRIGGER_SQL)

    // Read-only inspection of the Postgres sequence relation (NEVER calls nextval!)
    const { rows } = await client.query(
      "SELECT last_value, is_called FROM illusion_order_number_seq;"
    )
    const row = rows?.[0] || {}
    const lastValue = Number(row.last_value ?? ILLUSION_ORDER_SEQUENCE_START)
    const isCalled = Boolean(row.is_called)
    const nextCounter = isCalled ? lastValue + 1 : lastValue
    const padded =
      nextCounter < 10000
        ? String(nextCounter).padStart(4, "0")
        : String(nextCounter)
    const nextOrderNumber = `29${padded}21`

    return {
      lastValue,
      isCalled,
      nextOrderNumber,
    }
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
