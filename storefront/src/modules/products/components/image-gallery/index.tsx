"use client"

import { HttpTypes } from "@medusajs/types"
import PlaceholderImage from "@modules/common/icons/placeholder-image"
import Image from "next/image"
import React, { useEffect, useRef } from "react"

type ImageGalleryProps = {
  images: HttpTypes.StoreProductImage[]
  productTitle?: string
}

const ImageGallery = ({
  images,
  productTitle = "ILLUSION Eveningwear",
}: ImageGalleryProps) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const validImages = (images || []).filter((img) => Boolean(img?.url))

  // Reset gallery scroll position to top when navigating between products
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0
    }
  }, [productTitle, images])

  // Seamless desktop (>= 1024px) wheel & MacBook trackpad boundary handoff to window
  useEffect(() => {
    const el = scrollContainerRef.current
    if (!el) return

    const handleWheel = (e: WheelEvent) => {
      if (window.innerWidth < 1024) return
      if (e.ctrlKey || e.metaKey) return

      const deltaPx =
        e.deltaMode === 1
          ? e.deltaY * 16.67
          : e.deltaMode === 2
          ? e.deltaY * window.innerHeight
          : e.deltaY

      if (deltaPx === 0) return

      const maxScroll = el.scrollHeight - el.clientHeight

      if (maxScroll <= 1) {
        if (e.cancelable) e.preventDefault()
        window.scrollBy({ top: deltaPx, behavior: "auto" })
        return
      }

      const currentTop = el.scrollTop

      if (deltaPx > 0) {
        const remainingDown = maxScroll - currentTop
        if (remainingDown <= 1) {
          if (e.cancelable) e.preventDefault()
          window.scrollBy({ top: deltaPx, behavior: "auto" })
        } else if (deltaPx > remainingDown) {
          if (e.cancelable) e.preventDefault()
          el.scrollTop = maxScroll
          window.scrollBy({
            top: deltaPx - remainingDown,
            behavior: "auto",
          })
        }
      } else if (deltaPx < 0) {
        if (currentTop <= 1) {
          if (e.cancelable) e.preventDefault()
          window.scrollBy({ top: deltaPx, behavior: "auto" })
        } else if (Math.abs(deltaPx) > currentTop) {
          if (e.cancelable) e.preventDefault()
          el.scrollTop = 0
          window.scrollBy({
            top: deltaPx + currentTop,
            behavior: "auto",
          })
        }
      }
    }

    el.addEventListener("wheel", handleWheel, { passive: false })
    return () => {
      el.removeEventListener("wheel", handleWheel)
    }
  }, [validImages.length])

  if (validImages.length === 0) {
    return (
      <div className="w-full aspect-[4/5] bg-[#F7F7F5] flex flex-col items-center justify-center text-[#0A0A0A]/35 cursor-default">
        <PlaceholderImage size={32} />
        <span className="mt-3 text-[11px] uppercase tracking-[0.18em]">
          Editorial Imagery Pending
        </span>
      </div>
    )
  }

  return (
    <div
      ref={scrollContainerRef}
      {...(validImages.length > 1 ? { "data-lenis-prevent-wheel": true } : {})}
      data-testid="product-image-scroll-container"
      className="w-full lg:h-[calc(100vh-140px)] lg:overflow-y-auto overscroll-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
    >
      <div className="flex flex-col w-full divide-y divide-[#E5E5E5]">
        {validImages.map((image, index) => (
          <div
            key={image.id || index}
            id={image.id}
            className="relative aspect-[4/5] w-full overflow-hidden bg-[#F7F7F5] cursor-default select-none"
          >
            <Image
              src={image.url}
              priority={index <= 1}
              quality={90}
              alt={`${productTitle} — Editorial View ${index + 1}`}
              fill
              draggable={false}
              sizes="(max-width: 1024px) 100vw, 60vw"
              className="object-cover object-top cursor-default"
            />
          </div>
        ))}
      </div>
    </div>
  )
}

export default ImageGallery
