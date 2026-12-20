import { forwardRef, useImperativeHandle, useMemo, useRef } from "react"

import { HttpTypes } from "@medusajs/types"
import NativeSelect, {
  NativeSelectProps,
} from "@modules/common/components/native-select"

const COUNTRY_COLLATOR = new Intl.Collator("en", { sensitivity: "base" })

const CLEAN_COUNTRY_DISPLAY_NAMES: Record<string, string> = {
  bn: "Brunei",
  cd: "Congo (DRC)",
  fm: "Micronesia",
  ir: "Iran",
  kp: "North Korea",
  kr: "South Korea",
  la: "Laos",
  md: "Moldova",
  ps: "Palestine",
  ru: "Russia",
  sy: "Syria",
  tw: "Taiwan",
  tz: "Tanzania",
  va: "Vatican City",
  vg: "British Virgin Islands",
  vi: "U.S. Virgin Islands",
  vn: "Vietnam",
}

const CountrySelect = forwardRef<
  HTMLSelectElement,
  NativeSelectProps & {
    region?: HttpTypes.StoreRegion
  }
>(({ placeholder = "Country", region, defaultValue, ...props }, ref) => {
  const innerRef = useRef<HTMLSelectElement>(null)

  useImperativeHandle<HTMLSelectElement | null, HTMLSelectElement | null>(
    ref,
    () => innerRef.current
  )

  const countryOptions = useMemo(() => {
    if (!region?.countries?.length) {
      return []
    }

    const byIso2 = new Map<string, { value: string; label: string }>()

    for (const country of region.countries) {
      const iso2 = country?.iso_2?.trim().toLowerCase()
      if (!iso2 || byIso2.has(iso2)) {
        continue
      }

      const rawLabel = (
        country.display_name ||
        country.name ||
        iso2.toUpperCase()
      ).trim()

      byIso2.set(iso2, {
        value: iso2,
        label: CLEAN_COUNTRY_DISPLAY_NAMES[iso2] || rawLabel,
      })
    }

    return Array.from(byIso2.values()).sort((a, b) =>
      COUNTRY_COLLATOR.compare(a.label, b.label)
    )
  }, [region?.countries])

  return (
    <NativeSelect
      ref={innerRef}
      placeholder={placeholder}
      defaultValue={defaultValue}
      {...props}
    >
      {countryOptions.map(({ value, label }) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </NativeSelect>
  )
})

CountrySelect.displayName = "CountrySelect"

export default CountrySelect
