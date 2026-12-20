import { Heading } from "@medusajs/ui"
import { cookies as nextCookies } from "next/headers"

import { resolveOrderCustomerFirstName } from "@lib/util/illusion-order-number"
import CartTotals from "@modules/common/components/cart-totals"
import Divider from "@modules/common/components/divider"
import Items from "@modules/order/components/items"
import OnboardingCta from "@modules/order/components/onboarding-cta"
import OrderDetails from "@modules/order/components/order-details"
import PaymentDetails from "@modules/order/components/payment-details"
import ShippingDetails from "@modules/order/components/shipping-details"
import { HttpTypes } from "@medusajs/types"

type OrderCompletedTemplateProps = {
  order: HttpTypes.StoreOrder
}

export default async function OrderCompletedTemplate({
  order,
}: OrderCompletedTemplateProps) {
  const cookies = await nextCookies()

  const isOnboarding = cookies.get("_medusa_onboarding")?.value === "true"
  const firstName = resolveOrderCustomerFirstName(order as any)
  const greeting = firstName ? `Thank you, ${firstName}!` : "Thank you!"

  return (
    <div className="py-6 min-h-[calc(100vh-64px)]">
      <div className="content-container flex flex-col justify-center items-center gap-y-10 max-w-4xl h-full w-full">
        {isOnboarding && <OnboardingCta orderId={order.id} />}
        <div
          className="flex flex-col max-w-4xl h-full bg-white w-full py-10"
          data-testid="order-complete-container"
        >
          <div>
            <Heading
              level="h1"
              className="font-display text-3xl font-light text-[#0A0A0A] p-0 my-0 mr-0 -ml-[1.5px]"
            >
              {greeting}
            </Heading>
            <p className="text-sm sm:text-base font-normal text-[#767676] mt-2.5 mb-0 mx-0 p-0">
              Your order has been received.
            </p>
          </div>

          <Divider
            className="!my-5 !border-[#E5E5E5]"
            data-testid="order-separator-1"
          />

          <OrderDetails order={order} />

          <Divider
            className="!my-5 !border-[#E5E5E5]"
            data-testid="order-separator-3"
          />

          <Heading
            level="h2"
            className="flex flex-row font-display text-3xl font-light text-[#0A0A0A] mb-4"
          >
            Summary
          </Heading>
          <div className="flex flex-col gap-4">
            <Items order={order} />
            <CartTotals totals={order} isOrderConfirmation />
            <ShippingDetails order={order} />
            <PaymentDetails order={order} />
          </div>
        </div>
      </div>
    </div>
  )
}
