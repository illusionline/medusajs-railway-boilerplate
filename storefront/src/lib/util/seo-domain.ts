import { getBaseURL } from "@lib/util/env"
import { headers } from "next/headers"

export const PRIMARY_PRODUCTION_ORIGIN = "https://illusionline.com"

const PRIMARY_PRODUCTION_HOSTS = new Set([
  "illusionline.com",
  "www.illusionline.com",
])

export type SeoDomainContext = {
  hostname: string
  isProductionPrimaryDomain: boolean
  metadataBaseUrl: string
}

function normalizeHostHeader(rawHost: string | null | undefined): string {
  if (!rawHost) return ""
  const firstHost = rawHost.split(",")[0]?.trim() || ""
  return firstHost.replace(/:\d+$/, "").toLowerCase()
}

/**
 * Evaluates the incoming request hostname (`x-forwarded-host` / `host`, fallback `NEXT_PUBLIC_BASE_URL`).
 * Indexing is allowed strictly on `illusionline.com` and `www.illusionline.com`.
 * While hosted on `beta.illusionline.com`, `*.up.railway.app`, or `localhost`, the SEO Shield stays locked (`noindex, nofollow`).
 */
export async function resolveSeoDomainContext(): Promise<SeoDomainContext> {
  let hostname = ""
  let forwardedProto = "https"

  try {
    const hdrs = await headers()
    hostname = normalizeHostHeader(
      hdrs.get("x-forwarded-host") || hdrs.get("host")
    )
    const proto = hdrs.get("x-forwarded-proto")?.split(",")[0]?.trim()
    if (proto === "http" || proto === "https") {
      forwardedProto = proto
    }
  } catch {
    // Fallback to configured base URL outside a request scope
  }

  if (!hostname) {
    try {
      hostname = new URL(getBaseURL()).hostname.toLowerCase()
    } catch {
      hostname = "beta.illusionline.com"
    }
  }

  const isProductionPrimaryDomain = PRIMARY_PRODUCTION_HOSTS.has(hostname)

  let metadataBaseUrl = PRIMARY_PRODUCTION_ORIGIN
  if (!isProductionPrimaryDomain) {
    if (hostname === "localhost" || hostname === "127.0.0.1") {
      metadataBaseUrl = getBaseURL()
    } else if (hostname) {
      metadataBaseUrl = `${forwardedProto}://${hostname}`
    } else {
      metadataBaseUrl = getBaseURL()
    }
  }

  return {
    hostname,
    isProductionPrimaryDomain,
    metadataBaseUrl,
  }
}
