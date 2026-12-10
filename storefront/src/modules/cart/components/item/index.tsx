"use client"

import { Table, Text, clx } from "@medusajs/ui"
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

  return (
    <Table.Row
      className="w-full bg-transparent border-b border-[#0A0A0A]/10 hover:bg-transparent"
      data-testid="product-row"
    >
      <Table.Cell
        className={clx("!pl-0 py-5", {
          "pr-4 w-24 align-top": type === "preview",
          "w-[104px] sm:w-[134px] md:w-[140px] pr-4 sm:pr-6 align-middle":
            type === "full",
        })}
      >
        <LocalizedClientLink
          href={`/products/${item.product_handle}`}
          className={clx("flex shrink-0", {
            "w-16": type === "preview",
            "w-[88px] sm:w-[110px] md:w-[116px]": type === "full",
          })}
        >
          <Thumbnail
            thumbnail={item.thumbnail}
            images={item.variant?.product?.images}
            size="portrait"
            imageSizes={
              type === "full" ? "(max-width: 640px) 96px, 140px" : "64px"
            }
            alt={item.product_title || item.title || "ILLUSION Eveningwear"}
          />
        </LocalizedClientLink>
      </Table.Cell>

      <Table.Cell
        className={clx("text-left py-5 pr-4", {
          "align-top": type === "preview",
          "align-middle": type === "full",
        })}
      >
        <p
          className="font-display text-[12.5px] md:text-[13px] font-normal tracking-[0.04em] leading-snug text-[#111111]"
          data-testid="product-title"
        >
          {item.product_title || item.title}
        </p>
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
        <Table.Cell className="py-5 align-middle">
          <div className="flex gap-2 items-center w-28">
            <DeleteButton id={item.id} data-testid="product-delete-button" />
            <CartItemSelect
              value={item.quantity}
              onChange={(value) => changeQuantity(parseInt(value.target.value))}
              className="w-14 h-10 p-4"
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
        <Table.Cell className="hidden small:table-cell py-5 align-middle text-right">
          <LineItemUnitPrice
            item={item}
            style="tight"
            currencyCode={currencyCode}
          />
        </Table.Cell>
      )}

      <Table.Cell
        className={clx("!pr-0 py-5 text-right", {
          "align-top": type === "preview",
          "align-middle": type === "full",
        })}
      >
        <div
          className={clx("!pr-0", {
            "flex flex-col items-end justify-start": type === "preview",
          })}
        >
          {type === "preview" && (
            <span className="flex gap-x-1 text-xs text-[#0A0A0A]/60">
              <Text className="text-[#0A0A0A]/60">{item.quantity}x </Text>
              <LineItemUnitPrice
                item={item}
                style="tight"
                currencyCode={currencyCode}
              />
            </span>
          )}
          <LineItemPrice
            item={item}
            style="tight"
            currencyCode={currencyCode}
          />
        </div>
      </Table.Cell>
    </Table.Row>
  )
}

export default Item
