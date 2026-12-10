"use client"

import { isManual, isNgenius, isStripeLike } from "@lib/constants"
import { useDisplayCurrency } from "@lib/context/display-currency-context"
import {
  initiatePaymentSession,
  placeOrder,
  prepareNgeniusCheckoutRedirect,
  recordCheckoutPolicyConfirmation,
} from "@lib/data/cart"
import { HttpTypes } from "@medusajs/types"
import { clx } from "@medusajs/ui"
import { useElements, useStripe } from "@stripe/react-stripe-js"
import { useParams, useRouter } from "next/navigation"
import React, { useEffect, useState } from "react"
import ErrorMessage from "../error-message"

type PaymentButtonProps = {
  cart: HttpTypes.StoreCart
  selectedProviderId?: string
  stripeCardComplete?: boolean
  bespokeConfirmed?: boolean
  "data-testid": string
}

const PaymentButton: React.FC<PaymentButtonProps> = ({
  cart,
  selectedProviderId,
  stripeCardComplete = true,
  bespokeConfirmed = false,
  "data-testid": dataTestId,
}) => {
  const notReady =
    !cart ||
    !cart.shipping_address ||
    !cart.billing_address ||
    !cart.email ||
    (cart.shipping_methods?.length ?? 0) < 1

  const paidByGiftcard =
    Boolean((cart as any)?.gift_cards?.length) && cart?.total === 0

  const paymentSession =
    cart.payment_collection?.payment_sessions?.find(
      (s) => s.status === "pending"
    ) || cart.payment_collection?.payment_sessions?.[0]

  const resolvedProviderId = selectedProviderId || paymentSession?.provider_id

  if (paidByGiftcard) {
    return (
      <ManualTestPaymentButton
        notReady={notReady}
        cart={cart}
        bespokeConfirmed={bespokeConfirmed}
        data-testid={dataTestId}
      />
    )
  }

  switch (true) {
    case isNgenius(resolvedProviderId):
      return (
        <NgeniusPaymentButton
          notReady={notReady}
          providerId={resolvedProviderId}
          bespokeConfirmed={bespokeConfirmed}
          data-testid={dataTestId}
        />
      )
    case isStripeLike(resolvedProviderId):
      return (
        <StripePaymentButton
          notReady={notReady || !stripeCardComplete}
          cart={cart}
          bespokeConfirmed={bespokeConfirmed}
          data-testid={dataTestId}
        />
      )
    case isManual(resolvedProviderId):
      return (
        <ManualTestPaymentButton
          notReady={notReady}
          cart={cart}
          providerId={resolvedProviderId}
          bespokeConfirmed={bespokeConfirmed}
          data-testid={dataTestId}
        />
      )
    default:
      return (
        <button
          type="button"
          disabled
          className="w-full h-14 bg-[#0A0A0A]/20 text-[#0A0A0A]/50 text-xs uppercase tracking-[0.24em] cursor-not-allowed"
        >
          Select a Payment Method
        </button>
      )
  }
}

const NgeniusPaymentButton = ({
  notReady,
  providerId,
  bespokeConfirmed,
  "data-testid": dataTestId,
}: {
  notReady: boolean
  providerId?: string
  bespokeConfirmed: boolean
  "data-testid"?: string
}) => {
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const { displayCurrency, appliedRate } = useDisplayCurrency()
  const params = useParams()
  const router = useRouter()
  const countryCode = (params?.countryCode as string) || "ae"

  // Reset button state & refresh RSC cart props when returning from N-Genius via browser Back (including Safari/Chrome bfcache)
  useEffect(() => {
    setSubmitting(false)
    setErrorMessage(null)

    const handlePageShow = (event: PageTransitionEvent) => {
      const navEntry =
        typeof performance !== "undefined"
          ? (performance.getEntriesByType("navigation")[0] as
              | PerformanceNavigationTiming
              | undefined)
          : undefined

      if (event.persisted || navEntry?.type === "back_forward") {
        setSubmitting(false)
        setErrorMessage(null)
        router.refresh()
      }
    }

    window.addEventListener("pageshow", handlePageShow)
    return () => {
      window.removeEventListener("pageshow", handlePageShow)
    }
  }, [router])

  const handleRedirectToNgenius = async () => {
    if (submitting) return
    setSubmitting(true)
    setErrorMessage(null)

    try {
      const { paymentUrl } = await prepareNgeniusCheckoutRedirect({
        countryCode,
        providerId,
        bespokeConfirmed,
        displayCurrencyViewed: displayCurrency,
        appliedFxRate: appliedRate,
      })

      window.location.assign(paymentUrl)
    } catch (err: any) {
      setErrorMessage(
        err?.message ||
          "Unable to connect to Network International Hosted Payment Page. Please try again."
      )
      setSubmitting(false)
    }
  }

  const isButtonDisabled = notReady || submitting

  return (
    <>
      <button
        type="button"
        disabled={isButtonDisabled}
        onClick={handleRedirectToNgenius}
        data-testid={dataTestId || "submit-order-button"}
        className={clx(
          "w-full h-14 text-xs uppercase tracking-[0.24em] font-medium transition-colors duration-300 flex items-center justify-center",
          isButtonDisabled
            ? "bg-[#0A0A0A]/20 text-[#0A0A0A]/50 cursor-not-allowed"
            : "bg-[#000000] text-white hover:bg-[#1A1A1A]"
        )}
      >
        {submitting ? "PROCESSING..." : "PAY NOW"}
      </button>
      <ErrorMessage
        error={errorMessage}
        data-testid="ngenius-payment-error-message"
      />
    </>
  )
}

