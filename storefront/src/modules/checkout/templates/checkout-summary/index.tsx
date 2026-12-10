import ItemsPreviewTemplate from "@modules/cart/templates/preview"
import CartTotals from "@modules/common/components/cart-totals"
import Divider from "@modules/common/components/divider"

const CheckoutSummary = ({ cart }: { cart: any }) => {
  return (
    <div className="sticky top-24 flex flex-col-reverse small:flex-col gap-y-8 py-8 small:py-0">
      <div className="w-full bg-[#FAF9F6] border border-[#0A0A0A]/10 p-6 small:p-8 flex flex-col">
        <Divider className="my-6 small:hidden" />
        <h2 className="font-display text-xl text-[#0A0A0A]">
          Your Selection
        </h2>
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#0A0A0A]/55 mt-1">
          WORLDWIDE DHL EXPRESS
        </p>
        <Divider className="my-6" />
        <ItemsPreviewTemplate cart={cart} />
        <Divider className="my-6" />
        <CartTotals totals={cart} showAedSettlement />
      </div>
    </div>
  )
}

export default CheckoutSummary
