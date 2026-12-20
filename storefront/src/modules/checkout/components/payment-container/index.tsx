import { Radio as RadioGroupOption } from "@headlessui/react"
import { isManual } from "@lib/constants"
import { clx } from "@medusajs/ui"
import Radio from "@modules/common/components/radio"
import dynamic from "next/dynamic"
import React, { type JSX } from "react"
import PaymentTest from "../payment-test"

export type PaymentContainerProps = {
  paymentProviderId: string
  selectedPaymentOptionId: string | null
  disabled?: boolean
  hideRadio?: boolean
  paymentInfoMap: Record<
    string,
    { title: string; subtitle?: string; icon?: JSX.Element | null }
  >
  children?: React.ReactNode
}

const PaymentContainer: React.FC<PaymentContainerProps> = ({
  paymentProviderId,
  selectedPaymentOptionId,
  paymentInfoMap,
  disabled = false,
  hideRadio = false,
  children,
}) => {
  const isDevelopment = process.env.NODE_ENV === "development"
  const isSelected = selectedPaymentOptionId === paymentProviderId
  const info = paymentInfoMap[paymentProviderId]

  return (
    <RadioGroupOption
      key={paymentProviderId}
      value={paymentProviderId}
      disabled={disabled}
      className={clx(
        "flex flex-col gap-y-2 text-small-regular py-4 border px-5 transition-colors duration-200",
        hideRadio ? "cursor-default" : "cursor-pointer",
        isSelected
          ? "border-[#0A0A0A] bg-[#FAF9F6]"
          : "border-[#0A0A0A]/15 bg-transparent hover:border-[#0A0A0A]/40"
      )}
    >
      <div className="flex items-start justify-between gap-x-4">
        <div className="flex items-start gap-x-3.5">
          {!hideRadio && (
            <div className="mt-0.5">
              <Radio checked={isSelected} />
            </div>
          )}
          <div className="flex flex-col">
            <span className="text-[13.5px] font-medium text-[#111111]">
              {info?.title || paymentProviderId}
            </span>
            {info?.subtitle && (
              <span className="mt-1.5 text-[12.5px] text-[#555555] leading-relaxed">
                {info.subtitle}
              </span>
            )}
          </div>
          {isManual(paymentProviderId) && isDevelopment && (
            <PaymentTest className="hidden small:block" />
          )}
        </div>
        {info?.icon && (
          <span className="justify-self-end text-[#0A0A0A] shrink-0 mt-0.5">
            {info.icon}
          </span>
        )}
      </div>
      {isManual(paymentProviderId) && isDevelopment && (
        <PaymentTest className="small:hidden text-[10px]" />
      )}
      {children}
    </RadioGroupOption>
  )
}

export default PaymentContainer

export const StripeCardContainer = dynamic(
  () => import("./stripe-card-container"),
  { ssr: false }
)
