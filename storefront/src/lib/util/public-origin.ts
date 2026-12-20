export const ALLOWLISTED_STOREFRONT_ORIGINS = [
  "https://beta.illusionline.com",
  "https://illusionline.com",
  "https://www.illusionline.com",
] as const

export function normalizeOriginUrl(raw?: string | null): string | undefined {
  if (!raw || typeof raw !== "string") return undefined
  const trimmed = raw.trim()
  if (!trimmed || trimmed.includes("0.0.0.0")) return undefined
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

type HeadersReader = {
  get(name: string): string | null
}

/**
 * Resolves the active public storefront origin strictly from an allowlist:
 * 1) Incoming `origin` header (if allowlisted)
 * 2) Incoming `x-forwarded-proto` + `x-forwarded-host` (if allowlisted)
 * 3) Incoming `host` header (if allowlisted)
 * 4) Normalized `NEXT_PUBLIC_BASE_URL` or `"https://beta.illusionline.com"`
 *
 * Prioritizing the validated incoming host ahead of `NEXT_PUBLIC_BASE_URL` ensures
 * N-Genius checkout return redirects stay on the exact domain holding the customer's
 * cookies (`beta.illusionline.com` pre-cutover, `illusionline.com` on DNS cutover day).
 */
export function resolveAllowlistedStorefrontOrigin(
  hdrs?: HeadersReader | null,
  requestOriginFallback?: string | null
): string {
  const envBaseOrigin = normalizeOriginUrl(process.env.NEXT_PUBLIC_BASE_URL)
  const defaultOrigin =
    envBaseOrigin && !envBaseOrigin.includes("localhost")
      ? envBaseOrigin
      : "https://beta.illusionline.com"

  const allowed = new Set<string>(ALLOWLISTED_STOREFRONT_ORIGINS)
  if (envBaseOrigin) {
    allowed.add(envBaseOrigin)
  }

  if (process.env.NODE_ENV !== "production") {
    allowed.add("http://localhost:8000")
    allowed.add("http://127.0.0.1:8000")
  }

  if (hdrs) {
    const directOrigin = normalizeOriginUrl(hdrs.get("origin"))
    if (directOrigin && allowed.has(directOrigin)) {
      return directOrigin
    }

    const forwardedHost = hdrs
      .get("x-forwarded-host")
      ?.split(",")[0]
      ?.trim()
    const rawProto = hdrs.get("x-forwarded-proto")?.split(",")[0]?.trim()
    if (forwardedHost) {
      const proto =
        rawProto === "http" || rawProto === "https"
          ? rawProto
          : forwardedHost.startsWith("localhost") ||
            forwardedHost.startsWith("127.0.0.1")
          ? "http"
          : "https"
      const candidate = normalizeOriginUrl(`${proto}://${forwardedHost}`)
      if (candidate && allowed.has(candidate)) {
        return candidate
      }
    }

    const host = hdrs.get("host")?.split(",")[0]?.trim()
    if (host && !host.startsWith("0.0.0.0")) {
      const proto =
        rawProto === "http" || rawProto === "https"
          ? rawProto
          : host.startsWith("localhost") || host.startsWith("127.0.0.1")
          ? "http"
          : "https"
      const candidate = normalizeOriginUrl(`${proto}://${host}`)
      if (candidate && allowed.has(candidate)) {
        return candidate
      }
    }
  }

  const normalizedReqFallback = normalizeOriginUrl(requestOriginFallback)
  if (normalizedReqFallback && allowed.has(normalizedReqFallback)) {
    return normalizedReqFallback
  }

  return defaultOrigin
}
