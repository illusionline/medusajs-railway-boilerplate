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
  const progressBarRef = useRef<HTMLDivElement>(null)
  const validImages = (images || []).filter((img) => Boolean(img?.url))
  const imageKey = validImages.map((img) => img.id || img.url).join("|")

  // Reset vertical & horizontal gallery scroll position when switching products or variants
  useEffect(() => {
    const el = scrollContainerRef.current
    if (el) {
      el.scrollTop = 0
      el.scrollLeft = 0
    }
    if (progressBarRef.current) {
      progressBarRef.current.style.transform = "translate3d(0%, 0, 0)"
    }
  }, [productTitle, imageKey])

  // 60/120fps passive rAF scroll interpolation for mobile (< 1024px) 2px bottom progress bar
  useEffect(() => {
    const el = scrollContainerRef.current
    if (!el) return

    let rafId: number | null = null

    const syncProgress = () => {
      rafId = null
      if (!el) return

      if (window.innerWidth >= 1024) {
        if (el.scrollLeft !== 0) {
          el.scrollLeft = 0
        }
        if (progressBarRef.current) {
          progressBarRef.current.style.transform = "translate3d(0%, 0, 0)"
        }
        return
      }

      const bar = progressBarRef.current
      if (!bar || validImages.length <= 1) return

      const width = el.clientWidth
      if (width <= 0) return

      const maxIndex = validImages.length - 1
      const ratio = Math.min(Math.max(el.scrollLeft / width, 0), maxIndex)
      bar.style.transform = `translate3d(${ratio * 100}%, 0, 0)`
    }

    const handleScrollOrResize = () => {
      if (rafId !== null) return
      rafId = window.requestAnimationFrame(syncProgress)
    }

    syncProgress()
    el.addEventListener("scroll", handleScrollOrResize, { passive: true })
    window.addEventListener("resize", handleScrollOrResize, { passive: true })

    return () => {
      el.removeEventListener("scroll", handleScrollOrResize)
      window.removeEventListener("resize", handleScrollOrResize)
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
      }
    }
  }, [validImages.length, imageKey])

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
      <div className="w-full aspect-[4/5] bg-[#F7F7F5] border-b lg:border-b-0 border-[#E5E5E5] flex flex-col items-center justify-center text-[#0A0A0A]/35 cursor-default">
        <PlaceholderImage size={32} />
        <span className="mt-3 text-[11px] uppercase tracking-[0.18em]">
          Editorial Imagery Pending
        </span>
      </div>
    )
  }

  return (
    <div className="relative w-full">
      {/* Single responsive DOM tree:
          - Mobile (< 1024px): full-bleed 100% width 4:5 horizontal CSS scroll-snap track
          - Desktop (lg: >= 1024px): exact sticky vertical editorial stack with independent wheel handoff */}
      <div
        ref={scrollContainerRef}
        data-testid="product-image-scroll-container"
        className="flex flex-row w-full overflow-x-auto overflow-y-hidden snap-x snap-mandatory overscroll-x-contain lg:block lg:h-[calc(100vh-140px)] lg:overflow-y-auto lg:overflow-x-hidden lg:snap-none lg:overscroll-y-auto lg:divide-y lg:divide-[#E5E5E5] no-scrollbar [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
      >
        {validImages.map((image, index) => {
          const isFirstImage = index === 0

          return (
            <div
              key={image.id || index}
              id={image.id}
              className="w-full min-w-full shrink-0 snap-center snap-always lg:min-w-0 lg:snap-align-none lg:snap-normal relative aspect-[4/5] bg-[#F7F7F7] lg:bg-[#F7F7F5] overflow-hidden cursor-default select-none"
            >
              <Image
                src={image.url}
                priority={isFirstImage}
                loading={isFirstImage ? "eager" : "lazy"}
                fetchPriority={isFirstImage ? "high" : undefined}
                quality={90}
                alt={`${productTitle} — Editorial View ${index + 1}`}
                fill
                draggable={false}
                sizes="(max-width: 1023px) 100vw, 55vw"
                className="object-cover object-top cursor-default"
              />
            </div>
          )
        })}
      </div>

      {/* Razor-thin 2px full-width bottom progress bar (Mobile < 1024px ONLY, multi-image products ONLY; NO text counter, NO dots) */}
      {validImages.length > 1 ? (
        <div
          className="w-full h-[2px] bg-black/15 relative overflow-hidden lg:hidden"
          data-testid="pdp-mobile-gallery-progress"
          aria-hidden="true"
        >
          <div
            ref={progressBarRef}
            data-testid="pdp-mobile-gallery-progress-bar"
            className="h-full bg-[#111111] will-change-transform"
            style={{
              width: `${100 / validImages.length}%`,
              transform: "translate3d(0%, 0, 0)",
            }}
          />
        </div>
      ) : (
        <div className="w-full h-px bg-[#E5E5E5] lg:hidden" aria-hidden="true" />
      )}
    </div>
  )
}

export default ImageGallery
