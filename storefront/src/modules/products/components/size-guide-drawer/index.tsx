"use client"

import { clx } from "@medusajs/ui"
import {
  HOW_TO_MEASURE_STEPS,
  SIZE_GUIDE_ROWS,
} from "@modules/products/config/size-guide"
import { AnimatePresence, motion } from "framer-motion"
import React, { useEffect, useState } from "react"
import { createPortal } from "react-dom"

type SizeGuideDrawerTriggerProps = {
  label?: string
  className?: string
  "data-testid"?: string
}

function FemaleMeasurementIllustration() {
  return (
    <svg
      viewBox="0 0 220 310"
      className="w-[185px] h-auto select-none"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Atelier body measurement guide showing 1 Bust, 2 Waist, and 3 Hips"
    >
      {/* Subtle Chin Contour */}
      <path
        d="M 86 15 Q 96 22 106 15"
        stroke="#AEAEAE"
        strokeWidth="1.2"
        strokeLinecap="round"
        fill="none"
      />

      {/* Symmetrical Front-Facing Female Silhouette around x = 96 */}
      <path
        d="
          M 87 19
          L 85 33
          C 82 38, 66 41, 58 48
          C 54 53, 52 80, 50 112
          C 49 135, 48 156, 48 166
          C 48 173, 50 179, 52 179
          C 54 179, 55 171, 56 162
          C 58 140, 60 114, 64 88
          L 68 74
          C 66 80, 65 86, 66 91
          C 67 104, 74 116, 74 128
          C 74 142, 61 154, 61 169
          C 61 196, 68 238, 74 292
          L 85 292
          C 87 248, 92 212, 96 188
          C 100 212, 105 248, 107 292
          L 118 292
          C 124 238, 131 196, 131 169
          C 131 154, 118 142, 118 128
          C 118 116, 125 104, 126 91
          C 127 86, 126 80, 124 74
          L 128 88
          C 132 114, 134 140, 136 162
          C 137 171, 138 179, 140 179
          C 142 179, 144 173, 144 166
          C 144 156, 143 135, 142 112
          C 140 80, 138 53, 134 48
          C 126 41, 110 38, 107 33
          L 105 19
        "
        fill="#252525"
        stroke="#AEAEAE"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Subtle Collarbone Hints */}
      <path
        d="M 76 47 Q 85 49 92 47 M 100 47 Q 107 49 116 47"
        stroke="#5C5C5C"
        strokeWidth="0.9"
        strokeLinecap="round"
      />

      {/* Minimalist Atelier Two-Piece Lingerie Contours */}
      <g stroke="#666666" strokeWidth="1" strokeLinecap="round" fill="none">
        {/* Delicate Shoulder Straps */}
        <line x1="73" y1="43" x2="71" y2="81" />
        <line x1="119" y1="43" x2="121" y2="81" />
        {/* V-Bralette Neckline & Underbust Band */}
        <path d="M 67 84 Q 82 76 96 91 Q 110 76 125 84" />
        <path d="M 69 102 Q 96 106 123 102" />
        {/* High-Waist Brief Waistband & Leg Openings */}
        <path d="M 74 132 Q 96 136 118 132" />
        <path d="M 62 166 Q 82 174 96 188 Q 110 174 130 166" />
      </g>

      {/* 1. BUST Measurement Tape + Dashed Leader + SVG Circular Callout */}
      <path
        d="M 66 91 Q 96 97 126 91"
        stroke="#FFFFFF"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <line
        x1="130"
        y1="91"
        x2="158"
        y2="91"
        stroke="#888888"
        strokeWidth="0.9"
        strokeDasharray="2 2"
      />
      <circle cx="172" cy="91" r="10.5" fill="#FFFFFF" />
      <text
        x="172"
        y="94.5"
        textAnchor="middle"
        fill="#000000"
        fontSize="10"
        fontWeight="700"
        fontFamily="var(--font-sans), Inter, sans-serif"
      >
        1
      </text>

      {/* 2. WAIST Measurement Tape + Dashed Leader + SVG Circular Callout */}
      <path
        d="M 74 128 Q 96 133 118 128"
        stroke="#FFFFFF"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <line
        x1="122"
        y1="128"
        x2="158"
        y2="128"
        stroke="#888888"
        strokeWidth="0.9"
        strokeDasharray="2 2"
      />
      <circle cx="172" cy="128" r="10.5" fill="#FFFFFF" />
      <text
        x="172"
        y="131.5"
        textAnchor="middle"
        fill="#000000"
        fontSize="10"
        fontWeight="700"
        fontFamily="var(--font-sans), Inter, sans-serif"
      >
        2
      </text>

      {/* 3. HIPS Measurement Tape + Dashed Leader + SVG Circular Callout */}
      <path
        d="M 61 169 Q 96 176 131 169"
        stroke="#FFFFFF"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <line
        x1="135"
        y1="169"
        x2="158"
        y2="169"
        stroke="#888888"
        strokeWidth="0.9"
        strokeDasharray="2 2"
      />
      <circle cx="172" cy="169" r="10.5" fill="#FFFFFF" />
      <text
        x="172"
        y="172.5"
        textAnchor="middle"
        fill="#000000"
        fontSize="10"
        fontWeight="700"
        fontFamily="var(--font-sans), Inter, sans-serif"
      >
        3
      </text>
    </svg>
  )
}

