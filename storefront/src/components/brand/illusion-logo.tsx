import { clx } from "@medusajs/ui"
import React from "react"

export type IllusionLogoProps = {
  /**
   * Target logo height in px (default: 26px navbar height).
   * Scales real Jost ExtraLight (200) typography and the crisp fat 'O' ring proportionally.
   */
  height?: number
  className?: string
  ariaLabel?: string
}

/**
 * Official ILLUSION House Brand Mark
 * - Real Jost ExtraLight (`fontWeight: 200`, `var(--font-jost)`) for `ILLUSI` and `N`
 *   so every glyph shares an exact cap-line and baseline with zero stroke/miter distortion.
 * - Crisp, halo-free SVG fat `'O'` ring (`strokeWidth="14"`, `r="19"` on `64×64` viewBox,
 *   zero `<filter>` / blur elements) balanced symmetrically between `I` and `N`.
 */
export const IllusionLogo: React.FC<IllusionLogoProps> = ({
  height = 26,
  className,
  ariaLabel = "ILLUSION",
}) => {
  const fontSizePx =
    height === 26 ? 25 : Math.round(height * (25 / 26) * 10) / 10
  const ringSvgSizePx = height === 26 ? 26 : Math.round(height * 10) / 10

  const textStyle: React.CSSProperties = {
    fontFamily: "var(--font-jost), Jost, sans-serif",
    fontWeight: 200,
    fontSize: `${fontSizePx}px`,
    lineHeight: 1,
    color: "#FFFFFF",
    WebkitFontSmoothing: "antialiased",
    MozOsxFontSmoothing: "grayscale",
  }

  return (
    <span
      role="img"
      aria-label={ariaLabel}
      style={{ height: `${height}px` }}
      className={clx(
        "inline-flex items-center justify-center select-none leading-none text-white whitespace-nowrap shrink-0",
        className
      )}
    >
      {/* Left segment: ILLUSI (cancel trailing letter-spacing after final 'I' so I—O and O—N are symmetric) */}
      <span
        aria-hidden="true"
        style={{
          ...textStyle,
          letterSpacing: "0.20em",
          marginRight: "-0.20em",
        }}
        className="uppercase"
      >
        ILLUSI
      </span>

      {/* Signature Crisp Fat Ring 'O' — Zero Blur, Zero Halo */}
      <svg
        width={ringSvgSizePx}
        height={ringSvgSizePx}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        style={{
          fontSize: `${fontSizePx}px`,
          marginLeft: "0.08em",
          marginRight: "0.08em",
        }}
        className="block shrink-0 overflow-visible"
      >
        <circle
          cx="32"
          cy="32"
          r="19"
          stroke="#FFFFFF"
          strokeWidth="14"
          fill="none"
        />
      </svg>

      {/* Right segment: N */}
      <span
        aria-hidden="true"
        style={{
          ...textStyle,
          letterSpacing: "0em",
          display: "inline-block",
          transform: "scaleX(0.85)",
          transformOrigin: "left center",
        }}
        className="uppercase"
      >
        N
      </span>
    </span>
  )
}

export default IllusionLogo
