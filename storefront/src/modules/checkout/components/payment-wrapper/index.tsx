"use client"

import { isStripeLike } from "@lib/constants"
import { HttpTypes } from "@medusajs/types"
import dynamic from "next/dynamic"
import React from "react"

const LazyStripeWrapper = dynamic(() => import("./stripe-wrapper"), {
  ssr: false,
})

type PaymentWrapperProps = {
  cart: HttpTypes.StoreCart
  children: React.ReactNode
}

const stripeKey =
  process.env.NEXT_PUBLIC_STRIPE_KEY ||
  process.env.NEXT_PUBLIC_MEDUSA_PAYMENTS_PUBLISHABLE_KEY

const medusaAccountId = process.env.NEXT_PUBLIC_MEDUSA_PAYMENTS_ACCOUNT_ID

const PaymentWrapper: React.FC<PaymentWrapperProps> = ({ cart, children }) => {
  const paymentSession = cart.payment_collection?.payment_sessions?.find(
    (s) => s.status === "pending"
  )

  const shouldEnableStripe = Boolean(
    paymentSession &&
      isStripeLike(paymentSession.provider_id) &&
      paymentSession.data?.client_secret &&
      stripeKey
  )

  if (shouldEnableStripe && paymentSession) {
    return (
      <LazyStripeWrapper
        paymentSession={paymentSession}
        stripeKey={stripeKey}
        medusaAccountId={medusaAccountId}
      >
        {children}
      </LazyStripeWrapper>
    )
  }

  return <div>{children}</div>
}

export default PaymentWrapper
