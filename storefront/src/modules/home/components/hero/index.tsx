import type { CSSProperties } from "react"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { lookupHeroManifestAsset } from "@modules/home/util/hero-manifest"

export type HeroSlide = {
  href?: string
  desktopImage?: string
  desktopWidth?: number
  desktopHeight?: number
  desktopBlurDataURL?: string | null
  mobileImage?: string | null
  mobileWidth?: number
  mobileHeight?: number
  mobileBlurDataURL?: string | null
  objectPosition?: string | null
  imageAlt?: string
  kicker?: string
  title?: string
  subtitle?: string
  ctaLabel?: string
}

export type HeroProps = HeroSlide & {
  slides?: HeroSlide[]
}

const DEFAULT_HERO_IMAGE = "/images/hero-editorial.jpg"

type NormalizedSlide = {
  href: string
  desktopSrc: string
  desktopWidth: number
  desktopHeight: number
  desktopBlurDataURL: string | null
  mobileSrc: string
  mobileWidth: number
  mobileHeight: number
  mobileBlurDataURL: string | null
  objectPosition: string | null
  imageAlt: string
  kicker: string
  title: string
  subtitle: string
  ctaLabel: string
}

function normalizeSlide(raw: HeroSlide): NormalizedSlide {
  const rawDesktop = raw.desktopImage?.trim() || DEFAULT_HERO_IMAGE
  const desktopManifest = lookupHeroManifestAsset(rawDesktop)
  const desktopSrc = desktopManifest?.src || rawDesktop
  const desktopWidth = raw.desktopWidth || desktopManifest?.width || 2880
  const desktopHeight = raw.desktopHeight || desktopManifest?.height || 1440
  const desktopBlurDataURL =
    raw.desktopBlurDataURL ?? desktopManifest?.blurDataURL ?? null

  const rawMobile =
    typeof raw.mobileImage === "string" && raw.mobileImage.trim().length > 0
      ? raw.mobileImage.trim()
      : desktopSrc
  const mobileManifest = lookupHeroManifestAsset(rawMobile)
  const mobileSrc = mobileManifest?.src || rawMobile
  const mobileWidth =
    raw.mobileWidth ||
    mobileManifest?.width ||
    (mobileSrc === desktopSrc ? desktopWidth : 1080)
  const mobileHeight =
    raw.mobileHeight ||
    mobileManifest?.height ||
    (mobileSrc === desktopSrc ? desktopHeight : 1350)
  const mobileBlurDataURL =
    raw.mobileBlurDataURL ??
    mobileManifest?.blurDataURL ??
    (mobileSrc === desktopSrc ? desktopBlurDataURL : null)

  const objectPosition =
    typeof raw.objectPosition === "string" &&
    raw.objectPosition.trim().length > 0
      ? raw.objectPosition.trim()
      : null

  return {
    href: raw.href || "/store",
    desktopSrc,
    desktopWidth,
    desktopHeight,
    desktopBlurDataURL,
    mobileSrc,
    mobileWidth,
    mobileHeight,
    mobileBlurDataURL,
    objectPosition,
    imageAlt: raw.imageAlt || "ILLUSION — Collection I Nocturne",
    kicker: raw.kicker || "COLLECTION I — NOCTURNE",
    title: raw.title || "ARCHITECTURAL\nEVENINGWEAR",
    subtitle:
      raw.subtitle ||
      "Sculpted evening silhouettes crafted\nwith architectural precision.",
    ctaLabel: raw.ctaLabel || "SHOP THE GOWN",
  }
}

function isWebpAsset(src: string): boolean {
  return src.split("?")[0].split("#")[0].toLowerCase().endsWith(".webp")
}

