"use client"

import { useRouter } from "next/navigation"
import { useEffect } from "react"

export default function CheckoutError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const router = useRouter()

  useEffect(() => {
    console.error("[Checkout Boundary]", error)
  }, [error])

  return (
    <div className="content-container py-20 flex flex-col items-center justify-center text-center max-w-md mx-auto">
      <h2 className="font-display text-xl text-[#0A0A0A] mb-2">
        Refreshing Your Checkout Session
      </h2>
      <p className="text-xs leading-relaxed text-[#555555] mb-6">
        Your shopping bag and address details remain saved. Click below to
        continue checkout.
      </p>
      <button
        type="button"
        onClick={() => {
          router.refresh()
          reset()
        }}
        className="h-12 px-8 bg-[#000000] text-white text-xs uppercase tracking-[0.22em] font-medium hover:bg-[#1A1A1A] transition-colors"
      >
        Continue Checkout
      </button>
    </div>
  )
}
