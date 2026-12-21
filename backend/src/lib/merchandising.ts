import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

export const MERCHANDISING_REVERSED_FLAG = "merchandising_rank_reversed_v1"
export const NEW_PRODUCT_PLACEMENT_SETTING_KEY = "new_product_placement"

export type NewProductPlacement = "top" | "bottom"

export type MerchandisingAdminProduct = {
  id: string
  title: string
  handle: string
  status: string
  thumbnail: string | null
  created_at: string | null
  sort_rank: number
  product_code: string | null
  collection_title: string | null
  min_aed_price: number | null
  variant_count: number
}

type KnexRawConnection = {
  raw(sql: string): Promise<{ rows?: Array<Record<string, unknown>> } | unknown>
}

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]+$/

function assertSafeProductId(id: string): string {
  const trimmed = String(id || "").trim()
  if (!trimmed || !SAFE_ID_REGEX.test(trimmed)) {
    throw new Error(`Invalid product ID format: "${id}"`)
  }
  return trimmed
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

export function parseNumericSortRank(
  metadata?: Record<string, unknown> | null
): number | null {
  if (!metadata || typeof metadata !== "object") {
    return null
  }
  const raw = metadata.sort_rank
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return raw
  }
  if (typeof raw === "string" && raw.trim() !== "") {
    const parsed = Number(raw.trim())
    if (Number.isFinite(parsed)) {
      return parsed
    }
  }
  return null
}

export function compareByMerchandisingRank<
  T extends {
    id: string
    created_at?: string | Date | null
    metadata?: Record<string, unknown> | null
  }
>(a: T, b: T): number {
  const rankA = parseNumericSortRank(a.metadata)
  const rankB = parseNumericSortRank(b.metadata)

  if (rankA !== null && rankB !== null && rankA !== rankB) {
    return rankA - rankB
  }
  if (rankA !== null && rankB === null) {
    return -1
  }
  if (rankA === null && rankB !== null) {
    return 1
  }

  const timeA = a.created_at ? new Date(String(a.created_at)).getTime() : 0
  const timeB = b.created_at ? new Date(String(b.created_at)).getTime() : 0
  const safeTimeA = Number.isFinite(timeA) ? timeA : 0
  const safeTimeB = Number.isFinite(timeB) ? timeB : 0
  if (safeTimeA !== safeTimeB) {
    return safeTimeA - safeTimeB
  }
  return String(a.id || "").localeCompare(String(b.id || ""))
}

async function ensureSystemMetadataTables(
  pgConnection: KnexRawConnection
): Promise<void> {
  await pgConnection.raw(
    "CREATE TABLE IF NOT EXISTS illusion_system_flags (key TEXT PRIMARY KEY, created_at TIMESTAMPTZ DEFAULT NOW())"
  )
  await pgConnection.raw(
    "CREATE TABLE IF NOT EXISTS illusion_system_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW())"
  )
}

/**
 * One-time idempotent startup reversal (`merchandising_rank_reversed_v1`):
 * - Checks `illusion_system_flags` for `'merchandising_rank_reversed_v1'`.
 * - If not yet applied, assigns `metadata.sort_rank` `1..N` across all non-deleted products
 *   ordered by `created_at ASC, id ASC` (exact reverse of the previous `-created_at` order).
 * - Preserves all existing keys inside `product.metadata`.
 * - Uses single-statement SQL with zero `?` characters and a top-level `try/catch`
 *   so it can NEVER fail or crash Railway startup.
 */
