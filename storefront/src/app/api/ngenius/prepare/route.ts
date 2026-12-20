import { sdk } from "@lib/config"
import {
  NGENIUS_CHECKOUT_COOKIE,
  NgeniusCheckoutCookiePayload,
} from "@lib/data/cookies"
import { resolveAllowlistedStorefrontOrigin } from "@lib/util/public-origin"
import { HttpTypes } from "@medusajs/types"
import { NextRequest, NextResponse } from "next/server"

export const dynamic = "force-dynamic"

type PrepareNgeniusRequestBody = {
  countryCode?: string
  providerId?: string
  bespokeConfirmed?: boolean
  displayCurrencyViewed?: string
  appliedFxRate?: number
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) {
    return err.message
  }
  if (
    err &&
    typeof err === "object" &&
    "message" in err &&
    typeof (err as { message?: unknown }).message === "string"
  ) {
    return (err as { message: string }).message
  }
  return fallback
}

export async function POST(request: NextRequest) {
  const noStoreHeaders = {
    "Cache-Control": "no-store, no-cache, must-revalidate",
  }

  try {
    const cartId = request.cookies.get("_medusa_cart_id")?.value?.trim()
    if (!cartId) {
      return NextResponse.json(
        {
          ok: false,
          error: "No active shopping bag found for N-Genius checkout.",
        },
        { status: 400, headers: noStoreHeaders }
      )
    }

    let body: PrepareNgeniusRequestBody = {}
    try {
      body = (await request.json()) as PrepareNgeniusRequestBody
    } catch {
      body = {}
    }

    const rawCountry = (
      body.countryCode ||
      process.env.NEXT_PUBLIC_DEFAULT_REGION ||
      "ae"
    )
      .trim()
      .toLowerCase()
    const countryCode = /^[a-z]{2}$/.test(rawCountry) ? rawCountry : "ae"
    const targetProviderId =
      (body.providerId || "pp_ngenius_ngenius").trim() || "pp_ngenius_ngenius"
    const bespokeConfirmed = Boolean(body.bespokeConfirmed)
    const displayCurrencyViewed =
      (body.displayCurrencyViewed || "AED").trim().toUpperCase() || "AED"
    const appliedFxRate =
      typeof body.appliedFxRate === "number" &&
      Number.isFinite(body.appliedFxRate) &&
      body.appliedFxRate > 0
        ? body.appliedFxRate
        : 1

    const jwtToken = request.cookies.get("_medusa_jwt")?.value
    const authHeaders: Record<string, string> = jwtToken
      ? { authorization: `Bearer ${jwtToken}` }
      : {}

    const activeStorefrontOrigin = resolveAllowlistedStorefrontOrigin(
      request.headers,
      request.nextUrl.origin
    )

    // 1. Read uncached cart state (no revalidateTag / no RSC flight invalidation!)
    const { cart: initialCart } = await sdk.client.fetch<HttpTypes.StoreCartResponse>(
      `/store/carts/${cartId}`,
      {
        method: "GET",
        query: {
          fields:
            "id,total,email,*billing_address,*shipping_address,+metadata,*payment_collection,*payment_collection.payment_sessions",
        },
        headers: authHeaders,
        cache: "no-store",
      }
    )

    if (!initialCart) {
      return NextResponse.json(
        {
          ok: false,
          error: "No active shopping bag found for N-Genius checkout.",
        },
        { status: 400, headers: noStoreHeaders }
      )
    }

    // 2. Persist policy & FX settlement metadata directly on the cart without triggering RSC page re-renders
    const existingMeta =
      initialCart.metadata && typeof initialCart.metadata === "object"
        ? (initialCart.metadata as Record<string, unknown>)
        : {}

    await sdk.store.cart.update(
      cartId,
      {
        metadata: {
          ...existingMeta,
          terms_accepted_at: new Date().toISOString(),
          bespoke_confirmed: bespokeConfirmed,
          display_currency_viewed: displayCurrencyViewed,
          applied_fx_rate: appliedFxRate,
          settled_in: "AED",
        },
      },
      {},
      authHeaders
    )

    // 3. Re-read fresh uncached cart totals & addresses right before minting N-Genius Hosted Paypage session
    const { cart } = await sdk.client.fetch<HttpTypes.StoreCartResponse>(
      `/store/carts/${cartId}`,
      {
        method: "GET",
        query: {
          fields:
            "id,total,email,*billing_address,*shipping_address,+metadata,*payment_collection,*payment_collection.payment_sessions",
        },
        headers: authHeaders,
        cache: "no-store",
      }
    )

    if (!cart) {
      return NextResponse.json(
        {
          ok: false,
          error: "No active shopping bag found for N-Genius checkout.",
        },
        { status: 400, headers: noStoreHeaders }
      )
    }

    // 4. Mint a brand-new unconsumed N-Genius Hosted Payment Page link
    const resp = await sdk.store.payment.initiatePaymentSession(
      cart,
      {
        provider_id: targetProviderId,
        data: {
          email: cart.email,
          billing_address: cart.billing_address,
          ...(activeStorefrontOrigin
            ? { storefront_origin: activeStorefrontOrigin }
            : {}),
          force_new_link: true,
          attempt_ts: Date.now(),
        },
      },
      {},
      authHeaders
    )

    const freshSession =
      resp?.payment_collection?.payment_sessions?.find(
        (s) => s.provider_id === targetProviderId && s.status === "pending"
      ) ||
      resp?.payment_collection?.payment_sessions?.find((s) =>
        Boolean(s.provider_id?.startsWith("pp_ngenius"))
      )

    const paymentUrl = (
      (freshSession?.data?.paymentUrl as string | undefined) ||
      (freshSession?.data?.payment_url as string | undefined) ||
      ""
    ).trim()

    const ngeniusOrderRef =
      (
        (freshSession?.data?.ngeniusOrderRef as string | undefined) ||
        (freshSession?.data?.order_reference as string | undefined) ||
        (freshSession?.data?.id as string | undefined) ||
        ""
      ).trim() || undefined

    if (!paymentUrl) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Unable to initialize Network International Hosted Payment Page URL.",
        },
        { status: 502, headers: noStoreHeaders }
      )
    }

    const checkoutContextPayload: NgeniusCheckoutCookiePayload = {
      cartId: cart.id,
      countryCode,
      ngeniusOrderRef,
    }

    const response = NextResponse.json(
      {
        ok: true,
        paymentUrl,
        ngeniusOrderRef,
      },
      { status: 200, headers: noStoreHeaders }
    )

    response.cookies.set(
      NGENIUS_CHECKOUT_COOKIE,
      JSON.stringify(checkoutContextPayload),
      {
        maxAge: 60 * 60 * 2,
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: process.env.NODE_ENV === "production",
      }
    )

    return response
  } catch (err) {
    const message = extractErrorMessage(
      err,
      "Unable to connect to Network International Hosted Payment Page. Please try again."
    )
    console.error("[N-Genius Prepare Route]", message)
    return NextResponse.json(
      {
        ok: false,
        error: message,
      },
      { status: 400, headers: noStoreHeaders }
    )
  }
}
