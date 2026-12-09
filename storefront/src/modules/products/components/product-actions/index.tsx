"use client"

import { addToCart } from "@lib/data/cart"
import { HttpTypes } from "@medusajs/types"
import { clx } from "@medusajs/ui"
import { isEqual } from "lodash"
import {
  useParams,
  usePathname,
  useRouter,
  useSearchParams,
} from "next/navigation"
import { useEffect, useMemo, useState } from "react"
import ProductPrice from "../product-price"
import SizeGuideDrawerTrigger from "../size-guide-drawer"

type ProductActionsProps = {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  disabled?: boolean
}

const STANDARD_SIZE_ORDER = [
  "XXS",
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "XXL",
  "2XL",
  "3XL",
]
const FALLBACK_STANDARD_SIZES = ["32", "34", "36", "38", "40", "42", "44", "46"]

// Filters out any legacy non-standard option values stored on older Medusa DB variants
function isExcludedNonStandardSize(val?: string | null): boolean {
  if (!val) return false
  const normalized = val.trim().toLowerCase()
  return (
    normalized === "custom" ||
    normalized.includes("custom") ||
    normalized.includes("measure")
  )
}

const optionsAsKeymap = (
  variantOptions: HttpTypes.StoreProductVariant["options"]
): Record<string, string> => {
  return (
    variantOptions?.reduce((acc: Record<string, string>, varopt: any) => {
      if (varopt.option_id && varopt.value) {
        acc[varopt.option_id] = varopt.value
      }
      return acc
    }, {}) ?? {}
  )
}

const checkVariantInStock = (
  variant?: HttpTypes.StoreProductVariant
): boolean => {
  if (!variant) return false
  if (!variant.manage_inventory) return true
  if (variant.allow_backorder) return true
  if (variant.manage_inventory && (variant.inventory_quantity || 0) > 0) {
    return true
  }
  return false
}

function splitEditorialDescription(product: HttpTypes.StoreProduct): {
  productIdLine: string | null
  bodyLines: string
} {
  const rawDesc = (product.description || "").trim()
  const explicitMetaId =
    typeof product.metadata?.product_id === "string" &&
    product.metadata.product_id.trim()
      ? product.metadata.product_id.trim()
      : null

  if (!rawDesc) {
    return {
      productIdLine: explicitMetaId
        ? `Product ID : #${explicitMetaId.replace(/^#/, "")}`
        : null,
      bodyLines: "",
    }
  }

  const lines = rawDesc.split(/\r?\n/)
  let extractedIdLine: string | null = null
  const remainingLines: string[] = []

  for (const line of lines) {
    const trimmed = line.trim()
    if (
      !extractedIdLine &&
      /^Product\s*ID\s*:?\s*#?[A-Za-z0-9_-]+/i.test(trimmed)
    ) {
      extractedIdLine = trimmed
      continue
    }
    remainingLines.push(line)
  }

  const cleanBody = remainingLines.join("\n").replace(/^\s+/, "").trim()
  const finalIdLine =
    extractedIdLine ||
    (explicitMetaId
      ? `Product ID : #${explicitMetaId.replace(/^#/, "")}`
      : null)

  return {
    productIdLine: finalIdLine,
    bodyLines: cleanBody,
  }
}

