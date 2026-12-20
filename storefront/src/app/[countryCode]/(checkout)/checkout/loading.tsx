export default function CheckoutLoading() {
  return (
    <div
      className="grid grid-cols-1 small:grid-cols-[1fr_416px] content-container gap-x-40 py-12"
      data-testid="checkout-loading-skeleton"
    >
      <div className="w-full flex flex-col gap-y-8">
        <div className="pb-8 border-b border-[#E5E5E5]">
          <div className="h-6 w-44 bg-[#F2F2F2] mb-6" />
          <div className="grid grid-cols-2 gap-4">
            <div className="h-11 bg-[#F7F7F7]" />
            <div className="h-11 bg-[#F7F7F7]" />
            <div className="h-11 bg-[#F7F7F7]" />
            <div className="h-11 bg-[#F7F7F7]" />
            <div className="h-11 bg-[#F7F7F7]" />
            <div className="h-11 bg-[#F7F7F7]" />
          </div>
        </div>
        <div className="pb-8 border-b border-[#E5E5E5]">
          <div className="h-6 w-28 bg-[#F2F2F2]" />
        </div>
        <div>
          <div className="h-6 w-28 bg-[#F2F2F2]" />
        </div>
      </div>

      <div className="py-8 small:py-0">
        <div className="w-full bg-[#FAF9F6] border border-[#0A0A0A]/10 p-6 small:p-8 flex flex-col gap-y-5">
          <div className="h-6 w-36 bg-[#ECEAE4]" />
          <div className="h-px w-full bg-[#0A0A0A]/10" />
          <div className="h-24 w-full bg-[#F2EFE9]" />
          <div className="h-px w-full bg-[#0A0A0A]/10" />
          <div className="h-16 w-full bg-[#F2EFE9]" />
        </div>
      </div>
    </div>
  )
}
