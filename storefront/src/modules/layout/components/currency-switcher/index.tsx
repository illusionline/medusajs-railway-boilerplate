"use client"

import { useDisplayCurrency } from "@lib/context/display-currency-context"
import { DisplayCurrencyCode } from "@lib/util/format-display-price"
import { clx } from "@medusajs/ui"
import CircularFlag from "@modules/layout/components/circular-flag"
import {
  CURRENCY_PREFERENCE_OPTIONS,
  PREFERENCES_COOKIE_MAX_AGE,
  PREFERENCES_COOKIE_NAME,
  PREFERENCES_COUNTRY_STORAGE_KEY,
  PREFERENCES_SYNC_EVENT,
  SHIPPING_COUNTRIES,
  SavedPreferences,
  getShippingCountry,
  inferDefaultCountryFromCurrency,
  isValidShippingCountry,
  parsePreferencesCookieValue,
  resolvePreferencesFromDetectedCountry,
  serializePreferencesCookieValue,
} from "@modules/layout/config/preferences"
import { AnimatePresence, motion } from "framer-motion"
import React, { useCallback, useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"

type CurrencySwitcherProps = {
  variant?: "topbar" | "header" | "drawer"
}

let firstVisitGeoCheckInitiated = false

function readClientPreferencesCookie(): SavedPreferences | null {
  if (typeof document === "undefined") return null
  const match = document.cookie.match(
    new RegExp(`(?:^|;\\s*)${PREFERENCES_COOKIE_NAME}=([^;]+)`)
  )
  return match ? parsePreferencesCookieValue(match[1]) : null
}

function writeClientPreferencesCookie(prefs: SavedPreferences): void {
  if (typeof document === "undefined") return
  const normalized: SavedPreferences = {
    country: getShippingCountry(prefs.country).iso2,
    currency: prefs.currency,
    language: "EN",
  }
  const encoded = serializePreferencesCookieValue(normalized)
  const secure =
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? "; Secure"
      : ""
  document.cookie = `${PREFERENCES_COOKIE_NAME}=${encoded}; path=/; max-age=${PREFERENCES_COOKIE_MAX_AGE}; SameSite=Lax${secure}`

  try {
    window.localStorage.setItem(
      PREFERENCES_COUNTRY_STORAGE_KEY,
      normalized.country
    )
    window.dispatchEvent(
      new CustomEvent(PREFERENCES_SYNC_EVENT, {
        detail: {
          shipTo: normalized.country,
          currency: normalized.currency,
        },
      })
    )
  } catch {
    // ignore storage errors in private browsing
  }
}

function isAutomatedCrawler(): boolean {
  if (typeof navigator === "undefined") return false
  return /bot|crawler|spider|googlebot|bingbot|facebookexternalhit/i.test(
    navigator.userAgent || ""
  )
}

function SelectChevron() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[#111111]"
    >
      <path
        d="M2.5 4.25L6 7.75L9.5 4.25"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="square"
      />
    </svg>
  )
}

