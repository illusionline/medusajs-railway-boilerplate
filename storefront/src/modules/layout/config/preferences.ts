import {
  DisplayCurrencyCode,
  isSupportedDisplayCurrency,
} from "@lib/util/format-display-price"

/**
 * Pure TypeScript country & currency preferences configuration.
 * Keep free of `"use client"` so both Server and Client components can import safely.
 */

export const PREFERENCES_COOKIE_NAME = "illusion_prefs"
export const PREFERENCES_COOKIE_MAX_AGE = 31536000 // 365 days in seconds
export const PREFERENCES_COUNTRY_STORAGE_KEY = "illusion_ship_to_country"
export const PREFERENCES_SYNC_EVENT = "illusion:preferences-updated"
export const DEFAULT_SHIPPING_COUNTRY_ISO2 = "AE"

export type SavedPreferences = {
  country: string
  currency: DisplayCurrencyCode
  language: "EN"
}

export type ShippingCountryOption = {
  iso2: string
  name: string
  defaultCurrency: DisplayCurrencyCode
}

/**
 * Strictly sorted alphabetically ascending (A -> Z) by country label.
 * Default fallback country when undetected remains UNITED ARAB EMIRATES (AE).
 */
export const SHIPPING_COUNTRIES: ShippingCountryOption[] = [
  {
    iso2: "AU",
    name: "AUSTRALIA",
    defaultCurrency: "AUD",
  },
  {
    iso2: "AT",
    name: "AUSTRIA",
    defaultCurrency: "EUR",
  },
  {
    iso2: "BH",
    name: "BAHRAIN",
    defaultCurrency: "AED",
  },
  {
    iso2: "BE",
    name: "BELGIUM",
    defaultCurrency: "EUR",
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
    iso2: "GR",
    name: "GREECE",
    defaultCurrency: "EUR",
  },
  {
    iso2: "HK",
    name: "HONG KONG",
    defaultCurrency: "USD",
  },
  {
    iso2: "IE",
    name: "IRELAND",
    defaultCurrency: "EUR",
  },
  {
    iso2: "IT",
    name: "ITALY",
    defaultCurrency: "EUR",
  },
  {
    iso2: "JP",
    name: "JAPAN",
    defaultCurrency: "USD",
  },
  {
    iso2: "KW",
    name: "KUWAIT",
    defaultCurrency: "KWD",
  },
  {
    iso2: "MC",
    name: "MONACO",
    defaultCurrency: "EUR",
  },
  {
    iso2: "NL",
    name: "NETHERLANDS",
    defaultCurrency: "EUR",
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
    iso2: "SG",
    name: "SINGAPORE",
    defaultCurrency: "USD",
  },
  {
    iso2: "ES",
    name: "SPAIN",
    defaultCurrency: "EUR",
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

/**
 * Complete Eurozone / EUR-using ISO-2 set for unlisted European countries.
 */
const EUROZONE_ISO2 = new Set<string>([
  "AD",
  "AT",
  "AX",
  "BE",
  "BL",
  "CY",
  "DE",
  "EE",
  "ES",
  "FI",
  "FR",
  "GF",
  "GP",
  "GR",
  "HR",
  "IE",
  "IT",
  "LI",
  "LT",
  "LU",
  "LV",
  "MC",
  "ME",
  "MF",
  "MQ",
  "MT",
  "NL",
  "PM",
  "PT",
  "RE",
  "SI",
  "SK",
  "SM",
  "TF",
  "VA",
  "XK",
  "YT",
])

/**
 * MENA / regional neighbours that settle most naturally in AED when unlisted.
 */
const AED_FALLBACK_ISO2 = new Set<string>([
  "AE",
  "BH",
  "OM",
  "JO",
  "LB",
  "EG",
  "IQ",
])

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

/**
 * Maps any geo-detected ISO-2 country code cleanly to a valid `ship to` option
 * and supported `view currency in` code without throwing on unlisted countries.
 */
export function resolvePreferencesFromDetectedCountry(
  rawIso2?: string | null
): SavedPreferences {
  const upper = (rawIso2 || "").trim().toUpperCase()

  if (!upper || !/^[A-Z]{2}$/.test(upper)) {
    return {
      country: DEFAULT_SHIPPING_COUNTRY_ISO2,
      currency: "AED",
      language: "EN",
    }
  }

  const directMatch = SHIPPING_COUNTRIES.find((c) => c.iso2 === upper)
  if (directMatch) {
    return {
      country: directMatch.iso2,
      currency: directMatch.defaultCurrency,
      language: "EN",
    }
  }

  if (upper === "IR") {
    return {
      country: DEFAULT_SHIPPING_COUNTRY_ISO2,
      currency: "IRT",
      language: "EN",
    }
  }

  if (EUROZONE_ISO2.has(upper)) {
    return {
      country: DEFAULT_SHIPPING_COUNTRY_ISO2,
      currency: "EUR",
      language: "EN",
    }
  }

  if (AED_FALLBACK_ISO2.has(upper)) {
    return {
      country: DEFAULT_SHIPPING_COUNTRY_ISO2,
      currency: "AED",
      language: "EN",
    }
  }

  return {
    country: DEFAULT_SHIPPING_COUNTRY_ISO2,
    currency: "USD",
    language: "EN",
  }
}

export function serializePreferencesCookieValue(
  prefs: SavedPreferences
): string {
  return encodeURIComponent(
    JSON.stringify({
      country: getShippingCountry(prefs.country).iso2,
      currency: prefs.currency,
      language: "EN",
    })
  )
}

export function parsePreferencesCookieValue(
  rawCookieValue?: string | null
): SavedPreferences | null {
  if (!rawCookieValue || !rawCookieValue.trim()) return null

  try {
    const decoded = decodeURIComponent(rawCookieValue.trim())
    const parsed = JSON.parse(decoded) as {
      country?: unknown
      currency?: unknown
      language?: unknown
    }

    if (!parsed || typeof parsed !== "object") return null

    const rawCountry =
      typeof parsed.country === "string"
        ? parsed.country.trim().toUpperCase()
        : ""
    const rawCurrency =
      typeof parsed.currency === "string"
        ? parsed.currency.trim().toUpperCase()
        : ""

    if (!isSupportedDisplayCurrency(rawCurrency)) {
      return null
    }

    const validCountry = isValidShippingCountry(rawCountry)
      ? rawCountry
      : inferDefaultCountryFromCurrency(rawCurrency)

    return {
      country: validCountry,
      currency: rawCurrency,
      language: "EN",
    }
  } catch {
    return null
  }
}
