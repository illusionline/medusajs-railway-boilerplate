import {
  isSupportedDisplayCurrency,
  mapCountryToDisplayCurrency,
} from "@lib/util/format-display-price"
import { HttpTypes } from "@medusajs/types"
import { NextRequest, NextResponse } from "next/server"

const BACKEND_URL = process.env.MEDUSA_BACKEND_URL
const PUBLISHABLE_API_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
const CONFIGURED_DEFAULT_REGION = process.env.NEXT_PUBLIC_DEFAULT_REGION
  ?.trim()
  .toLowerCase()
const DISPLAY_CURRENCY_COOKIE = "display_currency"

const regionMapCache = {
  regionMap: new Map<string, HttpTypes.StoreRegion>(),
  regionMapUpdated: Date.now(),
}

async function getRegionMap(cacheId: string) {
  const { regionMap, regionMapUpdated } = regionMapCache

  if (!BACKEND_URL) {
    throw new Error(
      "Middleware.ts: Error fetching regions. Did you set up regions in your Medusa Admin and define a MEDUSA_BACKEND_URL environment variable? Note that the variable is no longer named NEXT_PUBLIC_MEDUSA_BACKEND_URL."
    )
  }

  if (
    !regionMap.keys().next().value ||
    regionMapUpdated < Date.now() - 3600 * 1000
  ) {
    const { regions } = await fetch(`${BACKEND_URL}/store/regions`, {
      headers: {
        "x-publishable-api-key": PUBLISHABLE_API_KEY!,
      },
      next: {
        revalidate: 3600,
        tags: [`regions-${cacheId}`],
      },
      cache: "force-cache",
    }).then(async (response) => {
      const json = await response.json()

      if (!response.ok) {
        throw new Error(json.message)
      }

      return json
    })

    if (!regions?.length) {
      throw new Error(
        "No regions found. Please set up regions in your Medusa Admin."
      )
    }

    regions.forEach((region: HttpTypes.StoreRegion) => {
      region.countries?.forEach((c) => {
        if (c.iso_2) {
          regionMapCache.regionMap.set(c.iso_2.toLowerCase(), region)
        }
      })
    })

    regionMapCache.regionMapUpdated = Date.now()
  }

  return regionMapCache.regionMap
}

async function getCountryCode(
  request: NextRequest,
  regionMap: Map<string, HttpTypes.StoreRegion | number>
) {
  try {
    let countryCode: string | undefined

    const geoCountryCode = (
      request.headers.get("x-vercel-ip-country") ||
      request.headers.get("cf-ipcountry") ||
      request.headers.get("x-country-code")
    )
      ?.trim()
      .toLowerCase()

    const urlCountryCode = request.nextUrl.pathname
      .split("/")[1]
      ?.trim()
      .toLowerCase()

    if (urlCountryCode && regionMap.has(urlCountryCode)) {
      countryCode = urlCountryCode
    } else if (geoCountryCode && regionMap.has(geoCountryCode)) {
      countryCode = geoCountryCode
    } else if (
      CONFIGURED_DEFAULT_REGION &&
      regionMap.has(CONFIGURED_DEFAULT_REGION)
    ) {
      countryCode = CONFIGURED_DEFAULT_REGION
    } else if (regionMap.has("ae")) {
      countryCode = "ae"
    } else if (regionMap.keys().next().value) {
      countryCode = regionMap.keys().next().value
    }

    return countryCode
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error(
        "Middleware.ts: Error getting the country code. Did you set up regions in your Medusa Admin and define a MEDUSA_BACKEND_URL environment variable?"
      )
    }
  }
}

function attachGeoDisplayCurrencyCookie(
  request: NextRequest,
  response: NextResponse
) {
  const existing = request.cookies.get(DISPLAY_CURRENCY_COOKIE)?.value
  if (isSupportedDisplayCurrency(existing)) {
    return
  }

  const geoCountry =
    request.headers.get("x-vercel-ip-country") ||
    request.headers.get("cf-ipcountry") ||
    request.headers.get("x-country-code")

  if (geoCountry) {
    const detected = mapCountryToDisplayCurrency(geoCountry)
    response.cookies.set(DISPLAY_CURRENCY_COOKIE, detected, {
      maxAge: 60 * 60 * 24 * 365,
      path: "/",
      sameSite: "lax",
    })
  }
}

function attachCacheCookieIfMissing(
  request: NextRequest,
  response: NextResponse,
  cacheId: string
) {
  if (!request.cookies.get("_medusa_cache_id")) {
    response.cookies.set("_medusa_cache_id", cacheId, {
      maxAge: 60 * 60 * 24,
      path: "/",
      sameSite: "lax",
    })
  }
}

type LegacyRedirectTarget = {
  pathname: string
  hash?: string
}

/**
 * Maps legacy Shopify paths (either root-relative or after stripping `/:countryCode`)
 * to live ILLUSION Medusa v2 routes so indexed Google links, social bios, and client bookmarks
 * resolve permanently with HTTP 308 and zero 404s.
 */
