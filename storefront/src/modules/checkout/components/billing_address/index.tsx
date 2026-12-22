import { HttpTypes } from "@medusajs/types"
import Input from "@modules/common/components/input"
import {
  PREFERENCES_COOKIE_NAME,
  PREFERENCES_COUNTRY_STORAGE_KEY,
  parsePreferencesCookieValue,
} from "@modules/layout/config/preferences"
import React, { useEffect, useState } from "react"
import CountrySelect from "../country-select"
import PhoneInputWithCountryCode from "../phone-input"

const BillingAddress = ({ cart }: { cart: HttpTypes.StoreCart | null }) => {
  const [formData, setFormData] = useState<any>({
    "billing_address.first_name": cart?.billing_address?.first_name || "",
    "billing_address.last_name": cart?.billing_address?.last_name || "",
    "billing_address.address_1": cart?.billing_address?.address_1 || "",
    "billing_address.address_2": cart?.billing_address?.address_2 || "",
    "billing_address.postal_code": cart?.billing_address?.postal_code || "",
    "billing_address.city": cart?.billing_address?.city || "",
    "billing_address.country_code":
      cart?.billing_address?.country_code?.toLowerCase() ||
      cart?.shipping_address?.country_code?.toLowerCase() ||
      "",
    "billing_address.province": cart?.billing_address?.province || "",
    "billing_address.phone": cart?.billing_address?.phone || "",
  })

  useEffect(() => {
    if (formData["billing_address.country_code"]) return
    const regionCodes =
      cart?.region?.countries
        ?.map((c) => c.iso_2?.toLowerCase())
        .filter((c): c is string => Boolean(c)) || []
    if (!regionCodes.length) return

    let preferred = "ae"
    try {
      const match = document.cookie.match(
        new RegExp(`(?:^|;\\s*)${PREFERENCES_COOKIE_NAME}=([^;]+)`)
      )
      const parsed = match ? parsePreferencesCookieValue(match[1]) : null
      if (parsed?.country) {
        preferred = parsed.country.trim().toLowerCase()
      } else {
        const stored = window.localStorage.getItem(
          PREFERENCES_COUNTRY_STORAGE_KEY
        )
        if (stored && /^[a-zA-Z]{2}$/.test(stored.trim())) {
          preferred = stored.trim().toLowerCase()
        }
      }
    } catch {
      // ignore storage errors
    }

    const resolved = regionCodes.includes(preferred)
      ? preferred
      : regionCodes.includes("ae")
      ? "ae"
      : ""
    if (resolved) {
      setFormData((prev: any) =>
        prev["billing_address.country_code"]
          ? prev
          : { ...prev, "billing_address.country_code": resolved }
      )
    }
  }, [cart?.region, formData])

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLInputElement | HTMLSelectElement
    >
  ) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    })
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        <Input
          label="First name"
          name="billing_address.first_name"
          autoComplete="given-name"
          value={formData["billing_address.first_name"]}
          onChange={handleChange}
          required
          data-testid="billing-first-name-input"
        />
        <Input
          label="Last name"
          name="billing_address.last_name"
          autoComplete="family-name"
          value={formData["billing_address.last_name"]}
          onChange={handleChange}
          required
          data-testid="billing-last-name-input"
        />
        <Input
          label="House / Apartment No."
          name="billing_address.address_1"
          autoComplete="address-line1"
          value={formData["billing_address.address_1"]}
          onChange={handleChange}
          required
          data-testid="billing-address-input"
        />
        <Input
          label="Street & Area"
          name="billing_address.address_2"
          autoComplete="address-line2"
          value={formData["billing_address.address_2"]}
          onChange={handleChange}
          required
          data-testid="billing-address-2-input"
        />
        <Input
          label="Postal code"
          name="billing_address.postal_code"
          autoComplete="postal-code"
          value={formData["billing_address.postal_code"]}
          onChange={handleChange}
          required
          data-testid="billing-postal-input"
        />
        <Input
          label="City"
          name="billing_address.city"
          autoComplete="address-level2"
          value={formData["billing_address.city"]}
          onChange={handleChange}
          required
          data-testid="billing-city-input"
        />
        <CountrySelect
          name="billing_address.country_code"
          autoComplete="country"
          region={cart?.region}
          value={formData["billing_address.country_code"]}
          onChange={handleChange}
          required
          data-testid="billing-country-select"
        />
        <Input
          label="State / Province"
          name="billing_address.province"
          autoComplete="address-level1"
          value={formData["billing_address.province"]}
          onChange={handleChange}
          data-testid="billing-province-input"
        />
        <div className="col-span-2 sm:col-span-1">
          <PhoneInputWithCountryCode
            label="Phone"
            name="billing_address.phone"
            countryCode={formData["billing_address.country_code"]}
            value={formData["billing_address.phone"]}
            onValueChange={(nextE164) =>
              setFormData((prev: any) => ({
                ...prev,
                "billing_address.phone": nextE164,
              }))
            }
            required
            data-testid="billing-phone-input"
          />
        </div>
      </div>
    </>
  )
}

export default BillingAddress
