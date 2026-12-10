"use client"

import { clx } from "@medusajs/ui"
import SettlementAndDutiesBanner from "@modules/checkout/components/settlement-and-duties-banner"
import { useSearchParams } from "next/navigation"
import PaymentButton from "../payment-button"

const Review = ({ cart }: { cart: any }) => {
  const searchParams = useSearchParams()

  const isOpen = searchParams.get("step") === "review"

  const paidByGiftcard =
    cart?.gift_cards && cart?.gift_cards?.length > 0 && cart?.total === 0

  const previousStepsCompleted =
    cart?.shipping_address &&
    cart?.shipping_methods?.length > 0 &&
    (cart?.payment_collection || paidByGiftcard)

  return (
    <div className="bg-transparent">
      <div className="flex flex-row items-center justify-between mb-6">
        <h2
          className={clx(
            "flex flex-row items-center gap-x-2 font-display text-xl text-[#0A0A0A]",
            {
              "opacity-50 pointer-events-none select-none": !isOpen,
            }
          )}
        >
          Review &amp; Confirm
        </h2>
      </div>

      {isOpen && previousStepsCompleted && (
        <div className="space-y-6">
          {/* AED Settlement & Destination DHL Import Duties Disclosure */}
          <SettlementAndDutiesBanner cart={cart} />

          <PaymentButton cart={cart} data-testid="submit-order-button" />
        </div>
      )}
    </div>
  )
}

export default Review
