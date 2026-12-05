import { DisplayCurrencyCode } from "@lib/util/format-display-price"

/**
 * Pure TypeScript country & currency preferences configuration.
 * Keep free of `"use client"` so both Server and Client components can import safely.
 */

export const PREFERENCES_COUNTRY_STORAGE_KEY = "illusion_ship_to_country"
export const PREFERENCES_SYNC_EVENT = "illusion:preferences-updated"
export const DEFAULT_SHIPPING_COUNTRY_ISO2 = "AE"

export type ShippingCountryOption = {
  iso2: string
  name: string
  defaultCurrency: DisplayCurrencyCode
}

/**
 * Strictly sorted alphabetically ascending (A -> Z) by country label.
 * Default selected value for new visitors remains UNITED ARAB EMIRATES (AE).
 */
export const SHIPPING_COUNTRIES: ShippingCountryOption[] = [
  {
    iso2: "AU",
    name: "AUSTRALIA",
    defaultCurrency: "AUD",
  },
  {
    iso2: "BH",
    name: "BAHRAIN",
    defaultCurrency: "AED",
  },
  {
    iso2: "CA",
    name: "CANADA",
    defaultCurrency: "CAD",
  },
  {
    iso2: "FR",
    name: "FRANCE",
    defaultCurrency: "EUR",
  },
  {
    iso2: "DE",
    name: "GERMANY",
    defaultCurrency: "EUR",
  },
  {
    iso2: "IT",
    name: "ITALY",
    defaultCurrency: "EUR",
  },
  {
    iso2: "KW",
    name: "KUWAIT",
    defaultCurrency: "KWD",
  },
  {
    iso2: "OM",
    name: "OMAN",
    defaultCurrency: "AED",
  },
  {
    iso2: "QA",
    name: "QATAR",
    defaultCurrency: "QAR",
  },
  {
    iso2: "SA",
    name: "SAUDI ARABIA",
    defaultCurrency: "SAR",
  },
  {
    iso2: "CH",
    name: "SWITZERLAND",
    defaultCurrency: "EUR",
  },
  {
    iso2: "AE",
    name: "UNITED ARAB EMIRATES",
    defaultCurrency: "AED",
  },
  {
    iso2: "GB",
    name: "UNITED KINGDOM",
    defaultCurrency: "GBP",
  },
  {
    iso2: "US",
    name: "UNITED STATES",
    defaultCurrency: "USD",
  },
]

export type CurrencyPreferenceOption = {
  code: DisplayCurrencyCode
  fullLabel: string
}

/**
 * Strictly sorted alphabetically ascending (A -> Z) by displayed label text.
 * Default selected currency remains AED.
 */
export const CURRENCY_PREFERENCE_OPTIONS: CurrencyPreferenceOption[] = [
  { code: "AUD", fullLabel: "AUSTRALIA ($ AUD)" },
  { code: "GBP", fullLabel: "BRITISH POUND (£ GBP)" },
  { code: "CAD", fullLabel: "CANADA ($ CAD)" },
  { code: "EUR", fullLabel: "EURO (€ EUR)" },
  { code: "IRT", fullLabel: "IRANIAN TOMAN (IRT)" },
  { code: "KWD", fullLabel: "KUWAIT (KWD)" },
  { code: "QAR", fullLabel: "QATAR (QAR)" },
  { code: "SAR", fullLabel: "SAUDI ARABIA (SAR)" },
  { code: "AED", fullLabel: "UNITED ARAB EMIRATES (AED د.إ)" },
  { code: "USD", fullLabel: "UNITED STATES ($ USD)" },
]

export function isValidShippingCountry(iso2?: string | null): boolean {
  if (!iso2) return false
  const upper = iso2.trim().toUpperCase()
  return SHIPPING_COUNTRIES.some((c) => c.iso2 === upper)
}

export function getShippingCountry(iso2?: string | null): ShippingCountryOption {
  const upper = (iso2 || "").trim().toUpperCase()
  const match = SHIPPING_COUNTRIES.find((c) => c.iso2 === upper)
  if (match) return match
  return (
    SHIPPING_COUNTRIES.find(
      (c) => c.iso2 === DEFAULT_SHIPPING_COUNTRY_ISO2
    ) || SHIPPING_COUNTRIES[0]
  )
}

export function inferDefaultCountryFromCurrency(
  currency: DisplayCurrencyCode
): string {
  switch (currency) {
    case "AED":
      return "AE"
    case "SAR":
      return "SA"
    case "QAR":
      return "QA"
    case "KWD":
      return "KW"
    case "GBP":
      return "GB"
    case "USD":
      return "US"
    case "EUR":
      return "FR"
    case "AUD":
      return "AU"
    case "CAD":
      return "CA"
    default:
      return DEFAULT_SHIPPING_COUNTRY_ISO2
  }
}
