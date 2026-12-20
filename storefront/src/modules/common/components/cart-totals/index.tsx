"use client"

import { useDisplayCurrency } from "@lib/context/display-currency-context"
import React from "react"

type CartTotalsProps = {
  totals: {
    total?: number | null
    subtotal?: number | null
    tax_total?: number | null
    currency_code: string
    item_subtotal?: number | null
    shipping_subtotal?: number | null
    shipping_total?: number | null
    discount_subtotal?: number | null
    discount_total?: number | null
  }
  isCheckout?: boolean
  isOrderConfirmation?: boolean
}

const CartTotals: React.FC<CartTotalsProps> = ({
  totals,
  isCheckout = false,
  isOrderConfirmation = false,
}) => {
  const { displayCurrency, formatPrice, formatAED } = useDisplayCurrency()
  const {
    total,
    subtotal,
    tax_total,
    item_subtotal,
    shipping_subtotal,
    shipping_total,
    discount_subtotal,
    discount_total,
  } = totals

  const safeTotal = total ?? 0
  const safeSubtotal = item_subtotal ?? subtotal ?? 0
  const safeShipping = shipping_subtotal ?? shipping_total ?? 0
  const safeDiscount = discount_subtotal ?? discount_total ?? 0
  const safeTax = tax_total ?? 0

  const renderAmount = (amt: number) =>
    isOrderConfirmation ? formatAED(amt) : formatPrice(amt)
  const resolvedTotalCurrency = isOrderConfirmation ? "AED" : displayCurrency

  return (
    <div>
      <div className="flex flex-col gap-y-2.5 text-xs text-[#0A0A0A]/70">
        <div className="flex items-center justify-between">
          <span>Subtotal (excl. shipping &amp; taxes)</span>
          <span data-testid="cart-subtotal" data-value={safeSubtotal}>
            {renderAmount(safeSubtotal)}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span>{isOrderConfirmation ? "Shipping" : "DHL Express Shipping"}</span>
          <span data-testid="cart-shipping" data-value={safeShipping}>
            {safeShipping === 0 ? renderAmount(0) : renderAmount(safeShipping)}
          </span>
        </div>
        {!!safeDiscount && (
          <div className="flex items-center justify-between">
            <span>Privilege / Discount</span>
            <span
              className="text-[#0A0A0A] font-medium"
              data-testid="cart-discount"
              data-value={safeDiscount}
            >
              - {renderAmount(safeDiscount)}
            </span>
          </div>
        )}
        <div className="flex justify-between">
          <span className="flex gap-x-1 items-center">Taxes</span>
          <span data-testid="cart-taxes" data-value={safeTax}>
            {safeTax === 0 ? renderAmount(0) : renderAmount(safeTax)}
          </span>
        </div>
      </div>

      <div className="h-px w-full bg-[#0A0A0A]/10 my-4" />

      <div className="flex items-baseline justify-between text-[#0A0A0A]">
        <span className="font-sans text-xs leading-4 font-medium uppercase tracking-[0.2em] text-[#0A0A0A]">
          Total ({resolvedTotalCurrency})
        </span>
        <span
          className="font-sans text-xs leading-4 font-semibold tracking-[0.06em] text-[#0A0A0A] whitespace-nowrap"
          data-testid="cart-total"
          data-value={safeTotal}
        >
          {renderAmount(safeTotal)}
        </span>
      </div>

      {isCheckout ? (
        displayCurrency !== "AED" ? (
          <div
            className="border-t border-[#E5E5E5] pt-3 mt-3"
            data-testid="checkout-settlement-fine-print"
          >
            <p className="text-[11px] leading-[1.55] text-[#767676] font-normal">
              Your order will be charged at its original price in UAE Dirhams
              (AED). Displayed {displayCurrency} amounts above are approximate
              conversions.
            </p>
          </div>
        ) : null
      ) : (
        <div className="h-px w-full bg-[#0A0A0A]/10 mt-4" />
      )}
    </div>
  )
}

export default CartTotals