function PaymentBadgesRow() {
  return (
    <div
      className="flex items-center justify-center gap-2.5 my-5"
      aria-label="Accepted payment methods: Visa, Mastercard, American Express, Apple Pay"
    >
      {/* VISA */}
      <div className="h-[24px] px-2.5 border border-[#E2E2E2] bg-white flex items-center justify-center">
        <svg
          width="28"
          height="10"
          viewBox="0 0 36 12"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-label="Visa"
        >
          <text
            x="18"
            y="10"
            textAnchor="middle"
            fill="#1434CB"
            fontFamily="Inter, Arial, sans-serif"
            fontWeight="800"
            fontStyle="italic"
            fontSize="11.5"
            letterSpacing="0.04em"
          >
            VISA
          </text>
        </svg>
      </div>

      {/* Mastercard */}
      <div className="h-[24px] px-2.5 border border-[#E2E2E2] bg-white flex items-center justify-center">
        <svg
          width="22"
          height="14"
          viewBox="0 0 24 15"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-label="Mastercard"
        >
          <circle cx="9" cy="7.5" r="5.5" fill="#EB001B" />
          <circle cx="15" cy="7.5" r="5.5" fill="#F79E1B" fillOpacity="0.9" />
        </svg>
      </div>

      {/* AMEX */}
      <div className="h-[24px] px-2 border border-[#E2E2E2] bg-[#006FCF] flex items-center justify-center">
        <svg
          width="26"
          height="10"
          viewBox="0 0 32 12"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-label="American Express"
        >
          <text
            x="16"
            y="9.2"
            textAnchor="middle"
            fill="#FFFFFF"
            fontFamily="Inter, Arial, sans-serif"
            fontWeight="800"
            fontSize="8.5"
            letterSpacing="0.06em"
          >
            AMEX
          </text>
        </svg>
      </div>

      {/* Apple Pay */}
      <div className="h-[24px] px-2.5 border border-[#E2E2E2] bg-white flex items-center justify-center">
        <svg
          width="34"
          height="13"
          viewBox="0 0 42 15"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-label="Apple Pay"
        >
          <path
            d="M7.9 4.8C8.35 4.25 8.65 3.5 8.56 2.75C7.9 2.78 7.08 3.19 6.61 3.74C6.2 4.21 5.83 4.99 5.94 5.72C6.68 5.78 7.45 5.34 7.9 4.8ZM8.55 5.88C7.47 5.82 6.55 6.49 6.04 6.49C5.52 6.49 4.74 5.91 3.88 5.93C2.77 5.95 1.74 6.58 1.18 7.57C0.02 9.58 0.88 12.55 2 14.18C2.55 14.98 3.2 15.87 4.06 15.84C4.88 15.81 5.2 15.31 6.19 15.31C7.18 15.31 7.47 15.84 8.33 15.82C9.22 15.81 9.78 15.01 10.32 14.21C10.95 13.29 11.21 12.4 11.23 12.35C11.21 12.33 9.49 11.67 9.47 9.68C9.45 8.02 10.83 7.22 10.89 7.18C10.11 6.04 8.91 5.91 8.55 5.88Z"
            transform="translate(1, -1.5) scale(0.78)"
            fill="#111111"
          />
          <text
            x="25"
            y="11"
            textAnchor="middle"
            fill="#111111"
            fontFamily="Inter, -apple-system, Arial, sans-serif"
            fontWeight="600"
            fontSize="9.5"
            letterSpacing="-0.01em"
          >
            Pay
          </text>
        </svg>
      </div>
    </div>
  )
}

