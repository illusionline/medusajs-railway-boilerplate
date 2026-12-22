import { convertToLocale } from "@lib/util/money"
import { normalizeToStrictE164 } from "@lib/util/phone-countries"
import { HttpTypes } from "@medusajs/types"
import { Heading, Text } from "@medusajs/ui"

import Divider from "@modules/common/components/divider"

type ShippingDetailsProps = {
  order: HttpTypes.StoreOrder
}

const ShippingDetails = ({ order }: ShippingDetailsProps) => {
  const primaryShippingMethod =
    order.shipping_methods?.at(-1) || order.shipping_methods?.[0]

  return (
    <div>
      <Heading
        level="h2"
        className="flex flex-row font-display text-3xl font-light text-[#0A0A0A] my-6"
      >
        Delivery
      </Heading>
      <div className="grid grid-cols-1 gap-y-5 sm:grid-cols-3 sm:gap-x-6 w-full">
        <div
          className="flex flex-col min-w-0 break-words"
          data-testid="shipping-address-summary"
        >
          <Text className="txt-medium-plus !font-semibold !text-[#0A0A0A] mb-1">
            Shipping Address
          </Text>
          <Text className="txt-medium !font-normal text-ui-fg-subtle break-words">
            {order.shipping_address?.first_name}{" "}
            {order.shipping_address?.last_name}
          </Text>
          <Text className="txt-medium !font-normal text-ui-fg-subtle break-words">
            {[
              order.shipping_address?.address_1,
              order.shipping_address?.address_2,
            ]
              .filter(Boolean)
              .join(", ")}
          </Text>
          <Text className="txt-medium !font-normal text-ui-fg-subtle break-words">
            {[order.shipping_address?.postal_code, order.shipping_address?.city]
              .filter(Boolean)
              .join(", ")}
          </Text>
          <Text className="txt-medium !font-normal text-ui-fg-subtle">
            {order.shipping_address?.country_code?.toUpperCase()}
          </Text>
        </div>

        <div
          className="flex flex-col min-w-0 break-words [&_a]:!no-underline [&_a]:!text-inherit"
          data-testid="shipping-contact-summary"
        >
          <Text className="txt-medium-plus !font-semibold !text-[#0A0A0A] mb-1">
            Contact
          </Text>
          {order.shipping_address?.phone && (
            <Text className="txt-medium !font-normal text-ui-fg-subtle break-words no-underline text-inherit">
              {normalizeToStrictE164(
                order.shipping_address.phone,
                order.shipping_address.country_code
              ) || order.shipping_address.phone}
            </Text>
          )}
          <Text className="txt-medium !font-normal text-ui-fg-subtle break-all [overflow-wrap:anywhere] no-underline text-inherit">
            {order.email}
          </Text>
        </div>

        <div
          className="flex flex-col min-w-0 break-words"
          data-testid="shipping-method-summary"
        >
          <Text className="txt-medium-plus !font-semibold !text-[#0A0A0A] mb-1">
            Method
          </Text>
          {primaryShippingMethod && (
            <Text className="txt-medium !font-normal text-ui-fg-subtle break-words">
              {primaryShippingMethod.name} (
              {convertToLocale({
                amount:
                  primaryShippingMethod.total ??
                  primaryShippingMethod.amount ??
                  0,
                currency_code: order.currency_code,
              })}
              )
            </Text>
          )}
        </div>
      </div>
      <Divider className="mt-8" />
    </div>
  )
}

export default ShippingDetails