export default function Hero(props: HeroProps) {
  const rawSlides =
    Array.isArray(props.slides) && props.slides.length > 0
      ? props.slides
      : [props]

  const resolvedSlides = rawSlides.map(normalizeSlide)
  const firstSlide = resolvedSlides[0]
  const firstHasDistinctMobile =
    firstSlide.desktopSrc !== firstSlide.mobileSrc

  return (
    <section
      style={{ containerType: "inline-size" }}
      className="relative w-full mt-0 mx-0 px-0 aspect-[4/5] md:aspect-[2/1] overflow-hidden bg-[#0A0A0A] mb-4"
      data-testid="homepage-main-hero"
    >
      {/* Slide 1 ONLY: Hoisted into SSR HTML <head> by React 19 */}
      {firstHasDistinctMobile ? (
        <>
          <link
            rel="preload"
            as="image"
            href={firstSlide.desktopSrc}
            media="(min-width: 768px)"
            fetchPriority="high"
          />
          <link
            rel="preload"
            as="image"
            href={firstSlide.mobileSrc}
            media="(max-width: 767px)"
            fetchPriority="high"
          />
        </>
      ) : (
        <link
          rel="preload"
          as="image"
          href={firstSlide.desktopSrc}
          fetchPriority="high"
        />
      )}

      {resolvedSlides.map((slide, index) => {
        const isFirstSlide = index === 0
        const hasDistinctMobile = slide.desktopSrc !== slide.mobileSrc
        const primaryBlurDataURL =
          slide.desktopBlurDataURL || slide.mobileBlurDataURL

        return (
          <div
            key={`hero-slide-${index}-${slide.desktopSrc}`}
            className={
              isFirstSlide
                ? "relative w-full h-full opacity-100"
                : "absolute inset-0 w-full h-full opacity-0 pointer-events-none"
            }
            style={
              isFirstSlide && primaryBlurDataURL
                ? {
                    backgroundImage: `url(${primaryBlurDataURL})`,
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                  }
                : undefined
            }
          >
            {isFirstSlide &&
              slide.mobileBlurDataURL &&
              slide.mobileBlurDataURL !== primaryBlurDataURL && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 md:hidden bg-cover bg-top"
                  style={{
                    backgroundImage: `url(${slide.mobileBlurDataURL})`,
                  }}
                />
              )}

            <LocalizedClientLink
              href={slide.href}
              aria-label={`${slide.ctaLabel} — ${slide.imageAlt}`}
              tabIndex={isFirstSlide ? undefined : -1}
              className="group relative block w-full h-full"
            >
              {/* Direct Unoptimized Pre-Encoded Q92 WebP via <picture> (Zero /_next/image CPU Re-Transcode) */}
              <picture className="relative block w-full h-full">
                {hasDistinctMobile && (
                  <source
                    media="(min-width: 768px)"
                    srcSet={slide.desktopSrc}
                    type={
                      isWebpAsset(slide.desktopSrc) ? "image/webp" : undefined
                    }
                    width={slide.desktopWidth}
                    height={slide.desktopHeight}
                  />
                )}
                <img
                  src={slide.mobileSrc}
                  alt={slide.imageAlt}
                  width={slide.mobileWidth}
                  height={slide.mobileHeight}
                  loading={isFirstSlide ? "eager" : "lazy"}
                  fetchPriority={isFirstSlide ? "high" : "low"}
                  decoding={isFirstSlide ? "sync" : "async"}
                  style={
                    slide.objectPosition
                      ? ({
                          ["--hero-desktop-object-pos" as string]:
                            slide.objectPosition,
                        } as CSSProperties)
                      : undefined
                  }
                  className={
                    slide.objectPosition
                      ? "block w-full h-full object-cover object-top md:[object-position:var(--hero-desktop-object-pos)] opacity-100"
                      : "block w-full h-full object-cover object-top md:object-center opacity-100"
                  }
                />
              </picture>

              {/* Mobile (<768px) Subtle Bottom-Only Legibility Gradient */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[52%] bg-gradient-to-t from-black/55 via-black/15 to-transparent md:hidden" />

              {/* Desktop/Tablet (>=768px) Whisper-Light Left Safe-Zone Vignette */}
              <div className="pointer-events-none hidden md:block absolute inset-y-0 left-0 w-[40%] bg-gradient-to-r from-black/25 via-transparent to-transparent" />

              {/* Container-Proportional (cqw) Left Safe-Zone Copy Block */}
              <div className="absolute z-10 flex flex-col items-start text-left text-white bottom-7 left-5 right-5 max-w-[85%] md:top-1/2 md:-translate-y-1/2 md:bottom-auto md:left-[4.5%] md:right-auto md:w-[34%] md:max-w-[34%]">
                <span className="block uppercase tracking-[0.20em] text-white/85 leading-none text-[10px] md:[font-size:clamp(9px,0.78cqw,12px)]">
                  {slide.kicker}
                </span>

                {isFirstSlide ? (
                  <h1
                    style={{ fontFamily: "var(--font-editorial)" }}
                    className="font-medium uppercase text-white leading-[1.12] tracking-[0.05em] whitespace-pre-line text-[22px] mt-2 md:[font-size:clamp(16px,2.35cqw,36px)] md:mt-[2.5%]"
                  >
                    {slide.title}
                  </h1>
                ) : (
                  <h2
                    style={{ fontFamily: "var(--font-editorial)" }}
                    className="font-medium uppercase text-white leading-[1.12] tracking-[0.05em] whitespace-pre-line text-[22px] mt-2 md:[font-size:clamp(16px,2.35cqw,36px)] md:mt-[2.5%]"
                  >
                    {slide.title}
                  </h2>
                )}

                <p className="text-white/85 leading-[1.5] whitespace-pre-line text-[12px] mt-2.5 md:[font-size:clamp(10px,0.92cqw,14px)] md:mt-[3.2%] md:max-w-[92%]">
                  {slide.subtitle}
                </p>

                <span className="inline-block uppercase font-medium tracking-[0.14em] text-white underline decoration-[1px] underline-offset-4 text-[11px] mt-4 md:[font-size:clamp(9.5px,0.82cqw,12.5px)] md:mt-[4.5%] group-hover:opacity-75 hover:opacity-75 transition-opacity">
                  {slide.ctaLabel}
                </span>
              </div>
            </LocalizedClientLink>
          </div>
        )
      })}
    </section>
  )
}
