"use client"

import { Text } from "@medusajs/ui"
import SkeletonCardDetails from "@modules/skeletons/components/skeleton-card-details"
import { CardElement } from "@stripe/react-stripe-js"
import type { StripeCardElementOptions } from "@stripe/stripe-js"
import React, { useContext, useMemo } from "react"
import PaymentContainer, { type PaymentContainerProps } from "./index"
import { StripeContext } from "../payment-wrapper/stripe-context"

export type StripeCardContainerProps = Omit<
  PaymentContainerProps,
  "children"
> & {
  setCardBrand: (brand: string) => void
  setError: (error: string | null) => void
  setCardComplete: (complete: boolean) => void
}

const StripeCardContainer: React.FC<StripeCardContainerProps> = ({
  paymentProviderId,
  selectedPaymentOptionId,
  paymentInfoMap,
  disabled = false,
  setCardBrand,
  setError,
  setCardComplete,
}) => {
  const stripeReady = useContext(StripeContext)

  const useOptions: StripeCardElementOptions = useMemo(() => {
    return {
      style: {
        base: {
          fontFamily: "Plus Jakarta Sans, Inter, sans-serif",
          color: "#0A0A0A",
          "::placeholder": {
            color: "rgba(10, 10, 10, 0.45)",
          },
        },
      },
      classes: {
        base: "pt-3 pb-1 block w-full h-11 px-4 mt-0 bg-[#FAF9F6] border border-[#0A0A0A]/25 appearance-none focus:outline-none focus:ring-0 focus:border-[#0A0A0A] transition-colors duration-200",
      },
    }
  }, [])

  return (
    <PaymentContainer
      paymentProviderId={paymentProviderId}
      selectedPaymentOptionId={selectedPaymentOptionId}
      paymentInfoMap={paymentInfoMap}
      disabled={disabled}
    >
      {selectedPaymentOptionId === paymentProviderId &&
        (stripeReady ? (
          <div className="my-4 transition-all duration-150 ease-in-out">
            <Text className="text-xs uppercase tracking-[0.18em] text-[#0A0A0A]/70 mb-2">
              Enter Card Details
            </Text>
            <CardElement
              options={useOptions}
              onChange={(e) => {
                setCardBrand(
                  e.brand && e.brand.charAt(0).toUpperCase() + e.brand.slice(1)
                )
                setError(e.error?.message || null)
                setCardComplete(e.complete)
              }}
            />
          </div>
        ) : (
          <SkeletonCardDetails />
        ))}
    </PaymentContainer>
  )
}

export default StripeCardContainer
