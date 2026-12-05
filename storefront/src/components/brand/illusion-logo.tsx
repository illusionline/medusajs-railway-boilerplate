import { clx } from "@medusajs/ui"
import React, { useId } from "react"

export type IllusionLogoProps = {
  /**
   * Rendered SVG height in px. Width scales proportionally: Math.round(height * (290 / 64)).
   * Default navbar height: 26px -> 118px × 26px.
   */
  height?: number
  className?: string
  ariaLabel?: string
}

/**
 * Official ILLUSION House Brand Mark — Verbatim Studio Calibration (290 × 64)
 * - Jost ExtraLight 200 vector hairlines (strokeWidth="2.15"), Tracking 19.5u, O-Pad +5.0
 * - Studio Ring-Light 'O' (cx="224" cy="32" r="16.3") with wide 28-unit pitch-black hollow center
 * - Variant C: Studio Core + Hover Pulse (fill="none" on all circles — never solid disk)
 */
export const IllusionLogo: React.FC<IllusionLogoProps> = ({
  height = 26,
  className,
  ariaLabel = "ILLUSION",
}) => {
  const rawId = useId()
  const uid = rawId.replace(/:/g, "")
  const outerBloomId = `illusion-outer-bloom-${uid}`
  const innerHaloId = `illusion-inner-halo-${uid}`
  const width = Math.round(height * (290 / 64))

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 290 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      overflow="visible"
      role="img"
      aria-label={ariaLabel}
      className={clx("group overflow-visible select-none block shrink-0", className)}
    >
      <defs>
        <filter
          id={outerBloomId}
          filterUnits="userSpaceOnUse"
          x="180"
          y="-24"
          width="112"
          height="112"
          colorInterpolationFilters="sRGB"
        >
          <feGaussianBlur stdDeviation="5.05" />
        </filter>
        <filter
          id={innerHaloId}
          filterUnits="userSpaceOnUse"
          x="180"
          y="-24"
          width="112"
          height="112"
          colorInterpolationFilters="sRGB"
        >
          <feGaussianBlur stdDeviation="2.5" />
        </filter>
      </defs>

      {/* Jost ExtraLight 200 Vector Hairlines */}
      <g
        stroke="#FFFFFF"
        strokeWidth="2.15"
        fill="none"
        strokeLinecap="butt"
        strokeLinejoin="miter"
        strokeMiterlimit="10"
      >
        {/* I #1 */}
        <line x1="8" y1="13" x2="8" y2="51" />

        {/* L #1 */}
        <path d="M 28 13 L 28 51 L 48 51" />

        {/* L #2 */}
        <path d="M 65 13 L 65 51 L 85 51" />

        {/* U */}
        <path d="M 102 13 L 102 36.5 C 102 45.8 108.5 51.4 117.5 51.4 C 126.5 51.4 133 45.8 133 36.5 L 133 13" />

        {/* S */}
        <path d="M 171.5 18.5 C 168.5 14.5 164 12.6 158.5 12.6 C 150.5 12.6 145.8 16.5 145.8 22 C 145.8 27.5 150.8 30.2 159.2 32.2 C 167.6 34.2 172.5 37.2 172.5 43 C 172.5 48.5 167.2 51.4 158.5 51.4 C 151.8 51.4 147 48.6 143.8 43.5" />

        {/* I #2 */}
        <line x1="190" y1="13" x2="190" y2="51" />

        {/* N (after +5.0 O-Pad clearance) */}
        <path d="M 258 51 L 258 13.5 L 283 50.5 L 283 13" />
      </g>

      {/* Studio Ring-Light 'O' (cx="224" cy="32" r="16.3" — wide 28-unit hollow center) */}
      <g fill="none">
        {/* 1) Outer atmospheric bloom (Variant C hover pulse) */}
        <circle
          cx="224"
          cy="32"
          r="16.3"
          stroke="#FFFFFF"
          strokeWidth="6.2"
          fill="none"
          opacity="0.42"
          className="transition-opacity duration-500 ease-out group-hover:opacity-75"
          filter={`url(#${outerBloomId})`}
        />

        {/* 2) Primary optical ring halo (Blur 3.2 Studio calibration) */}
        <circle
          cx="224"
          cy="32"
          r="16.3"
          stroke="#FFFFFF"
          strokeWidth="5.2"
          fill="none"
          opacity="0.85"
          filter={`url(#${innerHaloId})`}
        />

        {/* 3) Crisp illuminated inner LED ring core (Ring 8.8 Studio calibration) */}
        <circle
          cx="224"
          cy="32"
          r="16.3"
          stroke="#FFFFFF"
          strokeWidth="4.58"
          fill="none"
        />
      </g>
    </svg>
  )
}

export default IllusionLogo
