export const ALLOWLISTED_STOREFRONT_ORIGINS = [
  "https://beta.illusionline.com",
  "https://illusionline.com",
  "https://www.illusionline.com",
] as const

export function normalizeOriginUrl(raw?: string | null): string | undefined {
  if (!raw || typeof raw !== "string") return undefined
  const trimmed = raw.trim()
  if (!trimmed) return undefined
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return undefined
    }
    return parsed.origin.toLowerCase()
  } catch {
    return undefined
  }
}

function mergeCorsOrigins(
  ...sources: Array<string | undefined | null>
): string {
  const seen = new Set<string>()
  const ordered: string[] = []

  for (const src of sources) {
    if (!src || typeof src !== "string") continue
    for (const part of src.split(",")) {
      const cleaned = part.trim().replace(/\/+$/, "")
      if (!cleaned) continue
      const key = cleaned.toLowerCase()
      if (!seen.has(key)) {
        seen.add(key)
        ordered.push(cleaned)
      }
    }
  }

  return ordered.join(",")
}

/**
 * Validates a candidate storefront origin strictly against our production/staging allowlist
 * (`beta.illusionline.com`, `illusionline.com`, `www.illusionline.com`, `STOREFRONT_URL`,
 * and `http://localhost:8000` in non-production) so N-Genius redirects always return to
 * the exact domain holding the customer's session cookies without open-redirect exposure.
 */
export function resolveAllowedStorefrontOrigin(
  candidate?: string | null,
  fallbackOrigin?: string | null
): string {
  const fallback =
    normalizeOriginUrl(fallbackOrigin) ||
    normalizeOriginUrl(process.env.STOREFRONT_URL) ||
    "https://beta.illusionline.com"

  const allowed = new Set<string>(ALLOWLISTED_STOREFRONT_ORIGINS)
  const envStorefrontOrigin = normalizeOriginUrl(process.env.STOREFRONT_URL)
  if (envStorefrontOrigin) {
    allowed.add(envStorefrontOrigin)
  }
  allowed.add(fallback)

  if (process.env.NODE_ENV !== "production") {
    allowed.add("http://localhost:8000")
    allowed.add("http://127.0.0.1:8000")
  }

  const normalizedCandidate = normalizeOriginUrl(candidate)
  if (normalizedCandidate && allowed.has(normalizedCandidate)) {
    return normalizedCandidate
  }

  return fallback
}

export const BACKEND_URL = (
  process.env.BACKEND_URL || "http://localhost:9000"
)
  .trim()
  .replace(/\/+$/, "")

export const STOREFRONT_URL = (
  process.env.STOREFRONT_URL || "https://beta.illusionline.com"
)
  .trim()
  .replace(/\/+$/, "")

const isDev = process.env.NODE_ENV !== "production"

export const STORE_CORS = mergeCorsOrigins(
  process.env.STORE_CORS,
  ...ALLOWLISTED_STOREFRONT_ORIGINS,
  normalizeOriginUrl(STOREFRONT_URL),
  isDev ? "http://localhost:8000,https://docs.medusajs.com" : undefined
)

export const ADMIN_CORS = mergeCorsOrigins(
  process.env.ADMIN_CORS,
  normalizeOriginUrl(BACKEND_URL),
  isDev
    ? "http://localhost:5173,http://localhost:9000,https://docs.medusajs.com"
    : undefined
)

export const AUTH_CORS = mergeCorsOrigins(
  process.env.AUTH_CORS,
  STORE_CORS,
  ADMIN_CORS
)

export const DATABASE_URL = process.env.DATABASE_URL
export const REDIS_URL = process.env.REDIS_URL

export const JWT_SECRET = process.env.JWT_SECRET || "supersecret"
export const COOKIE_SECRET = process.env.COOKIE_SECRET || "supersecret"

export const RESEND_API_KEY = process.env.RESEND_API_KEY
export const RESEND_FROM_EMAIL = process.env.RESEND_FROM_EMAIL

export const STRIPE_API_KEY = process.env.STRIPE_API_KEY
export const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET

// Network International (N-Genius Online) Configuration
export const NGENIUS_API_KEY = process.env.NGENIUS_API_KEY
export const NGENIUS_OUTLET_REF = process.env.NGENIUS_OUTLET_REF
export const NGENIUS_ENV = process.env.NGENIUS_ENV || "sandbox"
export const NGENIUS_WEBHOOK_SECRET = process.env.NGENIUS_WEBHOOK_SECRET

export const SHOULD_DISABLE_ADMIN = process.env.SHOULD_DISABLE_ADMIN === "true"
export const WORKER_MODE =
  (process.env.MEDUSA_WORKER_MODE as "shared" | "worker" | "server") || "shared"

// S3 Configuration
export const AWS_DEFAULT_REGION = process.env.AWS_DEFAULT_REGION?.trim()
export const AWS_ACCESS_KEY_ID = process.env.AWS_ACCESS_KEY_ID?.trim()
export const AWS_SECRET_ACCESS_KEY = process.env.AWS_SECRET_ACCESS_KEY?.trim()
export const AWS_S3_BUCKET_NAME = process.env.AWS_S3_BUCKET_NAME?.trim()
export const AWS_ENDPOINT_URL = process.env.AWS_ENDPOINT_URL?.trim().replace(
  /\/+$/,
  ""
)
export const AWS_S3_FILE_URL = process.env.AWS_S3_FILE_URL?.trim().replace(
  /\/+$/,
  ""
)