function resolveLegacyShopifyRedirectPath(
  subpath: string
): LegacyRedirectTarget | null {
  // 1. /collections/:collection/products/:handle -> /products/:handle
  const collectionProductMatch = subpath.match(
    /^\/collections\/[^/]+\/products\/([^/]+)\/?$/i
  )
  if (collectionProductMatch?.[1]) {
    return { pathname: `/products/${collectionProductMatch[1]}` }
  }

  // 2. /collections or /collections/all -> /store (keeps curated /collections/evening-gowns etc. untouched)
  if (/^\/collections(?:\/all)?\/?$/i.test(subpath)) {
    return { pathname: "/store" }
  }

  // 3. Bare /products index -> /store
  if (/^\/products\/?$/i.test(subpath)) {
    return { pathname: "/store" }
  }

  // 4. Legacy /policies/* aliases
  if (/^\/policies\/?$/i.test(subpath)) {
    return { pathname: "/policies/terms-of-service" }
  }
  if (
    /^\/policies\/(?:returns|return-policy|returns-policy|refunds)\/?$/i.test(
      subpath
    )
  ) {
    return { pathname: "/policies/refund-policy" }
  }
  if (/^\/policies\/(?:shipping|delivery-policy)\/?$/i.test(subpath)) {
    return { pathname: "/policies/shipping-policy" }
  }
  if (/^\/policies\/(?:terms|terms-and-conditions)\/?$/i.test(subpath)) {
    return { pathname: "/policies/terms-of-service" }
  }
  if (/^\/policies\/privacy\/?$/i.test(subpath)) {
    return { pathname: "/policies/privacy-policy" }
  }
  if (/^\/policies\/contact-information\/?$/i.test(subpath)) {
    return { pathname: "/client-care", hash: "#concierge" }
  }

  // 5. Legacy Shopify /pages/* routes
  if (
    /^\/pages\/(?:size-guide|sizing|measurement-guide)\/?$/i.test(subpath)
  ) {
    return { pathname: "/client-care", hash: "#sizing" }
  }
  if (/^\/pages\/(?:shipping|delivery)\/?$/i.test(subpath)) {
    return { pathname: "/policies/shipping-policy" }
  }
  if (
    /^\/pages\/(?:returns|shipping-and-returns|refund-policy|refunds)\/?$/i.test(
      subpath
    )
  ) {
    return { pathname: "/policies/refund-policy" }
  }
  if (
    /^\/pages\/(?:terms|terms-of-service|terms-and-conditions)\/?$/i.test(
      subpath
    )
  ) {
    return { pathname: "/policies/terms-of-service" }
  }
  if (/^\/pages\/(?:privacy|privacy-policy)\/?$/i.test(subpath)) {
    return { pathname: "/policies/privacy-policy" }
  }
  if (/^\/pages\/(?:about|about-us|our-story)\/?$/i.test(subpath)) {
    return { pathname: "" }
  }
  if (/^\/pages(?:\/.*)?$/i.test(subpath)) {
    return { pathname: "/client-care" }
  }

  // 6. Legacy Shopify customer account paths
  if (/^\/account\/(?:login|register)\/?$/i.test(subpath)) {
    return { pathname: "/account" }
  }
  if (/^\/account\/recover\/?$/i.test(subpath)) {
    return { pathname: "/reset-password" }
  }

  return null
}

export async function middleware(request: NextRequest) {
  // Static file requests bypass region & redirect lookup immediately
  if (request.nextUrl.pathname.includes(".")) {
    return NextResponse.next()
  }

  const cacheIdCookie = request.cookies.get("_medusa_cache_id")
  const cacheId = cacheIdCookie?.value || crypto.randomUUID()

  let regionMap: Map<string, HttpTypes.StoreRegion> | null = null
  try {
    regionMap = await getRegionMap(cacheId)
  } catch (err) {
    if (process.env.NODE_ENV === "development") {
      console.error("Middleware.ts: Failed fetching regionMap:", err)
    }
  }

  const countryCode = regionMap
    ? await getCountryCode(request, regionMap)
    : CONFIGURED_DEFAULT_REGION || "ae"

  const segments = request.nextUrl.pathname.split("/")
  const firstSegment = segments[1]?.toLowerCase() || ""
  const urlHasCountryCode = Boolean(countryCode && firstSegment === countryCode)

  const subpath = urlHasCountryCode
    ? `/${segments.slice(2).join("/")}`
    : request.nextUrl.pathname

  const queryString = request.nextUrl.search || ""

  // Permanent 308 SEO redirects for legacy Shopify URLs (resolves in 1 single hop!)
  const legacyTarget = resolveLegacyShopifyRedirectPath(subpath)
  if (legacyTarget && countryCode) {
    const destination = `${request.nextUrl.origin}/${countryCode}${
      legacyTarget.pathname
    }${queryString}${legacyTarget.hash || ""}`
    const permanentRes = NextResponse.redirect(destination, 308)
    attachCacheCookieIfMissing(request, permanentRes, cacheId)
    attachGeoDisplayCurrencyCookie(request, permanentRes)
    return permanentRes
  }

  // Request already includes a valid /:countryCode prefix — serve directly (no 307 self-redirect loop for bots!)
  if (urlHasCountryCode) {
    const nextRes = NextResponse.next()
    attachCacheCookieIfMissing(request, nextRes, cacheId)
    attachGeoDisplayCurrencyCookie(request, nextRes)
    return nextRes
  }

  if (!countryCode) {
    return new NextResponse(
      "No valid regions configured. Please set up regions with countries in your Medusa Admin.",
      { status: 500 }
    )
  }

  const redirectPath =
    request.nextUrl.pathname === "/" ? "" : request.nextUrl.pathname
  const redirectUrl = `${request.nextUrl.origin}/${countryCode}${redirectPath}${queryString}`
  const response = NextResponse.redirect(redirectUrl, 307)
  attachCacheCookieIfMissing(request, response, cacheId)
  attachGeoDisplayCurrencyCookie(request, response)

  return response
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|robots\\.txt|sitemap\\.xml|favicon\\.ico|favicon\\.svg|favicon-80\\.png|favicon-32\\.png|apple-touch-icon\\.png|icon\\.svg|images|assets|png|svg|jpg|jpeg|gif|webp).*)",
  ],
}
