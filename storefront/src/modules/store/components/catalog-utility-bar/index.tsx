"use client"

import { clx } from "@medusajs/ui"
import {
  AvailabilityFilterValue,
  CATALOG_AVAILABILITY_OPTIONS,
  CATALOG_CAPSULE_OPTIONS,
  CATALOG_PRICE_OPTIONS,
  CATALOG_SIZE_OPTIONS,
  CATALOG_SORT_OPTIONS,
  CatalogSortOption,
  PriceFilterValue,
  parseCatalogRefinements,
} from "@modules/store/config/catalog-editorial"
import { AnimatePresence, motion } from "framer-motion"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import React, { useCallback, useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"

type CatalogUtilityBarProps = {
  sortBy: CatalogSortOption
  collections?: { id: string; handle: string; title: string }[]
  showCapsuleSection?: boolean
  "data-testid"?: string
}

export default function CatalogUtilityBar({
  sortBy,
  collections = [],
  showCapsuleSection = true,
  "data-testid": dataTestId,
}: CatalogUtilityBarProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const [mounted, setMounted] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)
  const [sortOpen, setSortOpen] = useState(false)

  const sortMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setMounted(true)
  }, [])

  // Close sort dropdown on outside click or Escape
  useEffect(() => {
    if (!sortOpen) return

    const handlePointerDown = (e: MouseEvent) => {
      if (
        sortMenuRef.current &&
        !sortMenuRef.current.contains(e.target as Node)
      ) {
        setSortOpen(false)
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSortOpen(false)
      }
    }

    document.addEventListener("mousedown", handlePointerDown)
    window.addEventListener("keydown", handleKeyDown)
    return () => {
      document.removeEventListener("mousedown", handlePointerDown)
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [sortOpen])

  // Lock body scroll & handle Escape when Filter drawer is open
  useEffect(() => {
    if (!filterOpen) return

    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setFilterOpen(false)
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [filterOpen])

  const {
    selectedSizes,
    availability,
    price,
    capsule,
    activeFilterCount,
  } = parseCatalogRefinements({
    sizes: searchParams.get("sizes"),
    availability: searchParams.get("availability"),
    price: searchParams.get("price"),
    capsule: searchParams.get("capsule"),
  })

  const pushUpdatedParams = useCallback(
    (updater: (params: URLSearchParams) => void) => {
      const params = new URLSearchParams(searchParams.toString())
      updater(params)
      // Reset pagination to page 1 whenever sort or filter changes
      params.delete("page")
      const qs = params.toString()
      router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
    },
    [pathname, router, searchParams]
  )

  const handleSortSelect = (nextSort: CatalogSortOption) => {
    setSortOpen(false)
    pushUpdatedParams((params) => {
      params.set("sortBy", nextSort)
      params.delete("sort")
    })
  }

  const handleToggleSize = (sizeValue: string) => {
    pushUpdatedParams((params) => {
      const next = selectedSizes.includes(sizeValue)
        ? selectedSizes.filter((s) => s !== sizeValue)
        : [...selectedSizes, sizeValue]

      if (next.length > 0) {
        params.set("sizes", next.join(","))
      } else {
        params.delete("sizes")
      }
    })
  }

  const handleToggleAvailability = (val: AvailabilityFilterValue) => {
    pushUpdatedParams((params) => {
      if (availability === val) {
        params.delete("availability")
      } else {
        params.set("availability", val)
      }
    })
  }

  const handleTogglePrice = (val: PriceFilterValue) => {
    pushUpdatedParams((params) => {
      if (price === val) {
        params.delete("price")
      } else {
        params.set("price", val)
      }
    })
  }

  const handleToggleCapsule = (val: string) => {
    pushUpdatedParams((params) => {
      if (capsule === val) {
        params.delete("capsule")
      } else {
        params.set("capsule", val)
      }
    })
  }

  const handleClearAllFilters = () => {
    pushUpdatedParams((params) => {
      params.delete("sizes")
      params.delete("availability")
      params.delete("price")
      params.delete("capsule")
    })
  }

  const sortOptions = Array.isArray(CATALOG_SORT_OPTIONS)
    ? CATALOG_SORT_OPTIONS
    : []
  const sizeOptions = Array.isArray(CATALOG_SIZE_OPTIONS)
    ? CATALOG_SIZE_OPTIONS
    : []
  const availabilityOptions = Array.isArray(CATALOG_AVAILABILITY_OPTIONS)
    ? CATALOG_AVAILABILITY_OPTIONS
    : []
  const priceOptions = Array.isArray(CATALOG_PRICE_OPTIONS)
    ? CATALOG_PRICE_OPTIONS
    : []
  const baseCapsuleOptions = Array.isArray(CATALOG_CAPSULE_OPTIONS)
    ? CATALOG_CAPSULE_OPTIONS
    : []

  // Merge any live Medusa collections (avoiding duplicate handles)
  const seenCapsules = new Set(baseCapsuleOptions.map((c) => c.value))
  const extraCollectionOptions = (Array.isArray(collections) ? collections : [])
    .filter((c) => c?.handle && !seenCapsules.has(c.handle.toLowerCase()))
    .map((c) => ({
      value: c.handle.toLowerCase(),
      label: c.title,
    }))
  const allCapsuleOptions = [...baseCapsuleOptions, ...extraCollectionOptions]

  return (
    <>
      {/* Full-Width Hairline Utility Bar — FILTER + and SORT ▾ Grouped on Left, Zero Column Toggle */}
      <div
        className="w-full border-t border-b border-[#EAEAEA] bg-white h-[46px] px-4 flex items-center justify-between"
        data-testid={dataTestId || "catalog-utility-bar"}
      >
        <div className="flex items-center gap-5 h-full">
          {/* 1) FILTER + Trigger */}
          <button
            type="button"
            onClick={() => {
              setSortOpen(false)
              setFilterOpen(true)
            }}
            aria-expanded={filterOpen}
            aria-haspopup="dialog"
            data-testid="catalog-filter-button"
            className="text-[11px] uppercase tracking-[0.14em] text-[#111111] hover:opacity-65 transition-opacity flex items-center gap-1.5 h-full focus:outline-none whitespace-nowrap"
          >
            <span>
              {activeFilterCount > 0
                ? `FILTER (${activeFilterCount})`
                : "FILTER"}
            </span>
            <span aria-hidden="true" className="text-[12px] leading-none">
              +
            </span>
          </button>

          {/* Hairline Vertical Divider */}
          <span className="h-4 w-px bg-[#E5E5E5]" aria-hidden="true" />

          {/* 2) SORT ▾ Dropdown Trigger */}
          <div ref={sortMenuRef} className="relative h-full flex items-center">
            <button
              type="button"
              onClick={() => setSortOpen((prev) => !prev)}
              aria-expanded={sortOpen}
              aria-haspopup="listbox"
              data-testid="catalog-sort-button"
              className="text-[11px] uppercase tracking-[0.14em] text-[#111111] hover:opacity-65 transition-opacity flex items-center gap-1.5 h-full focus:outline-none whitespace-nowrap"
            >
              <span>SORT</span>
              <span
                aria-hidden="true"
                className={clx(
                  "text-[10px] leading-none transition-transform duration-150",
                  sortOpen && "rotate-180"
                )}
              >
                ▾
              </span>
            </button>

            {sortOpen && (
              <div
                role="listbox"
                aria-label="Sort products"
                data-testid="sort-by-popover"
                className="absolute left-0 top-full mt-px min-w-[215px] border border-black/15 bg-white z-30 py-1.5 shadow-[0_12px_30px_rgba(0,0,0,0.08)] rounded-none"
              >
                {sortOptions.map((option) => {
                  const isSelected = sortBy === option.value
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => handleSortSelect(option.value)}
                      data-testid="radio-label"
                      className={clx(
                        "w-full px-4 py-2.5 text-left text-[11px] uppercase tracking-[0.12em] flex items-center justify-between transition-colors rounded-none",
                        isSelected
                          ? "bg-[#F7F7F5] text-[#0A0A0A] font-medium"
                          : "text-[#4A4A4A] hover:bg-[#FAFAFA] hover:text-[#0A0A0A]"
                      )}
                    >
                      <span>{option.label}</span>
                      {isSelected && (
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 bg-[#0A0A0A] shrink-0"
                        />
                      )}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Side Intentionally Clean Empty Space — Desktop Permanently Locked to 4 Columns */}
        <div aria-hidden="true" />
      </div>

      {/* Sharp-Cornered Left Slide-Over Filter Drawer */}
      {mounted &&
        createPortal(
          <AnimatePresence>
            {filterOpen && (
              <div
                className="fixed inset-0 z-[120] flex justify-start"
                data-lenis-prevent
              >
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.22 }}
                  className="fixed inset-0 bg-black/45"
                  onClick={() => setFilterOpen(false)}
                  data-testid="catalog-filter-backdrop"
                />

                <motion.aside
                  role="dialog"
                  aria-modal="true"
                  aria-label="Filter Eveningwear"
                  data-testid="catalog-filter-drawer"
                  initial={{ x: "-100%" }}
                  animate={{ x: 0 }}
                  exit={{ x: "-100%" }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  className="relative z-10 w-full max-w-[380px] h-full bg-white text-[#0A0A0A] border-r border-black/15 flex flex-col rounded-none"
                >
                  {/* Drawer Header */}
                  <div className="h-[54px] px-6 border-b border-[#EAEAEA] flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-3">
                      <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#0A0A0A]">
                        {activeFilterCount > 0
                          ? `FILTER (${activeFilterCount})`
                          : "FILTER"}
                      </span>
                      {activeFilterCount > 0 && (
                        <button
                          type="button"
                          onClick={handleClearAllFilters}
                          className="text-[10px] uppercase tracking-[0.12em] text-[#4A4A4A] underline underline-offset-4 hover:text-[#0A0A0A] transition-colors"
                        >
                          Clear All
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setFilterOpen(false)}
                      aria-label="Close filter drawer"
                      data-testid="catalog-filter-close"
                      className="text-[11px] uppercase tracking-[0.14em] text-[#0A0A0A] hover:opacity-60 transition-opacity focus:outline-none"
                    >
                      CLOSE &nbsp;✕
                    </button>
                  </div>

                  {/* Scrollable Filter Sections */}
                  <div className="flex-1 overflow-y-auto px-6 py-6 space-y-7">
                    {/* 1. Size */}
                    <section>
                      <h3 className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#0A0A0A] mb-3.5">
                        Size
                      </h3>
                      <div className="grid grid-cols-4 gap-2">
                        {sizeOptions.map((sz) => {
                          const isSelected = selectedSizes.includes(sz.value)
                          return (
                            <button
                              key={sz.value}
                              type="button"
                              onClick={() => handleToggleSize(sz.value)}
                              className={clx(
                                "h-10 border text-[11px] uppercase tracking-[0.12em] transition-colors rounded-none flex items-center justify-center px-2",
                                sz.fullWidth && "col-span-4 mt-0.5",
                                isSelected
                                  ? "bg-[#0A0A0A] text-white border-[#0A0A0A]"
                                  : "bg-white text-[#111111] border-[#E0E0E0] hover:border-[#0A0A0A]"
                              )}
                            >
                              {sz.label}
                            </button>
                          )
                        })}
                      </div>
                    </section>

                    {/* 2. Availability */}
                    <section className="pt-6 border-t border-[#EAEAEA]">
                      <h3 className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#0A0A0A] mb-3.5">
                        Availability
                      </h3>
                      <div className="flex flex-col gap-2.5">
                        {availabilityOptions.map((opt) => {
                          const isSelected = availability === opt.value
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() =>
                                handleToggleAvailability(opt.value)
                              }
                              className="group flex items-center gap-3 text-left py-0.5 focus:outline-none"
                            >
                              <span
                                className={clx(
                                  "w-3.5 h-3.5 border flex items-center justify-center transition-colors rounded-none shrink-0",
                                  isSelected
                                    ? "bg-[#0A0A0A] border-[#0A0A0A]"
                                    : "bg-white border-[#CCCCCC] group-hover:border-[#0A0A0A]"
                                )}
                              >
                                {isSelected && (
                                  <span className="w-1.5 h-1.5 bg-white" />
                                )}
                              </span>
                              <span
                                className={clx(
                                  "text-[11px] uppercase tracking-[0.12em]",
                                  isSelected
                                    ? "text-[#0A0A0A] font-medium"
                                    : "text-[#4A4A4A] group-hover:text-[#0A0A0A]"
                                )}
                              >
                                {opt.label}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    </section>

                    {/* 3. Price (AED) */}
                    <section className="pt-6 border-t border-[#EAEAEA]">
                      <h3 className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#0A0A0A] mb-3.5">
                        Price
                      </h3>
                      <div className="flex flex-col gap-2.5">
                        {priceOptions.map((opt) => {
                          const isSelected = price === opt.value
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => handleTogglePrice(opt.value)}
                              className="group flex items-center gap-3 text-left py-0.5 focus:outline-none"
                            >
                              <span
                                className={clx(
                                  "w-3.5 h-3.5 border flex items-center justify-center transition-colors rounded-none shrink-0",
                                  isSelected
                                    ? "bg-[#0A0A0A] border-[#0A0A0A]"
                                    : "bg-white border-[#CCCCCC] group-hover:border-[#0A0A0A]"
                                )}
                              >
                                {isSelected && (
                                  <span className="w-1.5 h-1.5 bg-white" />
                                )}
                              </span>
                              <span
                                className={clx(
                                  "text-[11px] uppercase tracking-[0.12em]",
                                  isSelected
                                    ? "text-[#0A0A0A] font-medium"
                                    : "text-[#4A4A4A] group-hover:text-[#0A0A0A]"
                                )}
                              >
                                {opt.label}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    </section>

                    {/* 4. Category / Collection */}
                    {showCapsuleSection && allCapsuleOptions.length > 0 && (
                      <section className="pt-6 border-t border-[#EAEAEA]">
                        <h3 className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#0A0A0A] mb-3.5">
                          Category / Collection
                        </h3>
                        <div className="flex flex-col gap-2.5">
                          {allCapsuleOptions.map((opt) => {
                            const isSelected = capsule === opt.value
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => handleToggleCapsule(opt.value)}
                                className="group flex items-center gap-3 text-left py-0.5 focus:outline-none"
                              >
                                <span
                                  className={clx(
                                    "w-3.5 h-3.5 border flex items-center justify-center transition-colors rounded-none shrink-0",
                                    isSelected
                                      ? "bg-[#0A0A0A] border-[#0A0A0A]"
                                      : "bg-white border-[#CCCCCC] group-hover:border-[#0A0A0A]"
                                  )}
                                >
                                  {isSelected && (
                                    <span className="w-1.5 h-1.5 bg-white" />
                                  )}
                                </span>
                                <span
                                  className={clx(
                                    "text-[11px] uppercase tracking-[0.12em]",
                                    isSelected
                                      ? "text-[#0A0A0A] font-medium"
                                      : "text-[#4A4A4A] group-hover:text-[#0A0A0A]"
                                  )}
                                >
                                  {opt.label}
                                </span>
                              </button>
                            )
                          })}
                        </div>
                      </section>
                    )}
                  </div>

                  {/* Sticky Drawer Footer */}
                  <div className="p-6 border-t border-[#EAEAEA] bg-white flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={handleClearAllFilters}
                      disabled={activeFilterCount === 0}
                      data-testid="catalog-filter-clear"
                      className="h-[44px] flex-1 border border-[#0A0A0A] bg-white text-[#0A0A0A] text-[11px] uppercase tracking-[0.14em] hover:bg-[#F5F5F5] disabled:opacity-35 disabled:pointer-events-none transition-colors rounded-none"
                    >
                      Clear All
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterOpen(false)}
                      data-testid="catalog-filter-apply"
                      className="h-[44px] flex-1 bg-[#000000] text-white text-[11px] uppercase tracking-[0.14em] hover:bg-neutral-800 transition-colors rounded-none"
                    >
                      View Dresses
                    </button>
                  </div>
                </motion.aside>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  )
}
