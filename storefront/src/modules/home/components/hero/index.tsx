import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Image from "next/image"

export type HeroProps = {
  href?: string
  desktopImage?: string
  mobileImage?: string | null
  objectPosition?: string | null
  imageAlt?: string
  kicker?: string
  title?: string
  subtitle?: string
  ctaLabel?: string
}

const DEFAULT_HERO_IMAGE = "/images/hero-editorial.jpg"

export default function Hero({
  href = "/store",
  desktopImage = DEFAULT_HERO_IMAGE,
  mobileImage = null,
  objectPosition = null,
  imageAlt = "ILLUSION — Collection I Nocturne",
  kicker = "COLLECTION I — NOCTURNE",
  title = "ARCHITECTURAL\nEVENINGWEAR",
  subtitle = "Crafted in standard atelier sizing\nand bespoke made-to-measure.",
  ctaLabel = "SHOP THE GOWN",
}: HeroProps) {
  const cleanDesktopSrc = desktopImage?.trim() || DEFAULT_HERO_IMAGE
  const cleanMobileSrc =
    typeof mobileImage === "string" && mobileImage.trim().length > 0
      ? mobileImage.trim()
      : null
  const cleanDesktopObjectPosition =
    typeof objectPosition === "string" && objectPosition.trim().length > 0
      ? objectPosition.trim()
      : null

  const renderSeparateMobileAndDesktop = Boolean(
    cleanMobileSrc || cleanDesktopObjectPosition
  )

  return (
    <section
      style={{ containerType: "inline-size" }}
      className="relative w-full mt-0 mx-0 px-0 aspect-[4/5] md:aspect-[2/1] overflow-hidden bg-[#0A0A0A] mb-4"
      data-testid="homepage-main-hero"
    >
      <LocalizedClientLink
        href={href}
        aria-label={`${ctaLabel} — ${imageAlt}`}
        className="group relative block w-full h-full"
      >
        {renderSeparateMobileAndDesktop ? (
          <>
            {/* Mobile (<768px) 4:5 Portrait Frame */}
            <Image
              src={cleanMobileSrc || cleanDesktopSrc}
              alt={imageAlt}
              fill
              priority
              quality={90}
              sizes="100vw"
              className="object-cover object-top md:hidden"
            />
            {/* Desktop/Tablet (>=768px) 2:1 Campaign Banner Frame */}
            <Image
              src={cleanDesktopSrc}
              alt={imageAlt}
              fill
              priority
              quality={90}
              sizes="100vw"
              style={
                cleanDesktopObjectPosition
                  ? { objectPosition: cleanDesktopObjectPosition }
                  : undefined
              }
              className="hidden md:block object-cover object-center"
            />
          </>
        ) : (
          <Image
            src={cleanDesktopSrc}
            alt={imageAlt}
            fill
            priority
            quality={90}
            sizes="100vw"
            className="object-cover object-top md:object-center"
          />
        )}

        {/* Mobile (<768px) Subtle Bottom-Only Legibility Gradient */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[52%] bg-gradient-to-t from-black/55 via-black/15 to-transparent md:hidden" />

        {/* Desktop/Tablet (>=768px) Whisper-Light Left Safe-Zone Vignette */}
        <div className="pointer-events-none hidden md:block absolute inset-y-0 left-0 w-[40%] bg-gradient-to-r from-black/25 via-transparent to-transparent" />

        {/* Container-Proportional (cqw) Left Safe-Zone Copy Block */}
        <div className="absolute z-10 flex flex-col items-start text-left text-white bottom-7 left-5 right-5 max-w-[85%] md:top-1/2 md:-translate-y-1/2 md:bottom-auto md:left-[4.5%] md:right-auto md:w-[34%] md:max-w-[34%]">
          <span className="block uppercase tracking-[0.20em] text-white/85 leading-none text-[10px] md:[font-size:clamp(9px,0.78cqw,12px)]">
            {kicker}
          </span>

          <h1
            style={{ fontFamily: "var(--font-editorial)" }}
            className="font-medium uppercase text-white leading-[1.12] tracking-[0.05em] whitespace-pre-line text-[22px] mt-2 md:[font-size:clamp(16px,2.35cqw,36px)] md:mt-[2.5%]"
          >
            {title}
          </h1>

          <p className="text-white/85 leading-[1.5] whitespace-pre-line text-[12px] mt-2.5 md:[font-size:clamp(10px,0.92cqw,14px)] md:mt-[3.2%] md:max-w-[92%]">
            {subtitle}
          </p>

          <span className="inline-block uppercase font-medium tracking-[0.14em] text-white underline decoration-[1px] underline-offset-4 text-[11px] mt-4 md:[font-size:clamp(9.5px,0.82cqw,12.5px)] md:mt-[4.5%] group-hover:opacity-75 hover:opacity-75 transition-opacity">
            {ctaLabel}
          </span>
        </div>
      </LocalizedClientLink>
    </section>
  )
}
