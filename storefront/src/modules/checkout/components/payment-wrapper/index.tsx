"use client"

import { isStripeLike } from "@lib/constants"
import { HttpTypes } from "@medusajs/types"
import { Stripe, loadStripe } from "@stripe/stripe-js"
import React, { useMemo } from "react"
import StripeWrapper from "./stripe-wrapper"

type PaymentWrapperProps = {
  cart: HttpTypes.StoreCart
  children: React.ReactNode
}

const stripeKey =
  process.env.NEXT_PUBLIC_STRIPE_KEY ||
  process.env.NEXT_PUBLIC_MEDUSA_PAYMENTS_PUBLISHABLE_KEY

const medusaAccountId = process.env.NEXT_PUBLIC_MEDUSA_PAYMENTS_ACCOUNT_ID

let cachedStripePromise: Promise<Stripe | null> | null = null

function getOrLoadStripePromise(): Promise<Stripe | null> | null {
  if (!stripeKey) {
    return null
  }
  if (!cachedStripePromise) {
    cachedStripePromise = loadStripe(
      stripeKey,
      medusaAccountId ? { stripeAccount: medusaAccountId } : undefined
    )
  }
  return cachedStripePromise
}

const PaymentWrapper: React.FC<PaymentWrapperProps> = ({ cart, children }) => {
  const paymentSession = cart.payment_collection?.payment_sessions?.find(
    (s) => s.status === "pending"
  )

  const shouldEnableStripe = Boolean(
    paymentSession && isStripeLike(paymentSession.provider_id) && stripeKey
  )

  const stripePromise = useMemo(
    () => (shouldEnableStripe ? getOrLoadStripePromise() : null),
    [shouldEnableStripe]
  )

  if (shouldEnableStripe && paymentSession && stripePromise) {
    return (
      <StripeWrapper
        paymentSession={paymentSession}
        stripeKey={stripeKey}
        stripePromise={stripePromise}
      >
        {children}
      </StripeWrapper>
    )
  }

  return <div>{children}</div>
}

export default PaymentWrapper