export async function ensureMerchandisingBootstrap(
  container: MedusaContainer
): Promise<{ reversedNow: boolean; rankedCount: number } | null> {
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

    await ensureSystemMetadataTables(pgConnection)

    const flagRes = await pgConnection.raw(
      "SELECT 1 FROM illusion_system_flags WHERE key = 'merchandising_rank_reversed_v1' LIMIT 1"
    )
    const flagRows = extractRawRows(flagRes)
    if (flagRows.length > 0) {
      return { reversedNow: false, rankedCount: 0 }
    }

    const colRes = await pgConnection.raw(
      "SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'product' AND column_name = 'metadata' LIMIT 1"
    )
    if (extractRawRows(colRes).length === 0) {
      return null
    }

    const updateRes = await pgConnection.raw(`
      WITH ranked AS (
        SELECT
          id,
          ROW_NUMBER() OVER (ORDER BY created_at ASC, id ASC)::int AS seq_rank
        FROM product
        WHERE deleted_at IS NULL
      )
      UPDATE product AS p
      SET
        metadata = (
          CASE
            WHEN p.metadata IS NULL OR jsonb_typeof(p.metadata) <> 'object' THEN '{}'::jsonb
            ELSE p.metadata
          END
        ) || jsonb_build_object('sort_rank', ranked.seq_rank),
        updated_at = NOW()
      FROM ranked
      WHERE p.id = ranked.id
      RETURNING p.id
    `)
    const updatedCount = extractRawRows(updateRes).length

    await pgConnection.raw(
      "INSERT INTO illusion_system_flags (key) VALUES ('merchandising_rank_reversed_v1') ON CONFLICT (key) DO NOTHING"
    )

    logger.info?.(
      `[merchandising] Applied one-time catalog order reversal (merchandising_rank_reversed_v1) across ${updatedCount} products.`
    )

    return { reversedNow: true, rankedCount: updatedCount }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    logger.error?.(
      `[merchandising] Non-fatal error during merchandising bootstrap (server continuing): ${msg}`
    )
    return null
  }
}

let merchandisingBootstrapPromise: Promise<void> | null = null

export async function ensureMerchandisingBootstrapOnce(
  container: MedusaContainer
): Promise<void> {
  if (!merchandisingBootstrapPromise) {
    merchandisingBootstrapPromise = ensureMerchandisingBootstrap(container)
      .then((res) => {
        if (!res) {
          merchandisingBootstrapPromise = null
        }
      })
      .catch(() => {
        merchandisingBootstrapPromise = null
      })
  }
  await merchandisingBootstrapPromise
}

export async function getNewProductPlacementSetting(
  container: MedusaContainer
): Promise<NewProductPlacement> {
  try {
    const pgConnection = container.resolve(
      ContainerRegistrationKeys.PG_CONNECTION
    ) as unknown as KnexRawConnection | undefined

    if (!pgConnection || typeof pgConnection.raw !== "function") {
      return "top"
    }

    await ensureSystemMetadataTables(pgConnection)

    const res = await pgConnection.raw(
      "SELECT value FROM illusion_system_settings WHERE key = 'new_product_placement' LIMIT 1"
    )
    const val = String(extractRawRows(res)[0]?.value || "")
      .trim()
      .toLowerCase()
    return val === "bottom" ? "bottom" : "top"
  } catch {
    return "top"
  }
}

export async function setNewProductPlacementSetting(
  container: MedusaContainer,
  placement: NewProductPlacement
): Promise<NewProductPlacement> {
  const normalized: NewProductPlacement =
    placement === "bottom" ? "bottom" : "top"

  const pgConnection = container.resolve(
    ContainerRegistrationKeys.PG_CONNECTION
  ) as unknown as KnexRawConnection | undefined

  if (!pgConnection || typeof pgConnection.raw !== "function") {
    return normalized
  }

  await ensureSystemMetadataTables(pgConnection)

  await pgConnection.raw(
    `INSERT INTO illusion_system_settings (key, value, updated_at)
     VALUES ('new_product_placement', '${normalized}', NOW())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`
  )

  return normalized
}

/**
 * Assigns a deterministic `metadata.sort_rank` when a new product is created in Medusa Admin
 * without relying on `created_at` timestamps:
 * - `"top"` (default): shifts existing ranked products by +1 and sets the new product to rank `1`.
 * - `"bottom"`: sets the new product to `MAX(sort_rank) + 1`.
 */