const StripePaymentButton = ({
  cart,
  notReady,
  bespokeConfirmed,
  "data-testid": dataTestId,
}: {
  cart: HttpTypes.StoreCart
  notReady: boolean
  bespokeConfirmed: boolean
  "data-testid"?: string
}) => {
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const { displayCurrency, appliedRate } = useDisplayCurrency()

  const onPaymentCompleted = async () => {
    await placeOrder()
      .catch((err) => {
        if (
          err?.digest?.startsWith("NEXT_REDIRECT") ||
          err?.message === "NEXT_REDIRECT"
        ) {
          throw err
        }
        setErrorMessage(err.message)
      })
      .finally(() => {
        setSubmitting(false)
      })
  }

  const stripe = useStripe()
  const elements = useElements()
  const card = elements?.getElement("card")

  const session = cart.payment_collection?.payment_sessions?.find(
    (s) => s.status === "pending"
  )

  const disabled = !stripe || !elements ? true : false
  const isButtonDisabled = disabled || notReady || submitting

  const handlePayment = async () => {
    setSubmitting(true)
    setErrorMessage(null)

    if (!stripe || !elements || !card || !cart) {
      setSubmitting(false)
      return
    }

    try {
      await recordCheckoutPolicyConfirmation({
        bespokeConfirmed,
        displayCurrencyViewed: displayCurrency,
        appliedFxRate: appliedRate,
      })
    } catch (err: any) {
      setErrorMessage(
        err?.message || "Unable to record order confirmation. Please try again."
      )
      setSubmitting(false)
      return
    }

    await stripe
      .confirmCardPayment(session?.data.client_secret as string, {
        payment_method: {
          card: card,
          billing_details: {
            name:
              cart.billing_address?.first_name +
              " " +
              cart.billing_address?.last_name,
            address: {
              city: cart.billing_address?.city ?? undefined,
              country: cart.billing_address?.country_code ?? undefined,
              line1: cart.billing_address?.address_1 ?? undefined,
              line2: cart.billing_address?.address_2 ?? undefined,
              postal_code: cart.billing_address?.postal_code ?? undefined,
              state: cart.billing_address?.province ?? undefined,
            },
            email: cart.email,
            phone: cart.billing_address?.phone ?? undefined,
          },
        },
      })
      .then(({ error, paymentIntent }) => {
        if (error) {
          const pi = error.payment_intent

          if (
            (pi && pi.status === "requires_capture") ||
            (pi && pi.status === "succeeded")
          ) {
            onPaymentCompleted()
            return
          }

          setErrorMessage(error.message || null)
          setSubmitting(false)
          return
        }

        if (
          (paymentIntent && paymentIntent.status === "requires_capture") ||
          paymentIntent.status === "succeeded"
        ) {
          return onPaymentCompleted()
        }

        setSubmitting(false)
        return
      })
  }

  return (
    <>
      <button
        type="button"
        disabled={isButtonDisabled}
        onClick={handlePayment}
        data-testid={dataTestId}
        className={clx(
          "w-full h-14 text-xs uppercase tracking-[0.24em] font-medium transition-colors duration-300 flex items-center justify-center",
          isButtonDisabled
            ? "bg-[#0A0A0A]/20 text-[#0A0A0A]/50 cursor-not-allowed"
            : "bg-[#000000] text-white hover:bg-[#1A1A1A]"
        )}
      >
        {submitting ? "PROCESSING..." : "PAY NOW"}
      </button>
      <ErrorMessage
        error={errorMessage}
        data-testid="stripe-payment-error-message"
      />
    </>
  )
}

const ManualTestPaymentButton = ({
  notReady,
  cart,
  providerId,
  bespokeConfirmed,
  "data-testid": dataTestId,
}: {
  notReady: boolean
  cart: HttpTypes.StoreCart
  providerId?: string
  bespokeConfirmed: boolean
  "data-testid"?: string
}) => {
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const { displayCurrency, appliedRate } = useDisplayCurrency()

  const handlePayment = async () => {
    setSubmitting(true)
    setErrorMessage(null)

    try {
      await recordCheckoutPolicyConfirmation({
        bespokeConfirmed,
        displayCurrencyViewed: displayCurrency,
        appliedFxRate: appliedRate,
      })

      if (providerId) {
        const hasPendingSession =
          cart?.payment_collection?.payment_sessions?.some(
            (s) => s.provider_id === providerId && s.status === "pending"
          )

        if (!hasPendingSession) {
          await initiatePaymentSession(cart, {
            provider_id: providerId,
          })
        }
      }

      await placeOrder()
    } catch (err: any) {
      if (
        err?.digest?.startsWith("NEXT_REDIRECT") ||
        err?.message === "NEXT_REDIRECT"
      ) {
        throw err
      }
      setErrorMessage(err?.message || "Unable to complete order.")
    } finally {
      setSubmitting(false)
    }
  }

  const isButtonDisabled = notReady || submitting

  return (
    <>
      <button
        type="button"
        disabled={isButtonDisabled}
        onClick={handlePayment}
        data-testid={dataTestId || "submit-order-button"}
        className={clx(
          "w-full h-14 text-xs uppercase tracking-[0.24em] font-medium transition-colors duration-300 flex items-center justify-center",
          isButtonDisabled
            ? "bg-[#0A0A0A]/20 text-[#0A0A0A]/50 cursor-not-allowed"
            : "bg-[#000000] text-white hover:bg-[#1A1A1A]"
        )}
      >
        {submitting ? "PROCESSING..." : "PAY NOW"}
      </button>
      <ErrorMessage
        error={errorMessage}
        data-testid="manual-payment-error-message"
      />
    </>
  )
}

export default PaymentButton
