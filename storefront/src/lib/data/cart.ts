"use server"

import { sdk } from "@lib/config"
import { getLocale } from "@lib/data/locale-actions"
import medusaError from "@lib/util/medusa-error"
import {
  STRICT_E164_PHONE_REGEX,
  normalizeToStrictE164,
} from "@lib/util/phone-countries"
import { resolveAllowlistedStorefrontOrigin } from "@lib/util/public-origin"
import { HttpTypes } from "@medusajs/types"
import { revalidatePath, revalidateTag } from "next/cache"
import { headers as nextHeaders } from "next/headers"
import { redirect } from "next/navigation"
import {
  getAuthHeaders,
  getCacheOptions,
  getCacheTag,
  getCartId,
  removeCartId,
  setCartId,
  setNgeniusCheckoutContext,
} from "./cookies"
import { getRegion } from "./regions"

/**
 * Retrieves a cart by its ID. If no ID is provided, it will use the cart ID from the cookies.
 * @param cartId - optional - The ID of the cart to retrieve.
 * @returns The cart object if found, or null if not found.
 */
export async function retrieveCart(cartId?: string, fields?: string) {
  const id = cartId || (await getCartId())
  fields ??=
    "*items, *region, *items.product, *items.variant, *items.thumbnail, *items.metadata, +items.total, *promotions, +shipping_methods.name, +metadata"

  if (!id) {
    return null
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  const next = {
    ...(await getCacheOptions("carts")),
  }

  return await sdk.client
    .fetch<HttpTypes.StoreCartResponse>(`/store/carts/${id}`, {
      method: "GET",
      query: {
        fields,
      },
      headers,
      next,
      cache: "no-store",
    })
    .then(({ cart }: { cart: HttpTypes.StoreCart }) => cart)
    .catch(() => null)
}

export async function getOrSetCart(countryCode: string) {
  const region = await getRegion(countryCode)

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`)
  }

  let cart = await retrieveCart(undefined, "id,region_id")

  const headers = {
    ...(await getAuthHeaders()),
  }

  if (!cart) {
    const locale = await getLocale()
    const cartResp = await sdk.store.cart.create(
      { region_id: region.id, locale: locale || undefined },
      {},
      headers
    )
    cart = cartResp.cart

    await setCartId(cart.id)

    const cartCacheTag = await getCacheTag("carts")
    revalidateTag(cartCacheTag)
  }

  if (cart && cart?.region_id !== region.id) {
    await sdk.store.cart.update(cart.id, { region_id: region.id }, {}, headers)
    const cartCacheTag = await getCacheTag("carts")
    revalidateTag(cartCacheTag)
  }

  return cart
}

export async function updateCart(data: HttpTypes.StoreUpdateCart) {
  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("No existing cart found, please create one before updating")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .update(cartId, data, {}, headers)
    .then(async ({ cart }: { cart: HttpTypes.StoreCart }) => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag)

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag)

      return cart
    })
    .catch(medusaError)
}

export async function recordCheckoutPolicyConfirmation({
  bespokeConfirmed,
  displayCurrencyViewed,
  appliedFxRate,
}: {
  bespokeConfirmed: boolean
  displayCurrencyViewed: string
  appliedFxRate: number
}) {
  const existingCart = await retrieveCart(undefined, "id,+metadata")

  const existingMeta =
    existingCart?.metadata && typeof existingCart.metadata === "object"
      ? (existingCart.metadata as Record<string, unknown>)
      : {}

  return updateCart({
    metadata: {
      ...existingMeta,
      terms_accepted_at: new Date().toISOString(),
      bespoke_confirmed: bespokeConfirmed,
      display_currency_viewed: displayCurrencyViewed,
      applied_fx_rate: appliedFxRate,
      settled_in: "AED",
    },
  })
}

/**
 * Always mints a brand-new N-Genius Hosted Payment Page session & URL for the active cart.
 * N-Genius Paypage v2 codes (`paypage.ngenius-payments.com/v2?code=...`) become invalid once
 * opened and abandoned via the browser Back button, so we never reuse a previously generated URL.
 */
export async function refreshNgeniusPaymentLink(
  cartId?: string,
  providerId = "pp_ngenius_ngenius"
): Promise<{ paymentUrl: string; ngeniusOrderRef?: string; cartId: string }> {
  const id = cartId || (await getCartId())
  const targetProviderId = providerId || "pp_ngenius_ngenius"

  if (!id) {
    throw new Error("No active shopping bag found for N-Genius checkout.")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  let activeStorefrontOrigin: string | undefined
  try {
    const reqHeaders = await nextHeaders()
    activeStorefrontOrigin = resolveAllowlistedStorefrontOrigin(reqHeaders)
  } catch {
    activeStorefrontOrigin = undefined
  }

  // Always read uncached cart state before minting a fresh Hosted Paypage session
  const { cart } = await sdk.client
    .fetch<HttpTypes.StoreCartResponse>(`/store/carts/${id}`, {
      method: "GET",
      query: {
        fields:
          "id,total,email,*billing_address,*shipping_address,+metadata,*payment_collection,*payment_collection.payment_sessions",
      },
      headers,
      cache: "no-store",
    })
    .catch(medusaError)

  if (!cart) {
    throw new Error("No active shopping bag found for N-Genius checkout.")
  }

  const resp = await sdk.store.payment
    .initiatePaymentSession(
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
      headers
    )
    .catch(medusaError)

  const cartCacheTag = await getCacheTag("carts")
  if (cartCacheTag) {
    revalidateTag(cartCacheTag)
  }

  const freshSession =
    resp?.payment_collection?.payment_sessions?.find(
      (s) =>
        s.provider_id === targetProviderId && s.status === "pending"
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
    throw new Error(
      "Unable to initialize Network International Hosted Payment Page URL."
    )
  }

  return {
    paymentUrl,
    ngeniusOrderRef,
    cartId: cart.id,
  }
}

export async function prepareNgeniusCheckoutRedirect({
  countryCode,
  providerId,
  bespokeConfirmed,
  displayCurrencyViewed,
  appliedFxRate,
}: {
  countryCode: string
  providerId?: string
  bespokeConfirmed: boolean
  displayCurrencyViewed: string
  appliedFxRate: number
}): Promise<{ paymentUrl: string; ngeniusOrderRef?: string }> {
  await recordCheckoutPolicyConfirmation({
    bespokeConfirmed,
    displayCurrencyViewed,
    appliedFxRate,
  })

  const { paymentUrl, ngeniusOrderRef, cartId } =
    await refreshNgeniusPaymentLink(undefined, providerId)

  await setNgeniusCheckoutContext({
    cartId,
    countryCode: countryCode || "ae",
    ngeniusOrderRef,
  })

  return {
    paymentUrl,
    ngeniusOrderRef,
  }
}

export async function addToCart({
  variantId,
  quantity,
  countryCode,
  metadata,
}: {
  variantId: string
  quantity: number
  countryCode: string
  metadata?: Record<string, unknown>
}) {
  if (!variantId) {
    throw new Error("Missing variant ID when adding to cart")
  }

  const cart = await getOrSetCart(countryCode)

  if (!cart) {
    throw new Error("Error retrieving or creating cart")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  await sdk.store.cart
    .createLineItem(
      cart.id,
      {
        variant_id: variantId,
        quantity,
        ...(metadata && Object.keys(metadata).length > 0 ? { metadata } : {}),
      },
      {},
      headers
    )
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag)

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag)
    })
    .catch(medusaError)
}

export async function updateLineItem({
  lineId,
  quantity,
}: {
  lineId: string
  quantity: number
}) {
  if (!lineId) {
    throw new Error("Missing lineItem ID when updating line item")
  }

  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("Missing cart ID when updating line item")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  await sdk.store.cart
    .updateLineItem(cartId, lineId, { quantity }, {}, headers)
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag)

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag)
    })
    .catch(medusaError)
}

export async function deleteLineItem(lineId: string) {
  if (!lineId) {
    throw new Error("Missing lineItem ID when deleting line item")
  }

  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("Missing cart ID when deleting line item")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  await sdk.store.cart
    .deleteLineItem(cartId, lineId, {}, headers)
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag)

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag)
    })
    .catch(medusaError)
}

export async function setShippingMethod({
  cartId,
  shippingMethodId,
}: {
  cartId: string
  shippingMethodId: string
}) {
  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .addShippingMethod(cartId, { option_id: shippingMethodId }, {}, headers)
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag)
    })
    .catch(medusaError)
}

export async function initiatePaymentSession(
  cart: HttpTypes.StoreCart,
  data: HttpTypes.StoreInitializePaymentSession
) {
  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.payment
    .initiatePaymentSession(cart, data, {}, headers)
    .then(async (resp) => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag)
      return resp
    })
    .catch(medusaError)
}

export async function applyPromotions(codes: string[]) {
  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("No existing cart found")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .update(cartId, { promo_codes: codes }, {}, headers)
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag)

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag)
    })
    .catch(medusaError)
}

export async function applyGiftCard(code: string) {
  //   const cartId = getCartId()
  //   if (!cartId) return "No cartId cookie found"
  //   try {
  //     await updateCart(cartId, { gift_cards: [{ code }] }).then(() => {
  //       revalidateTag("cart")
  //     })
  //   } catch (error: any) {
  //     throw error
  //   }
}

export async function removeDiscount(code: string) {
  // const cartId = getCartId()
  // if (!cartId) return "No cartId cookie found"
  // try {
  //   await deleteDiscount(cartId, code)
  //   revalidateTag("cart")
  // } catch (error: any) {
  //   throw error
  // }
}

export async function removeGiftCard(
  codeToRemove: string,
  giftCards: any[]
  // giftCards: GiftCard[]
) {
  //   const cartId = getCartId()
  //   if (!cartId) return "No cartId cookie found"
  //   try {
  //     await updateCart(cartId, {
  //       gift_cards: [...giftCards]
  //         .filter((gc) => gc.code !== codeToRemove)
  //         .map((gc) => ({ code: gc.code })),
  //     }).then(() => {
  //       revalidateTag("cart")
  //     })
  //   } catch (error: any) {
  //     throw error
  //   }
}

export async function submitPromotionForm(
  currentState: unknown,
  formData: FormData
) {
  const code = formData.get("code") as string
  try {
    await applyPromotions([code])
  } catch (e: any) {
    return e.message
  }
}

async function resolveActiveRouteCountryCode(
  explicitCode?: string | null
): Promise<string> {
  const cleanedExplicit = (explicitCode || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z]/g, "")
  if (/^[a-z]{2}$/.test(cleanedExplicit)) {
    return cleanedExplicit
  }

  try {
    const reqHeaders = await nextHeaders()
    const referer = reqHeaders.get("referer")
    if (referer) {
      const seg = new URL(referer).pathname
        .split("/")[1]
        ?.trim()
        .toLowerCase()
      if (seg && /^[a-z]{2}$/.test(seg)) {
        return seg
      }
    }
  } catch {
    // ignore header/URL parse errors
  }

  const configuredDefault = (process.env.NEXT_PUBLIC_DEFAULT_REGION || "ae")
    .trim()
    .toLowerCase()
  return /^[a-z]{2}$/.test(configuredDefault) ? configuredDefault : "ae"
}

export type SetAddressesActionResult = {
  ok: boolean
  error: string | null
  countryCode?: string
  updatedAt?: number
}

// TODO: Pass a POJO instead of a form entity here
export async function setAddresses(
  currentState: unknown,
  formData: FormData
): Promise<SetAddressesActionResult> {
  const activeRouteCountryCode = await resolveActiveRouteCountryCode(
    formData?.get("current_country_code") as string | null
  )

  try {
    if (!formData) {
      throw new Error("No form data found when setting addresses")
    }
    const cartId = await getCartId()
    if (!cartId) {
      throw new Error("No existing cart found when setting addresses")
    }

    const getTrimmed = (key: string) =>
      ((formData.get(key) as string | null) ?? "").trim()

    const shippingCountryCode = getTrimmed(
      "shipping_address.country_code"
    ).toLowerCase()
    const normalizedShippingPhone = normalizeToStrictE164(
      getTrimmed("shipping_address.phone"),
      shippingCountryCode,
      getTrimmed("shipping_address.phone_dial_code")
    )

    const shippingAddress = {
      first_name: getTrimmed("shipping_address.first_name"),
      last_name: getTrimmed("shipping_address.last_name"),
      address_1: getTrimmed("shipping_address.address_1"),
      address_2: getTrimmed("shipping_address.address_2"),
      company: "",
      postal_code: getTrimmed("shipping_address.postal_code"),
      city: getTrimmed("shipping_address.city"),
      country_code: shippingCountryCode,
      province: getTrimmed("shipping_address.province"),
      phone: normalizedShippingPhone || "",
    }

    if (!shippingAddress.address_1 || !shippingAddress.address_2) {
      throw new Error(
        "Please enter both your House / Apartment No. and Street & Area."
      )
    }

    if (
      !normalizedShippingPhone ||
      !STRICT_E164_PHONE_REGEX.test(normalizedShippingPhone)
    ) {
      throw new Error(
        "Please enter a valid contact phone number including country code (e.g. +971501234567)."
      )
    }

    const data = {
      shipping_address: shippingAddress,
      email: getTrimmed("email"),
    } as any

    const sameAsBilling = formData.get("same_as_billing")
    if (sameAsBilling === "on") {
      data.billing_address = { ...shippingAddress }
    } else {
      const billingCountryCode = getTrimmed(
        "billing_address.country_code"
      ).toLowerCase()
      const normalizedBillingPhone = normalizeToStrictE164(
        getTrimmed("billing_address.phone"),
        billingCountryCode,
        getTrimmed("billing_address.phone_dial_code")
      )

      const billingAddress = {
        first_name: getTrimmed("billing_address.first_name"),
        last_name: getTrimmed("billing_address.last_name"),
        address_1: getTrimmed("billing_address.address_1"),
        address_2: getTrimmed("billing_address.address_2"),
        company: "",
        postal_code: getTrimmed("billing_address.postal_code"),
        city: getTrimmed("billing_address.city"),
        country_code: billingCountryCode,
        province: getTrimmed("billing_address.province"),
        phone: normalizedBillingPhone || "",
      }

      if (!billingAddress.address_1 || !billingAddress.address_2) {
        throw new Error(
          "Please enter both Billing House / Apartment No. and Street & Area."
        )
      }

      if (
        !normalizedBillingPhone ||
        !STRICT_E164_PHONE_REGEX.test(normalizedBillingPhone)
      ) {
        throw new Error(
          "Please enter a valid billing contact phone number including country code (e.g. +971501234567)."
        )
      }

      data.billing_address = billingAddress
    }

    const headers = {
      ...(await getAuthHeaders()),
    }

    await updateCart(data)

    // Always reconcile shipping methods against fresh uncached shipping options for the destination country
    // (handles both first-time Incognito checkout AND cross-zone UAE <-> GCC <-> Worldwide country edits!)
    try {
      const [freshCartRes, freshOptionsRes] = await Promise.all([
        sdk.client.fetch<HttpTypes.StoreCartResponse>(
          `/store/carts/${cartId}`,
          {
            method: "GET",
            query: {
              fields: "id,shipping_address.country_code,*shipping_methods",
            },
            headers,
            cache: "no-store",
          }
        ),
        sdk.client.fetch<HttpTypes.StoreShippingOptionListResponse>(
          `/store/shipping-options`,
          {
            method: "GET",
            query: { cart_id: cartId },
            headers,
            cache: "no-store",
          }
        ),
      ])

      const validNonPickupOptions = (
        freshOptionsRes?.shipping_options || []
      ).filter(
        (so) =>
          (so as any).service_zone?.fulfillment_set?.type !== "pickup" &&
          !so.insufficient_inventory
      )
      const validOptionIds = new Set(
        validNonPickupOptions.map((so) => so.id)
      )
      const attachedMethods = freshCartRes?.cart?.shipping_methods || []

      const hasIncompatibleAttachedMethod = attachedMethods.some(
        (sm) =>
          !sm.shipping_option_id || !validOptionIds.has(sm.shipping_option_id)
      )
      const needsDefaultSingleOptionAttachment =
        attachedMethods.length === 0 && validNonPickupOptions.length === 1

      if (
        (hasIncompatibleAttachedMethod || needsDefaultSingleOptionAttachment) &&
        validNonPickupOptions.length > 0
      ) {
        await sdk.store.cart.addShippingMethod(
          cartId,
          { option_id: validNonPickupOptions[0].id },
          {},
          headers
        )

        const cartCacheTag = await getCacheTag("carts")
        if (cartCacheTag) {
          revalidateTag(cartCacheTag)
        }
        const fulfillmentCacheTag = await getCacheTag("fulfillment")
        if (fulfillmentCacheTag) {
          revalidateTag(fulfillmentCacheTag)
        }
      }
    } catch (err) {
      console.warn(
        "[setAddresses] Non-fatal shipping method reconciliation warning:",
        err instanceof Error ? err.message : err
      )
    }

    revalidatePath(`/${activeRouteCountryCode}/checkout`, "page")

    return {
      ok: true,
      error: null,
      countryCode: activeRouteCountryCode,
      updatedAt: Date.now(),
    }
  } catch (e: any) {
    return {
      ok: false,
      error:
        e?.message || "Unable to save shipping address. Please try again.",
    }
  }
}

/**
 * Places an order for a cart. If no cart ID is provided, it will use the cart ID from the cookies.
 * @param cartId - optional - The ID of the cart to place an order for.
 * @returns The cart object if the order was successful, or null if not.
 */
export async function placeOrder(cartId?: string) {
  const id = cartId || (await getCartId())

  if (!id) {
    throw new Error("No existing cart found when placing an order")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  const cartRes = await sdk.store.cart
    .complete(id, {}, headers)
    .then(async (cartRes) => {
      const cartCacheTag = await getCacheTag("carts")
      if (cartCacheTag) {
        revalidateTag(cartCacheTag)
      }
      return cartRes
    })
    .catch(medusaError)

  if (cartRes?.type === "order") {
    const countryCode = await resolveActiveRouteCountryCode()

    const orderCacheTag = await getCacheTag("orders")
    if (orderCacheTag) {
      revalidateTag(orderCacheTag)
    }

    await removeCartId()
    redirect(`/${countryCode}/order/${cartRes?.order.id}/confirmed`)
  }

  return cartRes.cart
}

/**
 * Updates the countrycode param and revalidates the regions cache
 * @param regionId
 * @param countryCode
 */
export async function updateRegion(countryCode: string, currentPath: string) {
  const cartId = await getCartId()
  const region = await getRegion(countryCode)

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`)
  }

  if (cartId) {
    await updateCart({ region_id: region.id })
    const cartCacheTag = await getCacheTag("carts")
    if (cartCacheTag) {
      revalidateTag(cartCacheTag)
    }
  }

  const regionCacheTag = await getCacheTag("regions")
  if (regionCacheTag) {
    revalidateTag(regionCacheTag)
  }

  const productsCacheTag = await getCacheTag("products")
  if (productsCacheTag) {
    revalidateTag(productsCacheTag)
  }

  redirect(`/${countryCode}${currentPath}`)
}

export async function listCartOptions() {
  const cartId = await getCartId()
  const headers = {
    ...(await getAuthHeaders()),
  }
  const next = {
    ...(await getCacheOptions("shippingOptions")),
  }

  return await sdk.client.fetch<{
    shipping_options: HttpTypes.StoreCartShippingOption[]
  }>("/store/shipping-options", {
    query: { cart_id: cartId },
    next,
    headers,
    cache: "no-store",
  })
}