export async function assignDefaultRankToNewProduct(
  container: MedusaContainer,
  productId: string
): Promise<number | null> {
  try {
    const safeId = assertSafeProductId(productId)
    await ensureMerchandisingBootstrapOnce(container)

    const pgConnection = container.resolve(
      ContainerRegistrationKeys.PG_CONNECTION
    ) as unknown as KnexRawConnection | undefined

    if (!pgConnection || typeof pgConnection.raw !== "function") {
      return null
    }

    const existingRes = await pgConnection.raw(
      `SELECT id, metadata FROM product WHERE id = '${safeId}' AND deleted_at IS NULL LIMIT 1`
    )
    const row = extractRawRows(existingRes)[0]
    if (!row) {
      return null
    }

    const existingMeta =
      row.metadata && typeof row.metadata === "object"
        ? (row.metadata as Record<string, unknown>)
        : null
    const existingRank = parseNumericSortRank(existingMeta)
    if (existingRank !== null && existingRank > 0) {
      return existingRank
    }

    const placement = await getNewProductPlacementSetting(container)

    if (placement === "top") {
      await pgConnection.raw(`
        UPDATE product
        SET
          metadata = metadata || jsonb_build_object(
            'sort_rank',
            ((jsonb_extract_path_text(metadata, 'sort_rank'))::numeric::int + 1)
          ),
          updated_at = NOW()
        WHERE deleted_at IS NULL
          AND id <> '${safeId}'
          AND metadata IS NOT NULL
          AND jsonb_typeof(metadata) = 'object'
          AND COALESCE(jsonb_extract_path_text(metadata, 'sort_rank'), '') ~ '^[0-9]+$'
      `)

      await pgConnection.raw(`
        UPDATE product
        SET
          metadata = (
            CASE
              WHEN metadata IS NULL OR jsonb_typeof(metadata) <> 'object' THEN '{}'::jsonb
              ELSE metadata
            END
          ) || jsonb_build_object('sort_rank', 1),
          updated_at = NOW()
        WHERE id = '${safeId}'
      `)
      return 1
    }

    const maxRes = await pgConnection.raw(`
      SELECT COALESCE(
        MAX((jsonb_extract_path_text(metadata, 'sort_rank'))::numeric::int),
        0
      ) AS max_rank
      FROM product
      WHERE deleted_at IS NULL
        AND id <> '${safeId}'
        AND metadata IS NOT NULL
        AND jsonb_typeof(metadata) = 'object'
        AND COALESCE(jsonb_extract_path_text(metadata, 'sort_rank'), '') ~ '^[0-9]+$'
    `)
    const maxRank = Number(extractRawRows(maxRes)[0]?.max_rank ?? 0)
    const nextRank = (Number.isFinite(maxRank) ? maxRank : 0) + 1

    await pgConnection.raw(`
      UPDATE product
      SET
        metadata = (
          CASE
            WHEN metadata IS NULL OR jsonb_typeof(metadata) <> 'object' THEN '{}'::jsonb
            ELSE metadata
          END
        ) || jsonb_build_object('sort_rank', ${nextRank}),
        updated_at = NOW()
      WHERE id = '${safeId}'
    `)

    return nextRank
  } catch (err) {
    try {
      const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
      logger.warn(
        `[merchandising] Non-fatal warning assigning default sort_rank for ${productId}: ${
          err instanceof Error ? err.message : String(err)
        }`
      )
    } catch {
      // swallow safely
    }
    return null
  }
}

/**
 * Queries all non-deleted products for Medusa Admin Merchandising UI,
 * including min AED variant price, `#ILS...` code, status, thumbnail, and sorted 1..N rank.
 */
