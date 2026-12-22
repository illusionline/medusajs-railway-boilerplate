"use client"

import {
  OTHER_PHONE_COUNTRIES_AZ,
  PRIORITY_PHONE_COUNTRIES,
  STRICT_E164_PHONE_REGEX,
  getPhoneCountryByIso2,
  parsePhoneInputForCountry,
  stripDomesticTrunkZero,
} from "@lib/util/phone-countries"
import { ChevronUpDown } from "@medusajs/icons"
import { clx } from "@medusajs/ui"
import React, { useEffect, useId, useRef, useState } from "react"

export type PhoneInputWithCountryCodeProps = {
  name: string
  label?: string
  value: string
  countryCode?: string
  onValueChange: (e164Value: string) => void
  required?: boolean
  autoComplete?: string
  "data-testid"?: string
}

function deriveInitialPhoneState(rawValue: string, addressCountryCode?: string) {
  const fallbackCountry = getPhoneCountryByIso2(addressCountryCode, "AE")
  const trimmed = (rawValue || "").trim()

  if (!trimmed) {
    return {
      iso2: fallbackCountry.iso2,
      nationalDigits: "",
      hasExplicitCountryFromValue: false,
    }
  }

  const parsed = parsePhoneInputForCountry(
    trimmed,
    fallbackCountry.iso2,
    fallbackCountry.iso2
  )

  const differsFromAddressCountry =
    parsed.detectedInternationalPrefix &&
    parsed.country.iso2 !== fallbackCountry.iso2

  return {
    iso2: parsed.country.iso2,
    nationalDigits: parsed.nationalDigits,
    hasExplicitCountryFromValue: differsFromAddressCountry,
  }
}

