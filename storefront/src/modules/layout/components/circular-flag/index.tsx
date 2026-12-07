import React, { useId } from "react"

type CircularFlagProps = {
  countryCode: string
  size?: number
  className?: string
}

function renderFlagArtwork(iso: string) {
  switch (iso) {
    case "AE": // United Arab Emirates
      return (
        <>
          <rect x="0" y="0" width="20" height="6.67" fill="#00732F" />
          <rect x="0" y="6.67" width="20" height="6.66" fill="#FFFFFF" />
          <rect x="0" y="13.33" width="20" height="6.67" fill="#000000" />
          <rect x="0" y="0" width="5.6" height="20" fill="#CE1126" />
        </>
      )
    case "AT": // Austria
      return (
        <>
          <rect x="0" y="0" width="20" height="6.67" fill="#ED2939" />
          <rect x="0" y="6.67" width="20" height="6.66" fill="#FFFFFF" />
          <rect x="0" y="13.33" width="20" height="6.67" fill="#ED2939" />
        </>
      )
    case "AU": // Australia
      return (
        <>
          <rect width="20" height="20" fill="#00008B" />
          <path d="M0,0 L10,10 M10,0 L0,10" stroke="#FFFFFF" strokeWidth="1.8" />
          <path d="M5,0 V10 M0,5 H10" stroke="#FFFFFF" strokeWidth="2.8" />
          <path d="M5,0 V10 M0,5 H10" stroke="#C8102E" strokeWidth="1.6" />
          <circle cx="5" cy="14.5" r="1.3" fill="#FFFFFF" />
          <circle cx="14.5" cy="5.5" r="0.85" fill="#FFFFFF" />
          <circle cx="16.8" cy="9.2" r="0.85" fill="#FFFFFF" />
          <circle cx="12.5" cy="10" r="0.85" fill="#FFFFFF" />
          <circle cx="14.5" cy="14.8" r="1" fill="#FFFFFF" />
        </>
      )
    case "BE": // Belgium
      return (
        <>
          <rect x="0" y="0" width="6.67" height="20" fill="#000000" />
          <rect x="6.67" y="0" width="6.66" height="20" fill="#FAE042" />
          <rect x="13.33" y="0" width="6.67" height="20" fill="#ED2939" />
        </>
      )
    case "BH": // Bahrain
      return (
        <>
          <rect width="20" height="20" fill="#CE1126" />
          <polygon
            points="0,0 6,0 8,2 6,4 8,6 6,8 8,10 6,12 8,14 6,16 8,18 6,20 0,20"
            fill="#FFFFFF"
          />
        </>
      )
    case "CA": // Canada
      return (
        <>
          <rect x="0" y="0" width="5" height="20" fill="#FF0000" />
          <rect x="5" y="0" width="10" height="20" fill="#FFFFFF" />
          <rect x="15" y="0" width="5" height="20" fill="#FF0000" />
          <polygon
            points="10,5.2 11.1,7.8 13.4,7.4 12,9.8 13,11.2 10.6,11.2 10.6,14.2 9.4,14.2 9.4,11.2 7,11.2 8,9.8 6.6,7.4 8.9,7.8"
            fill="#FF0000"
          />
        </>
      )
    case "CH": // Switzerland
      return (
        <>
          <rect width="20" height="20" fill="#D52B1E" />
          <rect x="8.3" y="4.5" width="3.4" height="11" fill="#FFFFFF" />
          <rect x="4.5" y="8.3" width="11" height="3.4" fill="#FFFFFF" />
        </>
      )
    case "DE": // Germany
      return (
        <>
          <rect x="0" y="0" width="20" height="6.67" fill="#000000" />
          <rect x="0" y="6.67" width="20" height="6.66" fill="#DD0000" />
          <rect x="0" y="13.33" width="20" height="6.67" fill="#FFCE00" />
        </>
      )
    case "ES": // Spain
      return (
        <>
          <rect x="0" y="0" width="20" height="5" fill="#AA151B" />
          <rect x="0" y="5" width="20" height="10" fill="#F1BF00" />
          <rect x="0" y="15" width="20" height="5" fill="#AA151B" />
          <rect x="5.2" y="7.8" width="2.4" height="4.4" fill="#AA151B" />
        </>
      )
    case "FR": // France
      return (
        <>
          <rect x="0" y="0" width="6.67" height="20" fill="#002395" />
          <rect x="6.67" y="0" width="6.66" height="20" fill="#FFFFFF" />
          <rect x="13.33" y="0" width="6.67" height="20" fill="#ED2939" />
        </>
      )
    case "GB": // United Kingdom
      return (
        <>
          <rect width="20" height="20" fill="#012169" />
          <path d="M0,0 L20,20 M20,0 L0,20" stroke="#FFFFFF" strokeWidth="3.6" />
          <path d="M0,0 L20,20 M20,0 L0,20" stroke="#C8102E" strokeWidth="1.8" />
          <path d="M10,0 V20 M0,10 H20" stroke="#FFFFFF" strokeWidth="5.4" />
          <path d="M10,0 V20 M0,10 H20" stroke="#C8102E" strokeWidth="3.2" />
        </>
      )
    case "GR": // Greece
      return (
        <>
          <rect width="20" height="20" fill="#0D5EAF" />
          <rect y="2.22" width="20" height="2.22" fill="#FFFFFF" />
          <rect y="6.66" width="20" height="2.22" fill="#FFFFFF" />
          <rect y="11.11" width="20" height="2.22" fill="#FFFFFF" />
          <rect y="15.55" width="20" height="2.22" fill="#FFFFFF" />
          <rect width="10" height="11.11" fill="#0D5EAF" />
          <rect x="4" y="0" width="2" height="11.11" fill="#FFFFFF" />
          <rect x="0" y="4.45" width="10" height="2.22" fill="#FFFFFF" />
        </>
      )
    case "HK": // Hong Kong
      return (
        <>
          <rect width="20" height="20" fill="#DE2910" />
          <circle cx="10" cy="10" r="4.2" fill="none" stroke="#FFFFFF" strokeWidth="1.5" strokeDasharray="3.6 1.6" />
          <circle cx="10" cy="10" r="1.2" fill="#FFFFFF" />
        </>
      )
    case "IE": // Ireland
      return (
        <>
          <rect x="0" y="0" width="6.67" height="20" fill="#169B62" />
          <rect x="6.67" y="0" width="6.66" height="20" fill="#FFFFFF" />
          <rect x="13.33" y="0" width="6.67" height="20" fill="#FF883E" />
        </>
      )
    case "IT": // Italy
      return (
        <>
          <rect x="0" y="0" width="6.67" height="20" fill="#009246" />
          <rect x="6.67" y="0" width="6.66" height="20" fill="#FFFFFF" />
          <rect x="13.33" y="0" width="6.67" height="20" fill="#CE2B37" />
        </>
      )
    case "JP": // Japan
      return (
        <>
          <rect width="20" height="20" fill="#FFFFFF" />
          <circle cx="10" cy="10" r="5" fill="#BC002D" />
        </>
      )
    case "KW": // Kuwait
      return (
        <>
          <rect x="0" y="0" width="20" height="6.67" fill="#007A3D" />
          <rect x="0" y="6.67" width="20" height="6.66" fill="#FFFFFF" />
          <rect x="0" y="13.33" width="20" height="6.67" fill="#CE1126" />
          <polygon points="0,0 5.8,6.67 5.8,13.33 0,20" fill="#000000" />
        </>
      )
    case "MC": // Monaco
      return (
        <>
          <rect x="0" y="0" width="20" height="10" fill="#CE1126" />
          <rect x="0" y="10" width="20" height="10" fill="#FFFFFF" />
        </>
      )
    case "NL": // Netherlands
      return (
        <>
          <rect x="0" y="0" width="20" height="6.67" fill="#AE1C28" />
          <rect x="0" y="6.67" width="20" height="6.66" fill="#FFFFFF" />
          <rect x="0" y="13.33" width="20" height="6.67" fill="#21468B" />
        </>
      )
    case "OM": // Oman
      return (
        <>
          <rect x="0" y="0" width="20" height="6.67" fill="#FFFFFF" />
          <rect x="0" y="6.67" width="20" height="6.66" fill="#DB161B" />
          <rect x="0" y="13.33" width="20" height="6.67" fill="#008000" />
          <rect x="0" y="0" width="6" height="20" fill="#DB161B" />
        </>
      )
    case "QA": // Qatar
      return (
        <>
          <rect width="20" height="20" fill="#8A1538" />
          <polygon
            points="0,0 6.2,0 7.8,1.25 6.2,2.5 7.8,3.75 6.2,5 7.8,6.25 6.2,7.5 7.8,8.75 6.2,10 7.8,11.25 6.2,12.5 7.8,13.75 6.2,15 7.8,16.25 6.2,17.5 7.8,18.75 6.2,20 0,20"
            fill="#FFFFFF"
          />
        </>
      )
    case "SA": // Saudi Arabia
      return (
        <>
          <rect width="20" height="20" fill="#006C35" />
          <rect x="4.5" y="7.2" width="11" height="2.2" fill="#FFFFFF" opacity="0.92" />
          <rect x="5.5" y="12" width="9" height="1.2" fill="#FFFFFF" />
        </>
      )
    case "SG": // Singapore
      return (
        <>
          <rect x="0" y="0" width="20" height="10" fill="#EF3340" />
          <rect x="0" y="10" width="20" height="10" fill="#FFFFFF" />
          <circle cx="6.2" cy="5.2" r="2.7" fill="#FFFFFF" />
          <circle cx="7.2" cy="5.2" r="2.3" fill="#EF3340" />
          <circle cx="8.6" cy="4.4" r="0.55" fill="#FFFFFF" />
          <circle cx="8.6" cy="6.0" r="0.55" fill="#FFFFFF" />
        </>
      )
    case "US": // United States
      return (
        <>
          <rect width="20" height="20" fill="#B22234" />
          <rect y="2.8" width="20" height="1.6" fill="#FFFFFF" />
          <rect y="6.0" width="20" height="1.6" fill="#FFFFFF" />
          <rect y="9.2" width="20" height="1.6" fill="#FFFFFF" />
          <rect y="12.4" width="20" height="1.6" fill="#FFFFFF" />
          <rect y="15.6" width="20" height="1.6" fill="#FFFFFF" />
          <rect width="10.2" height="10.8" fill="#3C3B6E" />
          <circle cx="3" cy="3.2" r="0.7" fill="#FFFFFF" />
          <circle cx="5.5" cy="3.2" r="0.7" fill="#FFFFFF" />
          <circle cx="8" cy="3.2" r="0.7" fill="#FFFFFF" />
          <circle cx="4.2" cy="5.6" r="0.7" fill="#FFFFFF" />
          <circle cx="6.8" cy="5.6" r="0.7" fill="#FFFFFF" />
          <circle cx="3" cy="8" r="0.7" fill="#FFFFFF" />
          <circle cx="5.5" cy="8" r="0.7" fill="#FFFFFF" />
          <circle cx="8" cy="8" r="0.7" fill="#FFFFFF" />
        </>
      )
    default:
      return <rect width="20" height="20" fill="#222222" />
  }
}

/**
 * Renders a crisp vector circular country flag using an SVG circular clipPath
 * so it displays identically across macOS, Windows, iOS, and Android.
 */
export default function CircularFlag({
  countryCode,
  size = 16,
  className,
}: CircularFlagProps) {
  const rawId = useId()
  const clipId = `flag-clip-${rawId.replace(/:/g, "")}`
  const iso = (countryCode || "AE").trim().toUpperCase()

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="10" cy="10" r="9.5" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>{renderFlagArtwork(iso)}</g>
      <circle
        cx="10"
        cy="10"
        r="9.5"
        fill="none"
        stroke="rgba(255,255,255,0.32)"
        strokeWidth="1"
      />
    </svg>
  )
}
