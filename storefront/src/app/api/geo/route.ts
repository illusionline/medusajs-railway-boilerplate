import { NextRequest, NextResponse } from "next/server"

export const dynamic = "force-dynamic"

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
}

function normalizeValidIso2(raw?: string | null): string | null {
  if (!raw) return null
  const upper = raw.trim().toUpperCase()
  if (!/^[A-Z]{2}$/.test(upper)) return null
  if (upper === "XX" || upper === "T1") return null
  return upper
}

function cleanIpCandidate(raw: string): string {
  let ip = raw.trim()
  if (!ip) return ""

  // Strip IPv4-mapped IPv6 prefix ::ffff:
  if (ip.toLowerCase().startsWith("::ffff:")) {
    ip = ip.slice(7)
  }

  // Strip bracketed IPv6 with port: [2001:db8::1]:1234
  if (ip.startsWith("[") && ip.includes("]")) {
    ip = ip.slice(1, ip.indexOf("]"))
  } else if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(ip)) {
    // Strip IPv4 :port suffix
    ip = ip.split(":")[0]
  }

  return ip.trim()
}

function isPrivateOrLocalIp(ip: string): boolean {
  if (!ip) return true
  const lower = ip.toLowerCase()

  if (
    lower === "localhost" ||
    lower === "::1" ||
    lower === "0:0:0:0:0:0:0:1" ||
    lower === "0.0.0.0" ||
    lower.startsWith("127.") ||
    lower.startsWith("10.") ||
    lower.startsWith("192.168.") ||
    lower.startsWith("169.254.") ||
    lower.startsWith("fc") ||
    lower.startsWith("fd") ||
    lower.startsWith("fe80:")
  ) {
    return true
  }

  // 172.16.0.0 – 172.31.255.255
  const match172 = lower.match(/^172\.(\d{1,3})\./)
  if (match172) {
    const secondOctet = Number(match172[1])
    if (secondOctet >= 16 && secondOctet <= 31) {
      return true
    }
  }

  return false
}

function extractPublicClientIp(request: NextRequest): string | null {
  const forwardedFor = request.headers.get("x-forwarded-for")
  if (forwardedFor) {
    const parts = forwardedFor.split(",")
    for (const part of parts) {
      const candidate = cleanIpCandidate(part)
      if (candidate && !isPrivateOrLocalIp(candidate)) {
        return candidate
      }
    }
  }

  const realIp = cleanIpCandidate(request.headers.get("x-real-ip") || "")
  if (realIp && !isPrivateOrLocalIp(realIp)) {
    return realIp
  }

  return null
}

async function fetchWithTimeout(
  url: string,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, {
      signal: controller.signal,
      cache: "no-store",
      headers: {
        Accept: "application/json",
      },
    })
  } finally {
    clearTimeout(timer)
  }
}

export async function GET(request: NextRequest) {
  // 0. Explicit debug / test query parameter (?country=IT or ?mock_country=IT)
  const queryOverride = normalizeValidIso2(
    request.nextUrl.searchParams.get("country") ||
      request.nextUrl.searchParams.get("mock_country")
  )
  if (queryOverride) {
    return NextResponse.json(
      { countryCode: queryOverride, source: "query" },
      { status: 200, headers: NO_STORE_HEADERS }
    )
  }

  // 1. Check 0ms Edge Proxy Country Headers first
  const headerCountry =
    normalizeValidIso2(request.headers.get("cf-ipcountry")) ||
    normalizeValidIso2(request.headers.get("x-vercel-ip-country")) ||
    normalizeValidIso2(request.headers.get("x-country-code"))

  if (headerCountry) {
    return NextResponse.json(
      { countryCode: headerCountry, source: "header" },
      { status: 200, headers: NO_STORE_HEADERS }
    )
  }

  // 2. Extract public client IP from x-forwarded-for / x-real-ip on Railway
  const clientIp = extractPublicClientIp(request)

  // 3a. Primary zero-key lookup: api.country.is
  if (clientIp) {
    try {
      const res = await fetchWithTimeout(
        `https://api.country.is/${encodeURIComponent(clientIp)}`,
        1500
      )
      if (res.ok) {
        const data = (await res.json()) as { country?: string }
        const code = normalizeValidIso2(data?.country)
        if (code) {
          return NextResponse.json(
            { countryCode: code, source: "country.is" },
            { status: 200, headers: NO_STORE_HEADERS }
          )
        }
      }
    } catch {
      // proceed to backup geo provider
    }

    // 3b. Backup zero-key lookup: ipwho.is
    try {
      const res = await fetchWithTimeout(
        `https://ipwho.is/${encodeURIComponent(
          clientIp
        )}?fields=country_code,success`,
        1500
      )
      if (res.ok) {
        const data = (await res.json()) as {
          country_code?: string
          success?: boolean
        }
        if (data?.success !== false) {
          const code = normalizeValidIso2(data?.country_code)
          if (code) {
            return NextResponse.json(
              { countryCode: code, source: "ipwho.is" },
              { status: 200, headers: NO_STORE_HEADERS }
            )
          }
        }
      }
    } catch {
      // proceed to fallback
    }
  } else {
    // Local dev without public x-forwarded-for: try server public IP lookup briefly, else AE fallback
    try {
      const res = await fetchWithTimeout("https://api.country.is/", 1200)
      if (res.ok) {
        const data = (await res.json()) as { country?: string }
        const code = normalizeValidIso2(data?.country)
        if (code) {
          return NextResponse.json(
            { countryCode: code, source: "country.is-self" },
            { status: 200, headers: NO_STORE_HEADERS }
          )
        }
      }
    } catch {
      // offline or local sandbox -> fall back cleanly to AE
    }
  }

  return NextResponse.json(
    { countryCode: "AE", source: "fallback" },
    { status: 200, headers: NO_STORE_HEADERS }
  )
}