const PhoneInputWithCountryCode: React.FC<PhoneInputWithCountryCodeProps> = ({
  name,
  label = "Phone",
  value,
  countryCode,
  onValueChange,
  required = true,
  autoComplete = "tel-national",
  "data-testid": dataTestId,
}) => {
  const uniqueId = useId()
  const nationalInputId = `${name}-${uniqueId}-national`
  const prefixSelectId = `${name}-${uniqueId}-prefix`

  const initial = deriveInitialPhoneState(value, countryCode)
  const [selectedIso2, setSelectedIso2] = useState<string>(initial.iso2)
  const [nationalDigits, setNationalDigits] = useState<string>(
    initial.nationalDigits
  )
  const [touched, setTouched] = useState<boolean>(false)

  const nationalInputRef = useRef<HTMLInputElement>(null)
  const hasManualPrefixOverrideRef = useRef<boolean>(false)
  const hasExplicitPrefixFromValueRef = useRef<boolean>(
    initial.hasExplicitCountryFromValue
  )
  const lastEmittedE164Ref = useRef<string>(value || "")
  const prevAddressCountryIsoRef = useRef<string>(
    (countryCode || "").trim().toUpperCase()
  )

  const selectedCountry = getPhoneCountryByIso2(selectedIso2, "AE")
  const combinedE164 = nationalDigits
    ? `+${selectedCountry.dialCode}${nationalDigits}`
    : ""

  const isValidE164 = STRICT_E164_PHONE_REGEX.test(combinedE164)
  const validationMessage = !nationalDigits
    ? required
      ? "Please enter a valid mobile or contact phone number."
      : ""
    : !isValidE164
    ? `Enter a valid phone number (6–15 digits total, e.g. +${selectedCountry.dialCode}501234567).`
    : ""

  // Sync HTML5 constraint validation message on the visible national input
  useEffect(() => {
    if (nationalInputRef.current) {
      nationalInputRef.current.setCustomValidity(validationMessage)
    }
  }, [validationMessage])

  // Sync if parent updates `value` externally (e.g. selecting a saved address or cart hydration)
  useEffect(() => {
    const incoming = (value || "").trim()
    if (incoming === lastEmittedE164Ref.current) {
      return
    }

    lastEmittedE164Ref.current = incoming
    const nextState = deriveInitialPhoneState(incoming, countryCode)
    setSelectedIso2(nextState.iso2)
    setNationalDigits(nextState.nationalDigits)
    hasExplicitPrefixFromValueRef.current =
      nextState.hasExplicitCountryFromValue
    if (!incoming) {
      hasManualPrefixOverrideRef.current = false
    }
  }, [value, countryCode])

  // Smart Auto-Default: sync phone country code when Shipping/Billing Country dropdown changes
  // unless user already manually changed the phone prefix or loaded a distinct +code number
  useEffect(() => {
    const nextAddressIso = (countryCode || "").trim().toUpperCase()
    if (!nextAddressIso || nextAddressIso === prevAddressCountryIsoRef.current) {
      return
    }
    prevAddressCountryIsoRef.current = nextAddressIso

    if (
      hasManualPrefixOverrideRef.current ||
      (hasExplicitPrefixFromValueRef.current && nationalDigits !== "")
    ) {
      return
    }

    const syncedCountry = getPhoneCountryByIso2(nextAddressIso, "AE")
    setSelectedIso2(syncedCountry.iso2)

    const cleanedNational = stripDomesticTrunkZero(
      nationalDigits,
      syncedCountry.dialCode
    )
    if (cleanedNational !== nationalDigits) {
      setNationalDigits(cleanedNational)
    }
    const nextE164 = cleanedNational
      ? `+${syncedCountry.dialCode}${cleanedNational}`
      : ""
    if (nextE164 !== lastEmittedE164Ref.current) {
      lastEmittedE164Ref.current = nextE164
      onValueChange(nextE164)
    }
  }, [countryCode, nationalDigits, onValueChange])

  const handlePrefixChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextIso = e.target.value
    const nextCountry = getPhoneCountryByIso2(nextIso, "AE")
    hasManualPrefixOverrideRef.current = true
    hasExplicitPrefixFromValueRef.current = true
    setSelectedIso2(nextCountry.iso2)

    const cleanedNational = stripDomesticTrunkZero(
      nationalDigits,
      nextCountry.dialCode
    )
    setNationalDigits(cleanedNational)

    const nextE164 = cleanedNational
      ? `+${nextCountry.dialCode}${cleanedNational}`
      : ""
    lastEmittedE164Ref.current = nextE164
    onValueChange(nextE164)
  }

  const handleNationalChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value
    const parsed = parsePhoneInputForCountry(raw, selectedIso2, countryCode)

    if (parsed.detectedInternationalPrefix) {
      setSelectedIso2(parsed.country.iso2)
      hasExplicitPrefixFromValueRef.current = true
    }

    setNationalDigits(parsed.nationalDigits)
    lastEmittedE164Ref.current = parsed.combinedE164
    onValueChange(parsed.combinedE164)
  }

  const showInlineError = touched && Boolean(validationMessage)

  return (
    <div className="flex flex-col w-full">
      {/* Exact E.164 value submitted in FormData (e.g. +96597705300) */}
      <input type="hidden" name={name} value={combinedE164} />
      <input
        type="hidden"
        name={`${name}_dial_code`}
        value={`+${selectedCountry.dialCode}`}
      />

      <div className="flex items-stretch w-full">
        {/* Mandatory Country Calling-Code Selector (Compact 'KW +965' trigger + full 'Country (+Code)' menu) */}
        <div
          className={clx(
            "relative flex items-center justify-between shrink-0 h-11 min-w-[106px] px-3 bg-ui-bg-subtle hover:bg-ui-bg-field-hover border border-r-0 transition-colors",
            showInlineError ? "border-rose-500" : "border-ui-border-base"
          )}
        >
          <span
            aria-hidden="true"
            className="text-[13px] font-medium tracking-[0.02em] text-[#0A0A0A] whitespace-nowrap pr-1 select-none"
          >
            {selectedCountry.iso2} +{selectedCountry.dialCode}
          </span>
          <span
            aria-hidden="true"
            className="text-ui-fg-subtle pointer-events-none flex items-center"
          >
            <ChevronUpDown />
          </span>

          <select
            id={prefixSelectId}
            aria-label="Country calling code"
            value={selectedCountry.iso2}
            onChange={handlePrefixChange}
            required
            data-testid={
              dataTestId ? `${dataTestId}-country-code` : "phone-country-code"
            }
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer appearance-none"
          >
            <optgroup label="Key Markets">
              {PRIORITY_PHONE_COUNTRIES.map((c) => (
                <option key={`prio-${c.iso2}`} value={c.iso2}>
                  {c.name} (+{c.dialCode})
                </option>
              ))}
            </optgroup>
            <optgroup label="All Countries (A–Z)">
              {OTHER_PHONE_COUNTRIES_AZ.map((c) => (
                <option key={c.iso2} value={c.iso2}>
                  {c.name} (+{c.dialCode})
                </option>
              ))}
            </optgroup>
          </select>
        </div>

        {/* National Phone Digits Input with Matching Floating Label */}
        <div className="flex relative z-0 flex-1 min-w-0 txt-compact-medium">
          <input
            ref={nationalInputRef}
            id={nationalInputId}
            name={`${name}_national`}
            type="tel"
            inputMode="numeric"
            autoComplete={autoComplete}
            placeholder=" "
            required={required}
            value={nationalDigits}
            onChange={handleNationalChange}
            onBlur={() => setTouched(true)}
            onInvalid={() => setTouched(true)}
            aria-invalid={showInlineError}
            data-testid={dataTestId}
            className={clx(
              "pt-4 pb-1 block w-full h-11 px-3.5 mt-0 bg-ui-bg-field border appearance-none focus:outline-none focus:ring-0 focus:shadow-borders-interactive-with-active hover:bg-ui-bg-field-hover",
              showInlineError ? "border-rose-500" : "border-ui-border-base"
            )}
          />
          <label
            htmlFor={nationalInputId}
            onClick={() => nationalInputRef.current?.focus()}
            className="flex items-center justify-center mx-2.5 px-1 transition-all absolute duration-300 top-3 -z-1 origin-0 text-ui-fg-subtle pointer-events-none"
          >
            {label}
            {required && <span className="text-rose-500">*</span>}
          </label>
        </div>
      </div>

      {showInlineError && (
        <p
          role="alert"
          data-testid={dataTestId ? `${dataTestId}-error` : "phone-input-error"}
          className="mt-1.5 text-[11.5px] leading-snug text-rose-600"
        >
          {validationMessage}
        </p>
      )}
    </div>
  )
}

export default PhoneInputWithCountryCode
