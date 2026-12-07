"use client"

import { SIZE_GUIDE_ROWS } from "@modules/products/config/size-guide"
import { AnimatePresence, motion } from "framer-motion"
import React, { useEffect, useState } from "react"
import { createPortal } from "react-dom"

type SizeGuideDrawerTriggerProps = {
  label?: string
  className?: string
  "data-testid"?: string
}

export default function SizeGuideDrawerTrigger({
  label = "Measurement Guide",
  className,
  "data-testid": dataTestId = "size-guide-trigger",
}: SizeGuideDrawerTriggerProps) {
  const [mounted, setMounted] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!open) return

    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false)
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [open])

  const rows = Array.isArray(SIZE_GUIDE_ROWS) ? SIZE_GUIDE_ROWS : []

  const thBase =
    "bg-[#2D2D2D] text-white font-semibold border border-[#3A3A3A] text-[8.5px] sm:text-[11px] leading-tight py-2.5 px-0.5 sm:px-1 whitespace-nowrap"
  const tdBase =
    "border border-[#3A3A3A] text-[#DDDDDD] text-[8.5px] sm:text-[11px] leading-tight py-2.5 px-0.5 sm:px-1 whitespace-nowrap"

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-testid={dataTestId}
        className={className}
      >
        {label}
      </button>

      {mounted &&
        createPortal(
          <AnimatePresence>
            {open && (
              <div className="fixed inset-0 z-[140]" data-lenis-prevent>
                {/* Dimmed Page Backdrop */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.22 }}
                  onClick={() => setOpen(false)}
                  data-testid="size-guide-backdrop"
                  className="fixed inset-0 bg-black/55 z-40 transition-opacity"
                />

                {/* ASOS-Style Right-Hand Dark Slide-Over Drawer */}
                <motion.aside
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="size-guide-drawer-title"
                  data-testid="size-guide-drawer"
                  initial={{ x: "100%" }}
                  animate={{ x: 0 }}
                  exit={{ x: "100%" }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  className="fixed top-0 right-0 h-full w-full max-w-[780px] bg-[#1D1D1D] text-white z-50 flex flex-col shadow-2xl overflow-y-auto overflow-x-hidden rounded-none"
                >
                  {/* Top Header Bar */}
                  <div className="bg-[#000000] h-[56px] px-6 flex items-center justify-center relative shrink-0">
                    <h2
                      id="size-guide-drawer-title"
                      className="text-[16px] font-bold text-white tracking-[0.02em]"
                    >
                      Size Guide
                    </h2>

                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      aria-label="Close Size Guide"
                      data-testid="size-guide-close"
                      className="absolute right-5 top-1/2 -translate-y-1/2 text-white hover:opacity-70 transition-opacity p-1 focus:outline-none"
                    >
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 16 16"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                        aria-hidden="true"
                      >
                        <path
                          d="M3 3L13 13M13 3L3 13"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="square"
                        />
                      </svg>
                    </button>
                  </div>

                  {/* Section Subheader Bar */}
                  <div className="px-5 py-4 border-b border-[#333333] shrink-0">
                    <h3 className="text-[12px] font-bold uppercase tracking-[0.08em] text-white">
                      INTERNATIONAL CONVERSIONS &amp; MEASUREMENTS
                    </h3>
                  </div>

                  {/* Unified 13-Column Dark Table — Zero Horizontal Scroll */}
                  <div className="px-3 sm:px-4 py-5 overflow-x-hidden">
                    <table
                      data-testid="size-guide-table"
                      className="w-full table-fixed border-collapse text-center bg-[#222222] border border-[#3A3A3A]"
                    >
                      <colgroup>
                        <col className="w-[6.4%]" />
                        <col className="w-[7.8%]" />
                        <col className="w-[7.8%]" />
                        <col className="w-[7.8%]" />
                        <col className="w-[7.8%]" />
                        <col className="w-[7.8%]" />
                        <col className="w-[7.8%]" />
                        <col className="w-[7.8%]" />
                        <col className="w-[7.8%]" />
                        <col className="w-[7.8%]" />
                        <col className="w-[7.8%]" />
                        <col className="w-[7.8%]" />
                        <col className="w-[7.8%]" />
                      </colgroup>

                      <thead>
                        <tr>
                          <th rowSpan={2} scope="col" className={thBase}>
                            Size
                          </th>
                          <th rowSpan={2} scope="col" className={thBase}>
                            EU
                          </th>
                          <th rowSpan={2} scope="col" className={thBase}>
                            UK
                          </th>
                          <th rowSpan={2} scope="col" className={thBase}>
                            US
                          </th>
                          <th rowSpan={2} scope="col" className={thBase}>
                            IT
                          </th>
                          <th rowSpan={2} scope="col" className={thBase}>
                            RU
                          </th>
                          <th rowSpan={2} scope="col" className={thBase}>
                            AU
                          </th>
                          <th
                            colSpan={2}
                            scope="colgroup"
                            className={`${thBase} border-l-2 border-l-[#555555]`}
                          >
                            Bust
                          </th>
                          <th colSpan={2} scope="colgroup" className={thBase}>
                            Waist
                          </th>
                          <th colSpan={2} scope="colgroup" className={thBase}>
                            Hips
                          </th>
                        </tr>
                        <tr>
                          <th
                            scope="col"
                            className={`${thBase} border-l-2 border-l-[#555555]`}
                          >
                            Inches
                          </th>
                          <th scope="col" className={thBase}>
                            CM
                          </th>
                          <th scope="col" className={thBase}>
                            Inches
                          </th>
                          <th scope="col" className={thBase}>
                            CM
                          </th>
                          <th scope="col" className={thBase}>
                            Inches
                          </th>
                          <th scope="col" className={thBase}>
                            CM
                          </th>
                        </tr>
                      </thead>

                      <tbody>
                        {rows.map((row) => (
                          <tr
                            key={row.size}
                            className="hover:bg-[#292929] transition-colors"
                          >
                            <td className="border border-[#3A3A3A] font-bold text-white text-[8.5px] sm:text-[11px] leading-tight py-2.5 px-0.5 sm:px-1 whitespace-nowrap">
                              {row.size}
                            </td>
                            <td className={tdBase}>{row.eu}</td>
                            <td className={tdBase}>{row.uk}</td>
                            <td className={tdBase}>{row.us}</td>
                            <td className={tdBase}>{row.it}</td>
                            <td className={tdBase}>{row.ru}</td>
                            <td className={tdBase}>{row.au}</td>
                            <td
                              className={`${tdBase} border-l-2 border-l-[#555555]`}
                            >
                              {row.bustIn}
                            </td>
                            <td className={tdBase}>{row.bustCm}</td>
                            <td className={tdBase}>{row.waistIn}</td>
                            <td className={tdBase}>{row.waistCm}</td>
                            <td className={tdBase}>{row.hipsIn}</td>
                            <td className={tdBase}>{row.hipsCm}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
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