function StepCircleBadge({ step }: { step: number }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0 mt-[1px]"
    >
      <circle cx="10" cy="10" r="10" fill="#FFFFFF" />
      <text
        x="10"
        y="13.5"
        textAnchor="middle"
        fill="#000000"
        fontSize="10.5"
        fontWeight="700"
        fontFamily="var(--font-sans), Inter, sans-serif"
      >
        {step}
      </text>
    </svg>
  )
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

    const prevBodyOverflow = document.body.style.overflow
    const prevHtmlOverflow = document.documentElement.style.overflow
    document.body.style.overflow = "hidden"
    document.documentElement.style.overflow = "hidden"

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false)
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => {
      document.body.style.overflow = prevBodyOverflow
      document.documentElement.style.overflow = prevHtmlOverflow
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [open])

  const rows = Array.isArray(SIZE_GUIDE_ROWS) ? SIZE_GUIDE_ROWS : []
  const measureSteps = Array.isArray(HOW_TO_MEASURE_STEPS)
    ? HOW_TO_MEASURE_STEPS
    : []

  const thBase =
    "bg-[#2F2F2F] text-white font-semibold border border-[#3A3A3A] text-[9px] sm:text-[11px] leading-tight py-2.5 px-0.5 sm:px-1 whitespace-nowrap"
  const tdBase =
    "border border-[#3A3A3A] text-[#DDDDDD] text-[9px] sm:text-[11px] leading-tight py-2.5 px-0.5 sm:px-1 whitespace-nowrap"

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

                {/* ASOS-Style Right-Hand Dark Slide-Over Drawer — Single Unified Scrollable Popup */}
                <motion.aside
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="size-guide-drawer-title"
                  data-testid="size-guide-drawer"
                  data-lenis-prevent
                  initial={{ x: "100%" }}
                  animate={{ x: 0 }}
                  exit={{ x: "100%" }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  className="fixed top-0 right-0 h-dvh w-full max-w-[780px] bg-[#1D1D1D] text-white z-50 block shadow-2xl overflow-y-auto overflow-x-hidden overscroll-contain rounded-none"
                >
                  {/* Sticky Top Header Bar */}
                  <div className="sticky top-0 z-10 bg-[#000000] h-[56px] px-6 flex items-center justify-center">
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
                  <div className="px-5 py-4 border-b border-[#333333]">
                    <h3 className="text-[12px] font-bold uppercase tracking-[0.08em] text-white">
                      INTERNATIONAL CONVERSIONS &amp; MEASUREMENTS
                    </h3>
                  </div>

                  {/* Unified 12-Column Dark Table — Full Natural Height, Zero Inner Scroll */}
                  <div className="px-3 sm:px-4 pt-5 pb-4">
                    <table
                      data-testid="size-guide-table"
                      className="w-full table-fixed border-collapse text-center bg-[#202020] border border-[#3A3A3A]"
                    >
                      <colgroup>
                        <col className="w-1/12" />
                        <col className="w-1/12" />
                        <col className="w-1/12" />
                        <col className="w-1/12" />
                        <col className="w-1/12" />
                        <col className="w-1/12" />
                        <col className="w-1/12" />
                        <col className="w-1/12" />
                        <col className="w-1/12" />
                        <col className="w-1/12" />
                        <col className="w-1/12" />
                        <col className="w-1/12" />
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
                        {rows.map((row, index) => (
                          <tr
                            key={row.size}
                            className={clx(
                              index % 2 === 0 ? "bg-[#202020]" : "bg-[#292929]",
                              "hover:bg-[#323232] transition-colors"
                            )}
                          >
                            <td className="border border-[#3A3A3A] font-bold text-white text-[9px] sm:text-[11px] leading-tight py-2.5 px-0.5 sm:px-1 whitespace-nowrap">
                              {row.size}
                            </td>
                            <td className={tdBase}>{row.eu}</td>
                            <td className={tdBase}>{row.uk}</td>
                            <td className={tdBase}>{row.us}</td>
                            <td className={tdBase}>{row.it}</td>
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

                  {/* 50% / 50% Editorial Measurement Illustration + How To Measure Guide */}
                  <div className="px-4 pb-8 pt-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 border-t border-[#333333] pt-6 items-center gap-y-6">
                      {/* Left 50%: Minimalist Monochrome Female Measurement Illustration (under Size..AU) */}
                      <div className="sm:pr-4 flex items-center justify-center">
                        <FemaleMeasurementIllustration />
                      </div>

                      {/* Right 50%: Numbered Measurement Bullets (aligned directly under Bust..Hips) */}
                      <div className="sm:pl-6 sm:border-l sm:border-[#333333] flex flex-col justify-center gap-y-5">
                        <span className="text-[10px] uppercase tracking-[0.16em] text-[#9A9A9A]">
                          HOW TO MEASURE
                        </span>

                        <ol className="flex flex-col gap-y-4">
                          {measureSteps.map((item) => (
                            <li
                              key={item.step}
                              className="flex items-start gap-x-3 text-[12.5px] leading-relaxed"
                            >
                              <StepCircleBadge step={item.step} />
                              <p>
                                <span className="font-semibold text-white">
                                  {item.title}
                                </span>{" "}
                                <span className="text-[#CCCCCC]">
                                  - {item.instruction}
                                </span>
                              </p>
                            </li>
                          ))}
                        </ol>
                      </div>
                    </div>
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
