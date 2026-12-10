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
    discount_subtotal?: number | null
  }
  isCheckout?: boolean
}

const CartTotals: React.FC<CartTotalsProps> = ({
  totals,
  isCheckout = false,
}) => {
  const { displayCurrency, formatPrice } = useDisplayCurrency()
  const {
    total,
    tax_total,
    item_subtotal,
    shipping_subtotal,
    discount_subtotal,
  } = totals

  const safeTotal = total ?? 0
  const safeSubtotal = item_subtotal ?? 0
  const safeShipping = shipping_subtotal ?? 0
  const safeDiscount = discount_subtotal ?? 0
  const safeTax = tax_total ?? 0

  return (
    <div>
      <div className="flex flex-col gap-y-2.5 text-xs text-[#0A0A0A]/70">
        <div className="flex items-center justify-between">
          <span>Subtotal (excl. shipping &amp; taxes)</span>
          <span data-testid="cart-subtotal" data-value={safeSubtotal}>
            {formatPrice(safeSubtotal)}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span>DHL Express Shipping</span>
          <span data-testid="cart-shipping" data-value={safeShipping}>
            {safeShipping === 0 ? formatPrice(0) : formatPrice(safeShipping)}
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
              - {formatPrice(safeDiscount)}
            </span>
          </div>
        )}
        <div className="flex justify-between">
          <span className="flex gap-x-1 items-center">Taxes</span>
          <span data-testid="cart-taxes" data-value={safeTax}>
            {safeTax === 0 ? formatPrice(0) : formatPrice(safeTax)}
          </span>
        </div>
      </div>

      <div className="h-px w-full bg-[#0A0A0A]/10 my-4" />

      <div className="flex items-baseline justify-between text-[#0A0A0A]">
        <span className="text-xs uppercase tracking-[0.2em]">
          Total ({displayCurrency})
        </span>
        <span
          className="font-display text-2xl text-[#0A0A0A]"
          data-testid="cart-total"
          data-value={safeTotal}
        >
          {formatPrice(safeTotal)}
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
