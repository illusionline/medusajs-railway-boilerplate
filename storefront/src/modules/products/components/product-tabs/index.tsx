"use client"

import { HttpTypes } from "@medusajs/types"
import { clx } from "@medusajs/ui"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { parseProductDescription } from "@modules/products/util/parse-product-description"
import React, { useEffect, useMemo, useState } from "react"

type ProductTabsProps = {
  product: HttpTypes.StoreProduct
}

type SectionKey = "description" | "details" | "delivery"

const ProductTabs = ({ product }: ProductTabsProps) => {
  const [openSections, setOpenSections] = useState<Record<SectionKey, boolean>>(
    {
      description: true,
      details: false,
      delivery: false,
    }
  )

  useEffect(() => {
    setOpenSections({
      description: true,
      details: false,
      delivery: false,
    })
  }, [product.id])

  const { proseParagraphs, detailBullets, productIdLine } = useMemo(
    () => parseProductDescription(product),
    [product]
  )

  const effectiveBullets = useMemo(() => {
    const items = [...detailBullets]
    const cleanMaterial = product.material?.trim()
    if (
      cleanMaterial &&
      !items.some((b) =>
        b.toLowerCase().includes(cleanMaterial.toLowerCase())
      )
    ) {
      items.push(`Material: ${cleanMaterial}`)
    }
    return items
  }, [detailBullets, product.material])

  const hasDescriptionProse = proseParagraphs.length > 0

  const toggleSection = (key: SectionKey) => {
    setOpenSections((prev) => ({
      ...prev,
      [key]: !prev[key],
    }))
  }

  return (
    <div
      className="w-full border-t border-[#E5E5E5]"
      data-testid="pdp-editorial-accordions"
    >
      {/* Row 1 — DESCRIPTION (OPEN by default, displays −) */}
      {hasDescriptionProse && (
        <div
          className="border-b border-[#E5E5E5]"
          data-testid="pdp-accordion-description"
        >
          <button
            type="button"
            onClick={() => toggleSection("description")}
            aria-expanded={openSections.description}
            aria-controls="pdp-panel-description"
            data-testid="pdp-trigger-description"
            className="w-full py-4 flex items-center justify-between text-left group focus:outline-none"
          >
            <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#111111]">
              DESCRIPTION
            </span>
            <span
              aria-hidden="true"
              className="text-[15px] font-light text-[#111111] leading-none select-none transition-opacity group-hover:opacity-70"
            >
              {openSections.description ? "\u2212" : "+"}
            </span>
          </button>

          {openSections.description && (
            <div
              id="pdp-panel-description"
              data-testid="product-description"
              className="pb-5 pt-0.5 space-y-3"
            >
              {proseParagraphs.map((paragraph, idx) => (
                <p
                  key={idx}
                  className="text-[13px] leading-[1.7] text-[#333333] font-normal"
                >
                  {paragraph}
                </p>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Row 2 — DETAILS & FIT (COLLAPSED by default, displays +) */}
      <div
        className="border-b border-[#E5E5E5]"
        data-testid="pdp-accordion-details"
      >
        <button
          type="button"
          onClick={() => toggleSection("details")}
          aria-expanded={openSections.details}
          aria-controls="pdp-panel-details"
          data-testid="pdp-trigger-details"
          className="w-full py-4 flex items-center justify-between text-left group focus:outline-none"
        >
          <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#111111]">
            DETAILS &amp; FIT
          </span>
          <span
            aria-hidden="true"
            className="text-[15px] font-light text-[#111111] leading-none select-none transition-opacity group-hover:opacity-70"
          >
            {openSections.details ? "\u2212" : "+"}
          </span>
        </button>

        {openSections.details && (
          <div
            id="pdp-panel-details"
            data-testid="pdp-panel-details"
            className="pb-5 pt-0.5"
          >
            {effectiveBullets.length > 0 && (
              <ul className="space-y-2 text-[13px] leading-[1.6] text-[#333333]">
                {effectiveBullets.map((bullet, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span
                      aria-hidden="true"
                      className="w-2.5 h-[1px] bg-[#767676] mt-[10px] shrink-0"
                    />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            )}

            <div
              className={clx(
                "text-[12px] leading-[1.6] text-[#666666]",
                effectiveBullets.length > 0
                  ? "mt-3 pt-2.5 border-t border-[#F0F0F0]"
                  : ""
              )}
            >
              <p>
                True to ILLUSION sizing. Consult the Measurement Guide for exact
                garment/body measurements.
              </p>
              {productIdLine && (
                <p className="mt-2 text-[11px] uppercase tracking-[0.12em] text-[#767676]">
                  {productIdLine}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Row 3 — DELIVERY & RETURNS (COLLAPSED by default, displays +) */}
      <div
        className="border-b border-[#E5E5E5]"
        data-testid="pdp-accordion-delivery"
      >
        <button
          type="button"
          onClick={() => toggleSection("delivery")}
          aria-expanded={openSections.delivery}
          aria-controls="pdp-panel-delivery"
          data-testid="pdp-trigger-delivery"
          className="w-full py-4 flex items-center justify-between text-left group focus:outline-none"
        >
          <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#111111]">
            DELIVERY &amp; RETURNS
          </span>
          <span
            aria-hidden="true"
            className="text-[15px] font-light text-[#111111] leading-none select-none transition-opacity group-hover:opacity-70"
          >
            {openSections.delivery ? "\u2212" : "+"}
          </span>
        </button>

        {openSections.delivery && (
          <div
            id="pdp-panel-delivery"
            data-testid="pdp-panel-delivery"
            className="pb-5 pt-0.5 space-y-2.5 text-[12.5px] leading-[1.65] text-[#333333]"
          >
            <p>
              <strong className="font-medium text-[#111111]">
                Processing Time:
              </strong>{" "}
              Orders take 1–5 business days for processing and quality
              inspection prior to courier dispatch, depending on availability.
            </p>
            <p>
              <strong className="font-medium text-[#111111]">
                UAE Delivery:
              </strong>{" "}
              Complimentary courier delivery across the United Arab Emirates
              (1–2 business days from dispatch within the UAE &amp; GCC).
            </p>
            <p>
              <strong className="font-medium text-[#111111]">
                International Shipping:
              </strong>{" "}
              Worldwide DHL Express flat-rate delivery at $25 (2–5 business days
              from dispatch).
            </p>
            <p>
              <strong className="font-medium text-[#111111]">
                Duties &amp; Taxes:
              </strong>{" "}
              International orders outside the UAE ship DDU (Delivered Duty
              Unpaid); destination import duties, local VAT/GST, and customs
              clearance fees are the responsibility of the recipient.
            </p>
            <p>
              <strong className="font-medium text-[#111111]">
                Returns &amp; Exchanges:
              </strong>{" "}
              Unworn, unaltered garments with all original tags and attached
              security return ribbon intact may be requested within 15 days of
              delivery for ILLUSIONLINE Store Credit (in AED) or a standard size
              exchange (32–46, subject to stock). Cash or card refunds are not
              issued for change of mind or size selection, and shipping/customs
              charges are non-refundable.
            </p>
            <p className="pt-1 text-[12px] text-[#666666]">
              View our full{" "}
              <LocalizedClientLink
                href="/policies/shipping-policy"
                className="text-[#111111] underline underline-offset-4 hover:opacity-70 transition-opacity"
              >
                Shipping &amp; Customs Policy
              </LocalizedClientLink>{" "}
              and{" "}
              <LocalizedClientLink
                href="/policies/refund-policy"
                className="text-[#111111] underline underline-offset-4 hover:opacity-70 transition-opacity"
              >
                Refund &amp; Returns Policy
              </LocalizedClientLink>
              .
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

export default ProductTabs
