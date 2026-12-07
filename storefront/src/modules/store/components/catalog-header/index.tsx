import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import SizeGuideDrawerTrigger from "@modules/products/components/size-guide-drawer"

type CatalogHeaderProps = {
  title: string
  description: string
  isMadeToMeasure?: boolean
  titleTestId?: string
  subcategories?: HttpTypes.StoreProductCategory[] | null
}

export default function CatalogHeader({
  title,
  description,
  isMadeToMeasure = false,
  titleTestId = "store-page-title",
  subcategories,
}: CatalogHeaderProps) {
  const validSubcategories = Array.isArray(subcategories)
    ? subcategories.filter((c) => Boolean(c?.handle && c?.name))
    : []

  return (
    <header className="w-full bg-[#FFFFFF] px-4 py-10 md:py-12 text-center">
      <h1
        className="text-[13px] md:text-[15px] font-medium uppercase tracking-[0.20em] text-[#0A0A0A] text-center"
        data-testid={titleTestId}
      >
        {title}
      </h1>

      {description && (
        <p className="mt-3.5 max-w-[600px] mx-auto text-[12px] leading-[1.65] text-[#4A4A4A] text-center">
          {description}
        </p>
      )}

      {isMadeToMeasure && (
        <div className="mt-3.5">
          <SizeGuideDrawerTrigger
            label="View Measurement Guide"
            data-testid="catalog-size-guide-trigger"
            className="inline-block text-[11px] uppercase tracking-[0.14em] text-[#0A0A0A] underline underline-offset-4 hover:opacity-65 transition-opacity focus:outline-none"
          />
        </div>
      )}

      {validSubcategories.length > 0 && (
        <nav
          aria-label="Subcategories"
          className="mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2"
        >
          {validSubcategories.map((child) => (
            <LocalizedClientLink
              key={child.id}
              href={`/categories/${child.handle}`}
              className="text-[11px] uppercase tracking-[0.14em] text-[#0A0A0A]/75 hover:text-[#0A0A0A] underline-offset-4 hover:underline transition-colors"
            >
              {child.name}
            </LocalizedClientLink>
          ))}
        </nav>
      )}
    </header>
  )
}
