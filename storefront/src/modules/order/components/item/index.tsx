import { HttpTypes } from "@medusajs/types"
import { Table, Text } from "@medusajs/ui"

import LineItemMeasurements from "@modules/common/components/line-item-measurements"
import LineItemOptions from "@modules/common/components/line-item-options"
import LineItemPrice from "@modules/common/components/line-item-price"
import LineItemUnitPrice from "@modules/common/components/line-item-unit-price"
import Thumbnail from "@modules/products/components/thumbnail"

type ItemProps = {
  item: HttpTypes.StoreCartLineItem | HttpTypes.StoreOrderLineItem
  currencyCode: string
}

const Item = ({ item, currencyCode }: ItemProps) => {
  return (
    <Table.Row
      className="w-full !bg-transparent hover:!bg-transparent active:!bg-transparent focus:!bg-transparent transition-none border-b border-[#0A0A0A]/10"
      data-testid="product-row"
    >
      <Table.Cell className="!pl-0 py-4 pr-4 w-24 align-top">
        <div className="flex w-16">
          <Thumbnail thumbnail={item.thumbnail} size="portrait" />
        </div>
      </Table.Cell>

      <Table.Cell className="text-left py-4 align-top">
        <Text
          className="font-display text-lg text-[#0A0A0A]"
          data-testid="product-name"
        >
          {item.product_title || item.title}
        </Text>
        <LineItemOptions variant={item.variant} data-testid="product-variant" />
        <LineItemMeasurements
          metadata={item.metadata as Record<string, unknown> | undefined}
          compact
        />
      </Table.Cell>

      <Table.Cell className="!pr-0 py-4 align-top whitespace-nowrap">
        <span className="!pr-0 flex flex-col items-end h-full justify-start">
          <span className="flex items-baseline justify-end gap-x-1.5 whitespace-nowrap">
            <span className="font-sans text-xs font-normal leading-[1.35] text-[#0A0A0A]/60 whitespace-nowrap">
              <span data-testid="product-quantity">{item.quantity}</span> x
            </span>
            <LineItemUnitPrice
              item={item}
              style="tight"
              currencyCode={currencyCode}
              forceAED
            />
          </span>

          <LineItemPrice
            item={item}
            style="tight"
            currencyCode={currencyCode}
            forceAED
          />
        </span>
      </Table.Cell>
    </Table.Row>
  )
}

export default Item
