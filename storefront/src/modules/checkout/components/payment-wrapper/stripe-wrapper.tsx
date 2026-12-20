"use client"

import { Elements } from "@stripe/react-stripe-js"
import type { Stripe, StripeElementsOptions } from "@stripe/stripe-js"
import { loadStripe } from "@stripe/stripe-js/pure"
import { HttpTypes } from "@medusajs/types"
import React, { useMemo } from "react"
import { StripeContext } from "./stripe-context"

type StripeWrapperProps = {
  paymentSession: HttpTypes.StorePaymentSession
  stripeKey?: string
  medusaAccountId?: string
  children: React.ReactNode
}

let cachedPureStripePromise: Promise<Stripe | null> | null = null

const StripeWrapper: React.FC<StripeWrapperProps> = ({
  paymentSession,
  stripeKey,
  medusaAccountId,
  children,
}) => {
  const stripePromise = useMemo(() => {
    if (!stripeKey) {
      return null
    }
    if (!cachedPureStripePromise) {
      cachedPureStripePromise = loadStripe(
        stripeKey,
        medusaAccountId ? { stripeAccount: medusaAccountId } : undefined
      )
    }
    return cachedPureStripePromise
  }, [stripeKey, medusaAccountId])

  const options: StripeElementsOptions = {
    clientSecret: paymentSession!.data?.client_secret as string | undefined,
  }

  if (!stripeKey || !stripePromise || !paymentSession?.data?.client_secret) {
    return <>{children}</>
  }

  return (
    <StripeContext.Provider value={true}>
      <Elements options={options} stripe={stripePromise}>
        {children}
      </Elements>
    </StripeContext.Provider>
  )
}

export { StripeContext }
export default StripeWrapper
