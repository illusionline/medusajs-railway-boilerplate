"use client"

import CartTotals from "@modules/common/components/cart-totals"
import Divider from "@modules/common/components/divider"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { HttpTypes } from "@medusajs/types"

type SummaryProps = {
  cart: HttpTypes.StoreCart & {
    promotions: HttpTypes.StorePromotion[]
  }
}

function getCheckoutStep(cart: HttpTypes.StoreCart) {
  if (!cart?.shipping_address?.address_1 || !cart.email) {
    return "address"
  } else if (cart?.shipping_methods?.length === 0) {
    return "delivery"
  } else {
    return "payment"
  }
}

const Summary = ({ cart }: SummaryProps) => {
  const step = getCheckoutStep(cart)

  return (
    <div className="flex flex-col gap-y-4">
      <h2 className="font-display text-xl text-[#0A0A0A]">
        Order Summary
      </h2>
      <Divider className="mt-0 border-[#0A0A0A]/10" />
      <CartTotals totals={cart} />
      <div>
        <LocalizedClientLink
          href={"/checkout?step=" + step}
          data-testid="checkout-button"
          className="block w-full mt-1"
        >
          <button
            type="button"
            className="w-full h-12 bg-[#0A0A0A] text-[#FAF9F6] text-xs uppercase tracking-[0.24em] font-medium hover:bg-[#1A1A1A] transition-colors duration-300"
          >
            Proceed to Checkout
          </button>
        </LocalizedClientLink>
        <div className="mt-4 text-center space-y-1">
          <p className="text-[10.5px] uppercase tracking-[0.12em] text-[#767676] leading-relaxed">
            COMPLIMENTARY UAE COURIER DELIVERY
          </p>
          <p className="text-[10.5px] uppercase tracking-[0.12em] text-[#767676] leading-relaxed">
            WORLDWIDE DHL EXPRESS ($25)
          </p>
        </div>
      </div>
    </div>
  )
}

export default Summary