export default function ProductActions({
  product,
  disabled,
}: ProductActionsProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const countryCode = useParams().countryCode as string

  const [options, setOptions] = useState<Record<string, string | undefined>>({})
  const [fallbackStandardSize, setFallbackStandardSize] = useState<string>("36")
  const [isAdding, setIsAdding] = useState(false)

  // Identify primary Size option vs any secondary options (e.g. Color)
  const sizeOption = useMemo(() => {
    const opts = product.options || []
    if (opts.length === 0) return undefined
    return (
      opts.find((o) => /size|fit/i.test(o.title || "")) ||
      (opts.length === 1 ? opts[0] : opts[opts.length - 1])
    )
  }, [product.options])

  const otherOptions = useMemo(() => {
    const opts = product.options || []
    return opts.filter((o) => o.id !== sizeOption?.id)
  }, [product.options, sizeOption])

  // Standard size pills (32–46)
  const standardSizeValues = useMemo(() => {
    if (!sizeOption) {
      return FALLBACK_STANDARD_SIZES
    }
    const rawValues = Array.from(
      new Set((sizeOption.values || []).map((v) => v.value))
    ).filter((v) => !isExcludedNonStandardSize(v))

    if (rawValues.length === 0) {
      return FALLBACK_STANDARD_SIZES
    }

    return [...rawValues].sort((a, b) => {
      const numA = Number(a)
      const numB = Number(b)
      if (!Number.isNaN(numA) && !Number.isNaN(numB)) {
        return numA - numB
      }
      const idxA = STANDARD_SIZE_ORDER.indexOf(a.toUpperCase())
      const idxB = STANDARD_SIZE_ORDER.indexOf(b.toUpperCase())
      if (idxA !== -1 && idxB !== -1) return idxA - idxB
      if (idxA !== -1) return -1
      if (idxB !== -1) return 1
      return 0
    })
  }, [sizeOption])

  // Initialize default standard variant selection on mount / product change
  useEffect(() => {
    if (!product.variants?.length) return

    const urlVariantId = searchParams.get("v_id")
    const urlVariant = urlVariantId
      ? product.variants.find(
          (v) =>
            v.id === urlVariantId &&
            !isExcludedNonStandardSize(v.title) &&
            !v.options?.some((o) => isExcludedNonStandardSize(o.value))
        )
      : undefined

    if (urlVariant) {
      setOptions(optionsAsKeymap(urlVariant.options))
      return
    }

    const firstStandardVariant =
      product.variants.find(
        (v) =>
          !isExcludedNonStandardSize(v.title) &&
          !v.options?.some((o) => isExcludedNonStandardSize(o.value)) &&
          checkVariantInStock(v)
      ) ||
      product.variants.find(
        (v) =>
          !isExcludedNonStandardSize(v.title) &&
          !v.options?.some((o) => isExcludedNonStandardSize(o.value))
      ) ||
      product.variants[0]

    if (firstStandardVariant) {
      setOptions(optionsAsKeymap(firstStandardVariant.options))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.id])

  const selectedVariant = useMemo(() => {
    if (!product.variants || product.variants.length === 0) {
      return undefined
    }

    const exact = product.variants.find((v) => {
      const variantOptions = optionsAsKeymap(v.options)
      return isEqual(variantOptions, options)
    })

    if (exact) return exact

    if (product.variants.length === 1) {
      return product.variants[0]
    }

    return undefined
  }, [product.variants, options])

  const inStock = useMemo(
    () => checkVariantInStock(selectedVariant),
    [selectedVariant]
  )

  // Keep URL ?v_id synced without scrolling
  useEffect(() => {
    const params = new URLSearchParams(searchParams.toString())
    const value = selectedVariant?.id || null

    if (params.get("v_id") === value) {
      return
    }

    if (value) {
      params.set("v_id", value)
    } else {
      params.delete("v_id")
    }

    const qs = params.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedVariant?.id, pathname])

  const setOptionValue = (optionId: string, value: string) => {
    setOptions((prev) => ({
      ...prev,
      [optionId]: value,
    }))
  }

  const isSizeValueAvailable = (sizeValue: string): boolean => {
    if (!sizeOption || !product.variants?.length) return true
    const hasMatchingVariants = product.variants.some((v) => {
      const map = optionsAsKeymap(v.options)
      return map[sizeOption.id] === sizeValue
    })
    if (!hasMatchingVariants) return true

    return product.variants.some((v) => {
      const map = optionsAsKeymap(v.options)
      const matchesOther = otherOptions.every(
        (opt) => !options[opt.id] || map[opt.id] === options[opt.id]
      )
      return (
        map[sizeOption.id] === sizeValue &&
        matchesOther &&
        checkVariantInStock(v)
      )
    })
  }

  const handleAddToCart = async () => {
    if (!selectedVariant?.id) return

    let metadata: Record<string, unknown> | undefined
    if (
      !sizeOption ||
      !(sizeOption.values || []).some((v) => v.value === options[sizeOption.id])
    ) {
      metadata = {
        standard_size: fallbackStandardSize,
      }
    }

    setIsAdding(true)
    try {
      await addToCart({
        variantId: selectedVariant.id,
        quantity: 1,
        countryCode,
        metadata,
      })
    } finally {
      setIsAdding(false)
    }
  }

  const currentStandardSize =
    sizeOption &&
    (sizeOption.values || []).some((v) => !isExcludedNonStandardSize(v.value))
      ? options[sizeOption.id]
      : fallbackStandardSize

  const { productIdLine, bodyLines } = useMemo(
    () => splitEditorialDescription(product),
    [product]
  )

  return (
    <div className="flex flex-col">
      {/* 3. Live Regional / AED Price */}
      <ProductPrice product={product} variant={selectedVariant} />

      {/* 4. Standard Size Selector & Purchase Block */}
      <div className="mt-6 flex flex-col gap-y-5">
        {/* Secondary Non-Size Options (e.g. Colour, if present) */}
        {otherOptions.length > 0 && (
          <div className="flex flex-col gap-y-4">
            {otherOptions.map((option) => (
              <div key={option.id} className="flex flex-col gap-y-2.5">
                <span className="text-[10px] uppercase tracking-[0.14em] font-medium text-[#0A0A0A]">
                  {option.title}
                </span>
                <div className="flex flex-wrap gap-2">
                  {(option.values || []).map((val) => {
                    const active = options[option.id] === val.value
                    return (
                      <button
                        key={val.value}
                        type="button"
                        disabled={!!disabled || isAdding}
                        onClick={() => setOptionValue(option.id, val.value)}
                        className={clx(
                          "px-4 h-10 text-[11px] uppercase tracking-[0.14em] border transition-colors duration-150",
                          active
                            ? "bg-[#0A0A0A] text-white border-[#0A0A0A] font-medium"
                            : "bg-white text-[#0A0A0A] border-[#E5E5E5] hover:border-[#0A0A0A]"
                        )}
                      >
                        {val.value}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Standard Size Grid (32 – 46) */}
        <div className="flex flex-col gap-y-3" data-testid="product-options">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase tracking-[0.14em] font-medium text-[#0A0A0A]">
              Size
            </span>
            <SizeGuideDrawerTrigger
              label="Measurement Guide"
              data-testid="pdp-size-guide-trigger"
              className="text-[10px] uppercase tracking-[0.12em] text-[#0A0A0A]/65 hover:text-[#0A0A0A] underline underline-offset-4 transition-colors focus:outline-none"
            />
          </div>

          <div
            className={clx(
              "grid gap-2",
              standardSizeValues.length === 5 ? "grid-cols-5" : "grid-cols-4"
            )}
          >
            {standardSizeValues.map((sizeVal) => {
              const isSelected = currentStandardSize === sizeVal
              const available = isSizeValueAvailable(sizeVal)

              return (
                <button
                  key={sizeVal}
                  type="button"
                  disabled={!!disabled || isAdding}
                  onClick={() => {
                    if (
                      sizeOption &&
                      (sizeOption.values || []).some(
                        (v) => v.value === sizeVal
                      )
                    ) {
                      setOptionValue(sizeOption.id, sizeVal)
                    } else {
                      setFallbackStandardSize(sizeVal)
                    }
                  }}
                  data-testid="option-button"
                  className={clx(
                    "h-11 text-[11px] uppercase tracking-[0.14em] border transition-colors duration-150",
                    isSelected
                      ? "bg-[#0A0A0A] text-white border-[#0A0A0A] font-medium"
                      : available
                      ? "bg-white text-[#0A0A0A] border-[#E5E5E5] hover:border-[#0A0A0A]"
                      : "bg-[#F7F7F5] text-[#0A0A0A]/30 border-[#E5E5E5] line-through"
                  )}
                >
                  {sizeVal}
                </button>
              )
            })}
          </div>

          <p className="text-[11px] text-[#0A0A0A]/60">
            True to ILLUSION sizing. Refer to the Measurement Guide above to
            find your exact fit.
          </p>
        </div>

        {/* Primary Add to Bag CTA (#000000 Ultimate Black) */}
        <button
          type="button"
          onClick={handleAddToCart}
          disabled={!inStock || !selectedVariant || !!disabled || isAdding}
          data-testid="add-product-button"
          className={clx(
            "w-full h-13 py-4 text-[11px] uppercase tracking-[0.2em] font-medium transition-colors duration-200 flex items-center justify-center",
            !inStock || !selectedVariant || !!disabled
              ? "bg-[#E5E5E5] text-[#0A0A0A]/45 cursor-not-allowed"
              : "bg-[#000000] text-white hover:bg-neutral-800"
          )}
        >
          {isAdding
            ? "Adding to Bag..."
            : !selectedVariant
            ? "Select Size"
            : !inStock
            ? "Currently Unavailable"
            : "Add to Bag"}
        </button>

        {/* Subtle Client Care Reassurance */}
        <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.14em] text-[#0A0A0A]/55 pt-1">
          <span>Complimentary UAE Courier</span>
          <span>|</span>
          <span>DHL Express Worldwide ($25)</span>
        </div>
      </div>

      {/* 5. Editorial Description & Product ID Block (Product ID placed below bullets) */}
      {(bodyLines || productIdLine) && (
        <div
          className="mt-8 pt-7 border-t border-[#EAEAEA]"
          data-testid="product-description"
        >
          {bodyLines && (
            <p className="text-xs leading-[1.7] text-[#0A0A0A]/80 whitespace-pre-line font-normal">
              {bodyLines}
            </p>
          )}
          {productIdLine && (
            <p
              className={clx(
                "text-[11px] uppercase tracking-[0.12em] text-[#555555] font-medium",
                bodyLines ? "mt-5" : ""
              )}
            >
              {productIdLine}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
