import { getIllusionOrderNumber } from "@lib/util/illusion-order-number"
import { HttpTypes } from "@medusajs/types"
import { Text } from "@medusajs/ui"
import Divider from "@modules/common/components/divider"

type OrderDetailsProps = {
  order: HttpTypes.StoreOrder
  showStatus?: boolean
}

const OrderDetails = ({ order, showStatus }: OrderDetailsProps) => {
  const formatStatus = (str: string) => {
    const formatted = str.split("_").join(" ")

    return formatted.slice(0, 1).toUpperCase() + formatted.slice(1)
  }

  const illusionOrderNumber = getIllusionOrderNumber(order as any)

  return (
    <div>
      <Text className="text-[#0A0A0A] [&_a]:!no-underline [&_a]:!text-inherit m-0 p-0">
        We have sent the order confirmation details to
        <span
          className="block mt-1 font-medium text-[#0A0A0A] break-all no-underline"
          data-testid="order-email"
        >
          {order.email}
        </span>
      </Text>

      <Divider
        className="!my-5 !border-[#E5E5E5]"
        data-testid="order-separator-2"
      />

      <Text className="text-[#0A0A0A] [&_a]:!no-underline [&_a]:!text-inherit m-0 p-0">
        Order Number:{" "}
        <span className="no-underline" data-testid="order-id">
          {illusionOrderNumber}
        </span>
      </Text>
      <Text className="mt-1.5 text-[#0A0A0A] mb-0 p-0">
        Order date:{" "}
        <span data-testid="order-date">
          {new Date(order.created_at).toDateString()}
        </span>
      </Text>

      {showStatus && (
        <div className="flex flex-wrap items-center text-compact-small gap-x-4 gap-y-1 mt-4">
          <Text>
            Order status:{" "}
            <span className="text-ui-fg-subtle" data-testid="order-status">
              {formatStatus(order.fulfillment_status)}
            </span>
          </Text>
          <Text>
            Payment status:{" "}
            <span
              className="text-ui-fg-subtle"
              data-testid="order-payment-status"
            >
              {formatStatus(order.payment_status)}
            </span>
          </Text>
        </div>
      )}
    </div>
  )
}

export default OrderDetails
