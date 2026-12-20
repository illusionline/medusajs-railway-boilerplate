"use client"

import { useDisplayCurrency } from "@lib/context/display-currency-context"
import { placeOrder, recordCheckoutPolicyConfirmation } from "@lib/data/cart"
import { HttpTypes } from "@medusajs/types"
import { clx } from "@medusajs/ui"
import { useElements, useStripe } from "@stripe/react-stripe-js"
import React, { useState } from "react"
import ErrorMessage from "../error-message"

export type StripePaymentButtonProps = {
  cart: HttpTypes.StoreCart
  notReady: boolean
  bespokeConfirmed: boolean
  "data-testid"?: string
}

const StripePaymentButton: React.FC<StripePaymentButtonProps> = ({
  cart,
  notReady,
  bespokeConfirmed,
  "data-testid": dataTestId,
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

  const disabled = !stripe || !elements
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
        err?.message ||
          "Unable to record order confirmation. Please try again."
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

export default StripePaymentButton
