"use client"

import { Table, clx } from "@medusajs/ui"
import { updateLineItem } from "@lib/data/cart"
import { HttpTypes } from "@medusajs/types"
import CartItemSelect from "@modules/cart/components/cart-item-select"
import ErrorMessage from "@modules/checkout/components/error-message"
import DeleteButton from "@modules/common/components/delete-button"
import LineItemMeasurements from "@modules/common/components/line-item-measurements"
import LineItemOptions from "@modules/common/components/line-item-options"
import LineItemPrice from "@modules/common/components/line-item-price"
import LineItemUnitPrice from "@modules/common/components/line-item-unit-price"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Spinner from "@modules/common/icons/spinner"
import Thumbnail from "@modules/products/components/thumbnail"
import { useState } from "react"

type ItemProps = {
  item: HttpTypes.StoreCartLineItem
  type?: "full" | "preview"
  currencyCode: string
}

const Item = ({ item, type = "full", currencyCode }: ItemProps) => {
  const [updating, setUpdating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const changeQuantity = async (quantity: number) => {
    setError(null)
    setUpdating(true)

    await updateLineItem({
      lineId: item.id,
      quantity,
    })
      .catch((err) => {
        setError(err.message)
      })
      .finally(() => {
        setUpdating(false)
      })
  }

  const maxQtyFromInventory = 10
  const maxQuantity = item.variant?.manage_inventory ? 10 : maxQtyFromInventory

  const fullCellAlignClass =
    "align-top pt-[58px] sm:pt-[72px] md:pt-[78px] pb-5"

  return (
    <Table.Row
      className="w-full !bg-transparent hover:!bg-transparent active:!bg-transparent focus:!bg-transparent transition-none border-b border-[#0A0A0A]/10"
      data-testid="product-row"
    >
      <Table.Cell
        className={clx("!pl-0 py-5", {
          "pr-4 w-24 align-top": type === "preview",
          "w-[122px] sm:w-[156px] md:w-[164px] pr-4 sm:pr-6 align-middle":
            type === "full",
        })}
      >
        <LocalizedClientLink
          href={`/products/${item.product_handle}`}
          className={clx("flex shrink-0", {
            "w-16": type === "preview",
            "w-[106px] sm:w-[132px] md:w-[140px]": type === "full",
          })}
        >
          <Thumbnail
            thumbnail={item.thumbnail}
            images={item.variant?.product?.images}
            size="portrait"
            imageSizes={
              type === "full" ? "(max-width: 640px) 112px, 168px" : "64px"
            }
            alt={item.product_title || item.title || "ILLUSION Eveningwear"}
          />
        </LocalizedClientLink>
      </Table.Cell>

      <Table.Cell
        className={clx("text-left pr-4", {
          "py-5 align-top": type === "preview",
          [fullCellAlignClass]: type === "full",
        })}
      >
        <div
          className={clx({
            "m-0 p-0": type === "preview",
            "min-h-[36px] flex items-center": type === "full",
          })}
        >
          <p
            className={clx(
              "font-normal tracking-[0.04em] text-[#111111] m-0 p-0",
              type === "preview"
                ? "font-sans text-xs leading-[1.35]"
                : "font-display text-[12.5px] md:text-[13px] leading-snug"
            )}
            data-testid="product-title"
          >
            {item.product_title || item.title}
          </p>
        </div>
        <div className="mt-0.5 [&_p]:!text-[11px] [&_p]:!text-[#767676] [&_p]:!leading-snug">
          <LineItemOptions
            variant={item.variant}
            data-testid="product-variant"
          />
        </div>
        <LineItemMeasurements
          metadata={item.metadata as Record<string, unknown> | undefined}
          compact={type === "preview"}
        />
      </Table.Cell>

      {type === "full" && (
        <Table.Cell className={fullCellAlignClass}>
          <div className="h-[36px] flex items-center gap-2 w-28">
            <DeleteButton
              id={item.id}
              className="h-[36px] flex items-center justify-center m-0 p-0 [&_button]:h-[36px] [&_button]:flex [&_button]:items-center [&_button]:justify-center [&_button]:m-0 [&_button]:p-0 [&_span:empty]:hidden"
              data-testid="product-delete-button"
            />
            <CartItemSelect
              value={item.quantity}
              onChange={(value) => changeQuantity(parseInt(value.target.value))}
              className="w-14 !h-[36px] !p-0 [&_select]:!h-[36px] [&_select]:!w-full [&_select]:!py-0 [&_select]:!pl-3.5 [&_select]:!pr-6"
              data-testid="product-select-button"
            >
              {Array.from(
                {
                  length: Math.min(maxQuantity, 10),
                },
                (_, i) => (
                  <option value={i + 1} key={i}>
                    {i + 1}
                  </option>
                )
              )}
            </CartItemSelect>
            {updating && <Spinner />}
          </div>
          <ErrorMessage error={error} data-testid="product-error-message" />
        </Table.Cell>
      )}

      {type === "full" && (
        <Table.Cell
          className={clx("hidden small:table-cell text-right", fullCellAlignClass)}
        >
          <div className="h-[36px] flex items-center justify-end">
            <LineItemUnitPrice
              item={item}
              style="tight"
              currencyCode={currencyCode}
            />
          </div>
        </Table.Cell>
      )}

      <Table.Cell
        className={clx("!pr-0 text-right", {
          "py-5 align-top whitespace-nowrap": type === "preview",
          [fullCellAlignClass]: type === "full",
        })}
      >
        <div
          className={clx("!pr-0", {
            "flex flex-col items-end justify-start m-0 p-0":
              type === "preview",
            "h-[36px] flex items-center justify-end": type === "full",
          })}
        >
          {type === "preview" && (
            <div
              className="flex items-baseline justify-end gap-x-1.5 whitespace-nowrap m-0 p-0"
              data-testid="product-unit-price-row"
            >
              <span
                className="font-sans text-xs font-normal leading-[1.35] text-[#0A0A0A]/60 whitespace-nowrap m-0 p-0"
                data-testid="product-quantity-prefix"
              >
                {item.quantity} x
              </span>
              <LineItemUnitPrice
                item={item}
                style="tight"
                currencyCode={currencyCode}
              />
            </div>
          )}
          <div
            className={clx({
              "mt-0.5 whitespace-nowrap": type === "preview",
            })}
          >
            <LineItemPrice
              item={item}
              style="tight"
              currencyCode={currencyCode}
            />
          </div>
        </div>
      </Table.Cell>
    </Table.Row>
  )
}

export default Item
