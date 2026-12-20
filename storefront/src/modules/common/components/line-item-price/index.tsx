"use client"

import { useDisplayCurrency } from "@lib/context/display-currency-context"
import { getPercentageDiff } from "@lib/util/get-percentage-diff"
import { HttpTypes } from "@medusajs/types"
import { clx } from "@medusajs/ui"

type LineItemPriceProps = {
  item: HttpTypes.StoreCartLineItem | HttpTypes.StoreOrderLineItem
  style?: "default" | "tight"
  currencyCode: string
  forceAED?: boolean
}

const LineItemPrice = ({
  item,
  style = "default",
  forceAED = false,
}: LineItemPriceProps) => {
  const { formatPrice, formatAED } = useDisplayCurrency()
  const { total, original_total } = item
  const originalPrice = original_total ?? 0
  const currentPrice = total ?? 0
  const hasReducedPrice = currentPrice < originalPrice

  const formatAmt = (amt: number) =>
    forceAED ? formatAED(amt) : formatPrice(amt)

  return (
    <div className="flex flex-col gap-x-2 text-[#0A0A0A]/80 items-end m-0 p-0">
      <div className="text-right m-0 p-0">
        {hasReducedPrice && (
          <>
            <p className="m-0 leading-[1.35]">
              {style === "default" && (
                <span className="text-[#0A0A0A]/50">Original: </span>
              )}
              <span
                className="line-through text-[#0A0A0A]/45 text-xs leading-[1.35] whitespace-nowrap"
                data-testid="product-original-price"
              >
                {formatAmt(originalPrice)}
              </span>
            </p>
            {style === "default" && (
              <span className="text-xs leading-[1.35] text-[#0A0A0A]">
                -{getPercentageDiff(originalPrice, currentPrice)}%
              </span>
            )}
          </>
        )}
        <span
          className={clx(
            "font-sans text-xs leading-[1.35] tracking-[0.06em] text-[#0A0A0A] block whitespace-nowrap m-0 p-0",
            {
              "font-medium": hasReducedPrice,
            }
          )}
          data-testid="product-price"
        >
          {formatAmt(currentPrice)}
        </span>
      </div>
    </div>
  )
}

export default LineItemPrice
