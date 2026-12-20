"use client"

import { useDisplayCurrency } from "@lib/context/display-currency-context"
import { HttpTypes } from "@medusajs/types"
import { clx } from "@medusajs/ui"

type LineItemUnitPriceProps = {
  item: HttpTypes.StoreCartLineItem | HttpTypes.StoreOrderLineItem
  style?: "default" | "tight"
  currencyCode: string
  forceAED?: boolean
}

const LineItemUnitPrice = ({
  item,
  style = "default",
  forceAED = false,
}: LineItemUnitPriceProps) => {
  const { formatPrice, formatAED } = useDisplayCurrency()
  const total = item.total ?? 0
  const originalTotal = item.original_total ?? 0
  const qty = Math.max(1, item.quantity || 1)
  const hasReducedPrice = total < originalTotal && originalTotal > 0

  const percentage_diff =
    originalTotal > 0
      ? Math.round(((originalTotal - total) / originalTotal) * 100)
      : 0

  const formatAmt = (amt: number) =>
    forceAED ? formatAED(amt) : formatPrice(amt)

  if (style === "tight") {
    return (
      <span className="inline-flex items-baseline justify-end gap-x-1.5 text-right text-[#0A0A0A]/65 whitespace-nowrap m-0 p-0">
        {hasReducedPrice && (
          <span
            className="font-sans line-through text-xs leading-[1.35] text-[#0A0A0A]/45 m-0 p-0"
            data-testid="product-unit-original-price"
          >
            {formatAmt(originalTotal / qty)}
          </span>
        )}
        <span
          className={clx(
            "font-sans text-xs leading-[1.35] tracking-[0.04em] m-0 p-0",
            {
              "font-medium text-[#0A0A0A]": hasReducedPrice,
              "font-normal": !hasReducedPrice,
            }
          )}
          data-testid="product-unit-price"
        >
          {formatAmt(total / qty)}
        </span>
      </span>
    )
  }

  return (
    <div className="flex flex-col items-end text-right text-[#0A0A0A]/65">
      {hasReducedPrice && (
        <>
          <p className="m-0 leading-[1.35]">
            <span className="text-[#0A0A0A]/50">Original: </span>
            <span
              className="line-through text-xs leading-[1.35]"
              data-testid="product-unit-original-price"
            >
              {formatAmt(originalTotal / qty)}
            </span>
          </p>
          <span className="text-xs leading-[1.35] text-[#0A0A0A]">
            -{percentage_diff}%
          </span>
        </>
      )}
      <span
        className={clx("text-xs leading-[1.35] tracking-[0.04em] block", {
          "font-medium text-[#0A0A0A]": hasReducedPrice,
        })}
        data-testid="product-unit-price"
      >
        {formatAmt(total / qty)}
      </span>
    </div>
  )
}

export default LineItemUnitPrice
