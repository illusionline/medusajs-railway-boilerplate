import ItemsTemplate from "./items"
import Summary from "./summary"
import EmptyCartMessage from "../components/empty-cart-message"
import PaymentMethodBadges from "../components/payment-method-badges"
import { HttpTypes } from "@medusajs/types"

const CartTemplate = ({
  cart,
}: {
  cart: HttpTypes.StoreCart | null
  customer?: HttpTypes.StoreCustomer | null
}) => {
  return (
    <div className="pt-[60px] pb-12 small:pt-[60px] small:pb-20 bg-[#FAF9F6]">
      <div className="content-container" data-testid="cart-container">
        {cart?.items?.length ? (
          <div className="grid grid-cols-1 small:grid-cols-[1fr_360px] lg:grid-cols-[1fr_380px] gap-x-12 lg:gap-x-16 large:gap-x-28 gap-y-12 items-start">
            <div className="flex flex-col py-2 gap-y-6">
              <ItemsTemplate cart={cart} />
            </div>
            {cart && cart.region && (
              <div
                className="w-full flex flex-col self-start small:sticky small:top-[200px] lg:sticky lg:top-[200px]"
                data-testid="cart-summary-sticky"
              >
                <div className="border border-[#0A0A0A]/10 bg-[#FAF9F6] p-6 small:p-8">
                  <Summary cart={cart as any} />
                </div>
                <PaymentMethodBadges />
              </div>
            )}
          </div>
        ) : (
          <div>
            <EmptyCartMessage />
          </div>
        )}
      </div>
    </div>
  )
}

export default CartTemplate
