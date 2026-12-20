"use client"

import { RadioGroup } from "@headlessui/react"
import { isNgenius, isStripeLike, paymentInfoMap } from "@lib/constants"
import { initiatePaymentSession } from "@lib/data/cart"
import { CheckCircleSolid, CreditCard } from "@medusajs/icons"
import { Container, Text, clx } from "@medusajs/ui"
import PaymentMethodBadges from "@modules/cart/components/payment-method-badges"
import ErrorMessage from "@modules/checkout/components/error-message"
import PaymentButton from "@modules/checkout/components/payment-button"
import PaymentContainer, {
  StripeCardContainer,
} from "@modules/checkout/components/payment-container"
import { useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"

const Payment = ({
  cart,
  availablePaymentMethods,
}: {
  cart: any
  availablePaymentMethods: any[]
}) => {
  const activeSession = cart.payment_collection?.payment_sessions?.find(
    (paymentSession: any) => paymentSession.status === "pending"
  )

  const defaultProviderId =
    activeSession?.provider_id ??
    availablePaymentMethods?.find((m) => isNgenius(m.id))?.id ??
    availablePaymentMethods?.[0]?.id ??
    "pp_ngenius_ngenius"

  const [error, setError] = useState<string | null>(null)
  const [cardBrand, setCardBrand] = useState<string | null>(null)
  const [cardComplete, setCardComplete] = useState(false)
  const [selectedPaymentMethod, setSelectedPaymentMethod] =
    useState<string>(defaultProviderId)

  const searchParams = useSearchParams()

  const prerequisitesReady = Boolean(
    cart?.shipping_address?.address_1 &&
      cart?.billing_address?.address_1 &&
      cart?.email &&
      (cart?.shipping_methods?.length ?? 0) > 0
  )

  const currentStep = searchParams.get("step")
  const isOpen =
    currentStep === "payment" ||
    currentStep === "review" ||
    (!currentStep && prerequisitesReady)
  const paymentErrorCode = searchParams.get("payment_error")

  const paidByGiftcard =
    cart?.gift_cards && cart?.gift_cards?.length > 0 && cart?.total === 0

  useEffect(() => {
    if (
      defaultProviderId &&
      (!selectedPaymentMethod ||
        (availablePaymentMethods?.length > 0 &&
          !availablePaymentMethods.some(
            (m) => m.id === selectedPaymentMethod
          )))
    ) {
      setSelectedPaymentMethod(defaultProviderId)
    }
  }, [availablePaymentMethods, defaultProviderId, selectedPaymentMethod])

  useEffect(() => {
    if (
      isOpen &&
      !paidByGiftcard &&
      selectedPaymentMethod &&
      isStripeLike(selectedPaymentMethod) &&
      activeSession?.provider_id !== selectedPaymentMethod
    ) {
      initiatePaymentSession(cart, {
        provider_id: selectedPaymentMethod,
      }).catch((err: any) => setError(err?.message || null))
    }
  }, [
    isOpen,
    paidByGiftcard,
    selectedPaymentMethod,
    activeSession?.provider_id,
    cart,
  ])

  const setPaymentMethod = async (method: string) => {
    setError(null)
    setSelectedPaymentMethod(method)
    if (isStripeLike(method)) {
      await initiatePaymentSession(cart, {
        provider_id: method,
      }).catch((err: any) => setError(err?.message || null))
    }
  }

  useEffect(() => {
    setError(null)
  }, [isOpen])

  const isSolePaymentMethod = (availablePaymentMethods?.length ?? 0) <= 1
  const resolvedInfoProviderId =
    activeSession?.provider_id ||
    selectedPaymentMethod ||
    defaultProviderId ||
    "pp_ngenius_ngenius"
  const soleProviderInfo = paymentInfoMap[resolvedInfoProviderId]

  return (
    <div className="bg-transparent">
      <div className="mb-5">
        <div className="flex flex-row items-center justify-between">
          <h2
            className={clx(
              "flex flex-row items-center gap-x-2 font-display text-xl text-[#0A0A0A]",
              {
                "opacity-50 select-none": !isOpen && !prerequisitesReady,
              }
            )}
          >
            Payment
            {!isOpen && prerequisitesReady && <CheckCircleSolid />}
          </h2>
        </div>
        {isOpen && (
          <p className="mt-1 text-[12px] text-[#767676]">
            All transactions are secure and encrypted.
          </p>
        )}
      </div>

      <div>
        <div className={isOpen ? "block" : "hidden"}>
          {/* Luxury Alert Banner for N-Genius Cancelled / Declined Redirects */}
          {paymentErrorCode && (
            <div
              role="alert"
              data-testid="ngenius-payment-error-alert"
              className="mb-5 border-l-2 border-[#0A0A0A] bg-[#F2EFE9] px-4 py-3.5 text-xs leading-relaxed text-[#0A0A0A]"
            >
              <span className="block text-[10px] uppercase tracking-[0.22em] font-medium text-[#0A0A0A] mb-1">
                {paymentErrorCode === "cancelled"
                  ? "Payment Session Cancelled"
                  : "Payment Authorisation Unsuccessful"}
              </span>
              <p className="text-[#0A0A0A]/80">
                {paymentErrorCode === "cancelled"
                  ? "Your N-Genius Online by Network payment session was cancelled and your card was not charged. Your shopping bag remains intact — click Pay Now below whenever you are ready."
                  : "Your payment could not be completed or was declined by your card-issuing bank. Your shopping bag and selections remain saved — please retry below or use an alternative card / Apple Pay."}
              </p>
            </div>
          )}

          {!paidByGiftcard && availablePaymentMethods?.length > 0 && (
            <>
              {isSolePaymentMethod &&
              !isStripeLike(availablePaymentMethods[0]?.id) ? (
                <div
                  className="flex flex-col gap-y-2 py-4 border border-[#0A0A0A] bg-[#FAF9F6] px-5"
                  data-testid="payment-informative-card"
                >
                  <div className="flex items-start justify-between gap-x-4">
                    <div className="flex flex-col">
                      <span className="text-[13.5px] font-medium text-[#111111]">
                        {soleProviderInfo?.title ||
                          availablePaymentMethods[0]?.id}
                      </span>
                      {soleProviderInfo?.subtitle && (
                        <span className="mt-1.5 text-[12.5px] text-[#555555] leading-relaxed">
                          {soleProviderInfo.subtitle}
                        </span>
                      )}
                    </div>
                    {soleProviderInfo?.icon && (
                      <span className="justify-self-end text-[#0A0A0A] shrink-0 mt-0.5">
                        {soleProviderInfo.icon}
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <RadioGroup
                  value={selectedPaymentMethod}
                  onChange={(value: string) => setPaymentMethod(value)}
                  className="space-y-2.5"
                >
                  {availablePaymentMethods.map((paymentMethod) => (
                    <div key={paymentMethod.id}>
                      {isStripeLike(paymentMethod.id) ? (
                        <StripeCardContainer
                          paymentProviderId={paymentMethod.id}
                          selectedPaymentOptionId={selectedPaymentMethod}
                          paymentInfoMap={paymentInfoMap}
                          setCardBrand={setCardBrand}
                          setError={setError}
                          setCardComplete={setCardComplete}
                        />
                      ) : (
                        <PaymentContainer
                          paymentInfoMap={paymentInfoMap}
                          paymentProviderId={paymentMethod.id}
                          selectedPaymentOptionId={selectedPaymentMethod}
                          hideRadio={isSolePaymentMethod}
                        />
                      )}
                    </div>
                  ))}
                </RadioGroup>
              )}

              <PaymentMethodBadges align="start" className="mt-3 mb-5" />
            </>
          )}

          {paidByGiftcard && (
            <div className="flex flex-col w-full sm:w-1/3 mb-5">
              <Text className="txt-medium-plus text-ui-fg-base mb-1">
                Payment method
              </Text>
              <Text
                className="txt-medium text-ui-fg-subtle"
                data-testid="payment-method-summary"
              >
                Gift card
              </Text>
            </div>
          )}

          <ErrorMessage
            error={error}
            data-testid="payment-method-error-message"
          />

          <PaymentButton
            cart={cart}
            selectedProviderId={selectedPaymentMethod || defaultProviderId}
            stripeCardComplete={cardComplete}
            data-testid="submit-order-button"
          />
        </div>

        <div className={isOpen ? "hidden" : "block"}>
          {paidByGiftcard ? (
            <div className="flex flex-col w-full sm:w-1/3">
              <Text className="txt-medium-plus text-ui-fg-base mb-1">
                Payment method
              </Text>
              <Text
                className="txt-medium text-ui-fg-subtle"
                data-testid="payment-method-summary"
              >
                Gift card
              </Text>
            </div>
          ) : (
            <div
              className={clx(
                "grid grid-cols-1 gap-y-3 sm:grid-cols-2 sm:gap-x-6 w-full",
                {
                  "opacity-60": !prerequisitesReady,
                }
              )}
            >
              <div className="flex flex-col min-w-0">
                <Text className="text-xs uppercase tracking-[0.16em] text-[#0A0A0A]/55 mb-1">
                  Payment Method
                </Text>
                <Text
                  className="text-sm text-[#0A0A0A]"
                  data-testid="payment-method-summary"
                >
                  {soleProviderInfo?.title || "N-Genius Online by Network"}
                </Text>
              </div>
              <div className="flex flex-col min-w-0">
                <Text className="text-xs uppercase tracking-[0.16em] text-[#0A0A0A]/55 mb-1">
                  Settlement Channel
                </Text>
                <div
                  className="flex gap-2 text-sm text-[#0A0A0A]/80 items-center"
                  data-testid="payment-details-summary"
                >
                  {soleProviderInfo?.icon && (
                    <Container className="flex items-center h-7 w-fit p-2 bg-[#F2EFE9] rounded-none shadow-none border border-[#0A0A0A]/15">
                      {soleProviderInfo.icon || <CreditCard />}
                    </Container>
                  )}
                  <Text className="text-xs text-[#0A0A0A]/75">
                    {isNgenius(resolvedInfoProviderId)
                      ? "N-Genius Online by Network · AED"
                      : isStripeLike(resolvedInfoProviderId) && cardBrand
                      ? cardBrand
                      : "AED Settlement Ready"}
                  </Text>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default Payment