const CurrencySwitcher: React.FC<CurrencySwitcherProps> = ({
  variant = "topbar",
}) => {
  const { displayCurrency, setDisplayCurrency } = useDisplayCurrency()
  const [mounted, setMounted] = useState(false)
  const [open, setOpen] = useState(false)
  const [shipTo, setShipTo] = useState<string>("AE")

  // Draft modal state committed when clicking "Update Preferences"
  const [draftShipTo, setDraftShipTo] = useState<string>("AE")
  const [draftCurrency, setDraftCurrency] =
    useState<DisplayCurrencyCode>(displayCurrency)

  const latestActivePrefsRef = useRef<{
    country: string
    currency: DisplayCurrencyCode
  }>({
    country: shipTo,
    currency: displayCurrency,
  })
  latestActivePrefsRef.current = {
    country: shipTo,
    currency: displayCurrency,
  }

  useEffect(() => {
    setMounted(true)

    const savedPrefs = readClientPreferencesCookie()
    if (savedPrefs) {
      // Returning visitor: hydrate silently from illusion_prefs cookie without auto-opening
      setShipTo(savedPrefs.country)
      setDraftShipTo(savedPrefs.country)
      setDraftCurrency(savedPrefs.currency)
      if (savedPrefs.currency !== displayCurrency) {
        setDisplayCurrency(savedPrefs.currency)
      }
      try {
        window.localStorage.setItem(
          PREFERENCES_COUNTRY_STORAGE_KEY,
          savedPrefs.country
        )
      } catch {
        // ignore storage errors
      }
      return
    }

    // First-time visitor (no illusion_prefs cookie yet)
    try {
      const storedCountry = window.localStorage.getItem(
        PREFERENCES_COUNTRY_STORAGE_KEY
      )
      if (isValidShippingCountry(storedCountry)) {
        const upper = storedCountry!.trim().toUpperCase()
        setShipTo(upper)
        setDraftShipTo(upper)
      } else {
        const inferred = inferDefaultCountryFromCurrency(displayCurrency)
        setShipTo(inferred)
        setDraftShipTo(inferred)
      }
    } catch {
      const inferred = inferDefaultCountryFromCurrency(displayCurrency)
      setShipTo(inferred)
      setDraftShipTo(inferred)
    }

    if (
      variant === "topbar" &&
      !firstVisitGeoCheckInitiated &&
      !isAutomatedCrawler()
    ) {
      firstVisitGeoCheckInitiated = true

      ;(async () => {
        let detectedCountryCode = "AE"
        const controller = new AbortController()
        const timer = window.setTimeout(() => controller.abort(), 1800)

        try {
          const params = new URLSearchParams(window.location.search)
          const geoTest = params.get("geo_test") || params.get("mock_country")
          const endpoint = geoTest
            ? `/api/geo?country=${encodeURIComponent(geoTest)}`
            : "/api/geo"

          const res = await fetch(endpoint, {
            method: "GET",
            cache: "no-store",
            signal: controller.signal,
          })

          if (res.ok) {
            const data = (await res.json()) as { countryCode?: string }
            if (data?.countryCode) {
              detectedCountryCode = data.countryCode
            }
          }
        } catch {
          // Timeout or network failure -> fall back cleanly to AE / AED
        } finally {
          window.clearTimeout(timer)
        }

        // If visitor already interacted & saved illusion_prefs while geo lookup was in flight, abort auto-open
        if (readClientPreferencesCookie()) {
          return
        }

        const resolved =
          resolvePreferencesFromDetectedCountry(detectedCountryCode)

        setShipTo(resolved.country)
        setDraftShipTo(resolved.country)
        setDraftCurrency(resolved.currency)
        setDisplayCurrency(resolved.currency)

        try {
          window.dispatchEvent(
            new CustomEvent(PREFERENCES_SYNC_EVENT, {
              detail: {
                shipTo: resolved.country,
                currency: resolved.currency,
              },
            })
          )
        } catch {
          // ignore
        }

        setOpen(true)
      })()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Keep multiple CurrencySwitcher instances in sync
  useEffect(() => {
    const handleSync = (e: Event) => {
      const detail = (
        e as CustomEvent<{ shipTo?: string; currency?: DisplayCurrencyCode }>
      ).detail
      if (detail?.shipTo && isValidShippingCountry(detail.shipTo)) {
        setShipTo(detail.shipTo)
      }
    }
    window.addEventListener(PREFERENCES_SYNC_EVENT, handleSync)
    return () => window.removeEventListener(PREFERENCES_SYNC_EVENT, handleSync)
  }, [])

  const openModal = useCallback(() => {
    setDraftShipTo(shipTo)
    setDraftCurrency(displayCurrency)
    setOpen(true)
  }, [shipTo, displayCurrency])

  const handleDismissModal = useCallback(() => {
    // If dismissing the first-visit auto-popup before illusion_prefs cookie exists,
    // persist the currently pre-populated country & currency so the visitor is never pestered again.
    if (!readClientPreferencesCookie()) {
      const current = latestActivePrefsRef.current
      writeClientPreferencesCookie({
        country: current.country,
        currency: current.currency,
        language: "EN",
      })
      setDisplayCurrency(current.currency)
    }
    setOpen(false)
  }, [setDisplayCurrency])

  useEffect(() => {
    if (!open) return

    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleDismissModal()
    }

    window.addEventListener("keydown", onKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [open, handleDismissModal])

  const handleDraftCountryChange = (nextIso2: string) => {
    const country = getShippingCountry(nextIso2)
    setDraftShipTo(country.iso2)
    setDraftCurrency(country.defaultCurrency)
  }

  const handleCommitPreferences = () => {
    const nextPrefs: SavedPreferences = {
      country: getShippingCountry(draftShipTo).iso2,
      currency: draftCurrency,
      language: "EN",
    }
    setShipTo(nextPrefs.country)
    writeClientPreferencesCookie(nextPrefs)
    setDisplayCurrency(nextPrefs.currency)
    setOpen(false)
  }

  const shippingCountries = (
    Array.isArray(SHIPPING_COUNTRIES) ? [...SHIPPING_COUNTRIES] : []
  ).sort((a, b) => a.name.localeCompare(b.name, "en"))

  const currencyOptions = (
    Array.isArray(CURRENCY_PREFERENCE_OPTIONS)
      ? [...CURRENCY_PREFERENCE_OPTIONS]
      : []
  ).sort((a, b) => a.fullLabel.localeCompare(b.fullLabel, "en"))

  const activeCountry = getShippingCountry(shipTo)

  return (
    <>
      {variant === "drawer" ? (
        <div
          className="flex flex-col gap-y-2"
          data-testid="drawer-currency-switcher"
        >
          <span className="text-[10px] uppercase tracking-[0.18em] text-white/55">
            Country / Currency Preferences
          </span>
          <button
            type="button"
            onClick={openModal}
            className="w-full h-10 px-3.5 border border-white/20 bg-transparent hover:border-white text-white flex items-center justify-between text-[11px] uppercase tracking-[0.12em] transition-colors"
          >
            <span className="flex items-center gap-x-2.5">
              <CircularFlag countryCode={activeCountry.iso2} size={16} />
              <span>{activeCountry.name}</span>
            </span>
            <span className="text-white/80">EN | {displayCurrency}</span>
          </button>
        </div>
      ) : (
        <div
          className="relative h-full flex items-center"
          data-testid="header-currency-switcher"
        >
          <button
            type="button"
            onClick={openModal}
            aria-haspopup="dialog"
            aria-expanded={open}
            title={`Country & Currency Preferences (${activeCountry.name} · ${displayCurrency})`}
            className={clx(
              "flex items-center gap-x-2 text-[10.5px] uppercase tracking-[0.12em] text-white hover:opacity-70 transition-opacity py-1 focus:outline-none whitespace-nowrap"
            )}
          >
            <CircularFlag countryCode={activeCountry.iso2} size={16} />
            <span className="text-white/40" aria-hidden="true">
              |
            </span>
            <span>EN</span>
            <span className="text-white/40" aria-hidden="true">
              |
            </span>
            <span>{displayCurrency}</span>
          </button>
        </div>
      )}

      {mounted &&
        createPortal(
          <AnimatePresence>
            {open && (
              <div className="fixed inset-0 z-[140] flex items-center justify-center p-4">
                {/* Zero-Blur Half-Dimmed Black Overlay Backdrop (rgba(0,0,0,0.38)) */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="fixed inset-0 bg-black/[0.38]"
                  onClick={handleDismissModal}
                  data-testid="preferences-modal-backdrop"
                />

                {/* Centered Sharp-Cornered FWRD/REVOLVE Preferences Modal */}
                <motion.div
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="preferences-modal-title"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="relative z-10 w-[92vw] max-w-[460px] bg-[#FFFFFF] text-[#111111] p-8 md:p-10 border-0 shadow-[0_24px_64px_rgba(0,0,0,0.45)] rounded-none"
                >
                  {/* Outer Top-Right CLOSE ✕ Button */}
                  <button
                    type="button"
                    onClick={handleDismissModal}
                    className="absolute -top-7 right-0 text-[11px] font-bold uppercase tracking-[0.12em] text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)] hover:opacity-75 transition-opacity focus:outline-none"
                    data-testid="preferences-modal-close"
                  >
                    CLOSE &nbsp;✕
                  </button>

                  {/* Title */}
                  <h2
                    id="preferences-modal-title"
                    className="text-[17px] font-medium text-[#111111] leading-[1.35] text-left mb-6"
                  >
                    Please Choose Your Country/Region Preferences
                  </h2>

                  {/* 1) ship to */}
                  <div className="border border-[#CCCCCC] px-3.5 pt-2 pb-2.5 mb-3.5 relative bg-white hover:border-black focus-within:border-black transition-colors">
                    <label
                      htmlFor="pref-ship-to"
                      className="block text-[11px] text-[#767676] lowercase leading-none mb-1.5"
                    >
                      ship to
                    </label>
                    <div className="relative flex items-center gap-x-2.5">
                      <CircularFlag countryCode={draftShipTo} size={16} />
                      <select
                        id="pref-ship-to"
                        value={draftShipTo}
                        onChange={(e) =>
                          handleDraftCountryChange(e.target.value)
                        }
                        className="w-full appearance-none bg-transparent text-[13px] uppercase text-[#111111] pr-6 focus:outline-none cursor-pointer"
                      >
                        {shippingCountries.map((country) => (
                          <option key={country.iso2} value={country.iso2}>
                            {country.name}
                          </option>
                        ))}
                      </select>
                      <SelectChevron />
                    </div>
                  </div>

                  {/* 2) language */}
                  <div className="border border-[#CCCCCC] px-3.5 pt-2 pb-2.5 mb-3.5 relative bg-white hover:border-black focus-within:border-black transition-colors">
                    <label
                      htmlFor="pref-language"
                      className="block text-[11px] text-[#767676] lowercase leading-none mb-1.5"
                    >
                      language
                    </label>
                    <div className="relative flex items-center">
                      <select
                        id="pref-language"
                        defaultValue="EN"
                        className="w-full appearance-none bg-transparent text-[13px] uppercase text-[#111111] pr-6 focus:outline-none cursor-pointer"
                      >
                        <option value="EN">ENGLISH</option>
                      </select>
                      <SelectChevron />
                    </div>
                  </div>

                  {/* 3) view currency in */}
                  <div className="border border-[#CCCCCC] px-3.5 pt-2 pb-2.5 mb-3.5 relative bg-white hover:border-black focus-within:border-black transition-colors">
                    <label
                      htmlFor="pref-currency"
                      className="block text-[11px] text-[#767676] lowercase leading-none mb-1.5"
                    >
                      view currency in
                    </label>
                    <div className="relative flex items-center">
                      <select
                        id="pref-currency"
                        value={draftCurrency}
                        onChange={(e) =>
                          setDraftCurrency(
                            e.target.value as DisplayCurrencyCode
                          )
                        }
                        className="w-full appearance-none bg-transparent text-[13px] uppercase text-[#111111] pr-6 focus:outline-none cursor-pointer"
                      >
                        {currencyOptions.map((opt) => (
                          <option key={opt.code} value={opt.code}>
                            {opt.fullLabel}
                          </option>
                        ))}
                      </select>
                      <SelectChevron />
                    </div>
                  </div>

                  {/* Dynamic Shipping & Settlement Note */}
                  <div className="my-4 text-center">
                    <p className="text-[11px] font-bold text-[#111111] leading-snug">
                      {draftShipTo === "AE"
                        ? "COMPLIMENTARY Courier Delivery across the United Arab Emirates"
                        : "Express Worldwide Shipping via DHL Express (AED 99 Flat Rate)"}
                    </p>
                    {draftCurrency !== "AED" && (
                      <p className="mt-1.5 text-[10.5px] text-[#666666] leading-snug">
                        Prices displayed in {draftCurrency} as an estimate; all
                        orders settle in AED.
                      </p>
                    )}
                  </div>

                  {/* Payment Method Vector Badges */}
                  <PaymentBadgesRow />

                  {/* Primary CTA Button */}
                  <button
                    type="button"
                    onClick={handleCommitPreferences}
                    className="w-full h-[46px] bg-[#000000] text-white text-[12px] font-medium tracking-[0.04em] hover:bg-neutral-800 transition-colors focus:outline-none"
                    data-testid="preferences-update-button"
                  >
                    Update Preferences
                  </button>
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  )
}

export default CurrencySwitcher