export async function listMerchandisingProducts(
  container: MedusaContainer
): Promise<MerchandisingAdminProduct[]> {
  await ensureMerchandisingBootstrapOnce(container)

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: rawProducts } = await query.graph({
    entity: "product",
    fields: [
      "id",
      "title",
      "handle",
      "status",
      "thumbnail",
      "created_at",
      "metadata",
      "images.url",
      "collection.title",
      "variants.id",
      "variants.prices.amount",
      "variants.prices.currency_code",
    ],
  })

  const list = Array.isArray(rawProducts) ? [...rawProducts] : []
  list.sort((a: any, b: any) => compareByMerchandisingRank(a, b))

  return list.map((prod: any, index: number) => {
    const meta =
      prod?.metadata && typeof prod.metadata === "object"
        ? (prod.metadata as Record<string, unknown>)
        : null
    const parsedRank = parseNumericSortRank(meta)
    const productCode =
      typeof meta?.product_id === "string" && meta.product_id.trim() !== ""
        ? meta.product_id.trim()
        : null

    let minAedPrice: number | null = null
    const variants = Array.isArray(prod?.variants) ? prod.variants : []
    for (const variant of variants) {
      const prices = Array.isArray(variant?.prices) ? variant.prices : []
      for (const price of prices) {
        const currency = String(price?.currency_code || "")
          .trim()
          .toLowerCase()
        const amount = Number(price?.amount)
        if (currency === "aed" && Number.isFinite(amount)) {
          if (minAedPrice === null || amount < minAedPrice) {
            minAedPrice = amount
          }
        }
      }
    }

    const firstImage =
      Array.isArray(prod?.images) && prod.images[0]?.url
        ? String(prod.images[0].url)
        : null
    const thumbnail =
      typeof prod?.thumbnail === "string" && prod.thumbnail.trim() !== ""
        ? prod.thumbnail.trim()
        : firstImage

    return {
      id: String(prod.id),
      title: String(prod.title || "Untitled Gown"),
      handle: String(prod.handle || ""),
      status: String(prod.status || "draft"),
      thumbnail,
      created_at: prod.created_at ? String(prod.created_at) : null,
      sort_rank: parsedRank !== null ? parsedRank : index + 1,
      product_code: productCode,
      collection_title:
        typeof prod?.collection?.title === "string"
          ? prod.collection.title
          : null,
      min_aed_price: minAedPrice,
      variant_count: variants.length,
    }
  })
}

/**
 * Atomically persists `metadata.sort_rank` (`1..N`) in Postgres while preserving
 * all existing JSONB keys on `product.metadata`. Any non-deleted products omitted
 * from `orderedProductIds` are appended cleanly in their existing relative order.
 */
export async function saveMerchandisingOrder(
  container: MedusaContainer,
  orderedProductIds: string[]
): Promise<MerchandisingAdminProduct[]> {
  await ensureMerchandisingBootstrapOnce(container)

  const sanitizedInputIds: string[] = []
  const seen = new Set<string>()
  for (const rawId of orderedProductIds) {
    const safeId = assertSafeProductId(rawId)
    if (!seen.has(safeId)) {
      seen.add(safeId)
      sanitizedInputIds.push(safeId)
    }
  }

  const currentProducts = await listMerchandisingProducts(container)
  const existingIdsSet = new Set(currentProducts.map((p) => p.id))

  const finalOrderedIds: string[] = []
  for (const id of sanitizedInputIds) {
    if (existingIdsSet.has(id)) {
      finalOrderedIds.push(id)
    }
  }
  for (const prod of currentProducts) {
    if (!seen.has(prod.id)) {
      finalOrderedIds.push(assertSafeProductId(prod.id))
    }
  }

  if (finalOrderedIds.length === 0) {
    return []
  }

  const pgConnection = container.resolve(
    ContainerRegistrationKeys.PG_CONNECTION
  ) as unknown as KnexRawConnection | undefined

  if (!pgConnection || typeof pgConnection.raw !== "function") {
    throw new Error("Postgres connection unavailable in Medusa container.")
  }

  const valuesTuples = finalOrderedIds
    .map((id, idx) => `('${id}', ${idx + 1})`)
    .join(", ")

  await pgConnection.raw(`
    UPDATE product AS p
    SET
      metadata = (
        CASE
          WHEN p.metadata IS NULL OR jsonb_typeof(p.metadata) <> 'object' THEN '{}'::jsonb
          ELSE p.metadata
        END
      ) || jsonb_build_object('sort_rank', v.seq_rank),
      updated_at = NOW()
    FROM (VALUES ${valuesTuples}) AS v(id, seq_rank)
    WHERE p.id = v.id
  `)

  return listMerchandisingProducts(container)
}

/**
 * Reverses the entire current merchandising order (`1..N` -> `N..1`) and persists atomically.
 */
export async function reverseAllMerchandisingOrder(
  container: MedusaContainer
): Promise<MerchandisingAdminProduct[]> {
  const currentProducts = await listMerchandisingProducts(container)
  const reversedIds = [...currentProducts].reverse().map((p) => p.id)
  return saveMerchandisingOrder(container, reversedIds)
}
