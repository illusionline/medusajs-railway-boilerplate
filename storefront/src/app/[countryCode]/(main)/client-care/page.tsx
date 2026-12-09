import { EditorialReveal } from "@modules/common/components/motion"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "Client Care & Sizing Guide",
  description:
    "Worldwide DHL Express Shipping, Standard Measurement Guide, and ILLUSION Client Concierge.",
}

export default function ClientCarePage() {
  return (
    <div className="bg-white text-[#0A0A0A] py-16 small:py-24">
      <div className="content-container max-w-4xl">
        <EditorialReveal>
          <span className="block text-[11px] uppercase tracking-[0.2em] text-[#0A0A0A]/50 mb-3">
            ILLUSION
          </span>
          <h1 className="font-editorial text-3xl small:text-5xl font-medium uppercase tracking-[0.06em] text-[#0A0A0A] mb-6">
            Client Care &amp; Sizing Guide
          </h1>
          <p className="text-sm small:text-base text-[#0A0A0A]/70 leading-relaxed max-w-2xl">
            Every ILLUSION silhouette is cut with architectural precision and
            inspected individually prior to dispatch.
          </p>
        </EditorialReveal>

        <div className="mt-16 divide-y divide-[#0A0A0A]/15 border-t border-b border-[#0A0A0A]/15">
          {/* Worldwide DHL Express Shipping */}
          <EditorialReveal>
            <section id="shipping" className="py-12 small:py-16 scroll-mt-24">
              <div className="grid grid-cols-1 small:grid-cols-[260px_1fr] gap-8">
                <div>
                  <span className="text-[10px] uppercase tracking-[0.26em] text-[#0A0A0A]/45 block mb-2">
                    01 / Logistics
                  </span>
                  <h2 className="font-display text-2xl small:text-3xl font-light text-[#0A0A0A]">
                    Worldwide DHL Express Shipping
                  </h2>
                </div>
                <div className="space-y-4 text-sm text-[#0A0A0A]/75 leading-relaxed">
                  <p>
                    All ILLUSION orders ship via{" "}
                    <strong className="font-medium text-[#0A0A0A]">
                      DHL Express Worldwide
                    </strong>{" "}
                    in protective structured garment packaging.
                  </p>
                  <ul className="space-y-2 text-xs text-[#0A0A0A]/70 border-l border-[#0A0A0A]/20 pl-4">
                    <li>
                      <strong className="text-[#0A0A0A] font-medium">
                        UAE &amp; GCC:
                      </strong>{" "}
                      1–2 business days from dispatch.
                    </li>
                    <li>
                      <strong className="text-[#0A0A0A] font-medium">
                        International:
                      </strong>{" "}
                      2–5 business days via DHL Express Air.
                    </li>
                  </ul>
                  <p className="text-xs text-[#0A0A0A]/55">
                    Processing Time: Orders could take up to 1–5 business days
                    processing period depending on availability.
                  </p>
                </div>
              </div>
            </section>
          </EditorialReveal>

          {/* Standard Sizing & Measurement Guide */}
          <EditorialReveal>
            <section id="sizing" className="py-12 small:py-16 scroll-mt-24">
              <div className="grid grid-cols-1 small:grid-cols-[260px_1fr] gap-8">
                <div>
                  <span className="text-[10px] uppercase tracking-[0.26em] text-[#0A0A0A]/45 block mb-2">
                    02 / Fit &amp; Sizing
                  </span>
                  <h2 className="font-display text-2xl small:text-3xl font-light text-[#0A0A0A]">
                    Measurement Guide
                  </h2>
                </div>
                <div className="space-y-5 text-sm text-[#0A0A0A]/75 leading-relaxed">
                  <p>
                    ILLUSION eveningwear is offered in standard sizes{" "}
                    <strong className="font-medium text-[#0A0A0A]">
                      32 – 46
                    </strong>
                    . Measure over light undergarments using a soft measuring
                    tape held snug and parallel to the floor to select your
                    exact size from the Size Guide on any product page:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                    <div className="p-4 border border-[#0A0A0A]/10 bg-[#F2EFE9]/40">
                      <span className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#0A0A0A] block mb-1">
                        1. Bust
                      </span>
                      <p className="text-xs text-[#0A0A0A]/65">
                        Measure around the fullest part of your bust, keeping
                        the tape level across your back.
                      </p>
                    </div>
                    <div className="p-4 border border-[#0A0A0A]/10 bg-[#F2EFE9]/40">
                      <span className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#0A0A0A] block mb-1">
                        2. Waist
                      </span>
                      <p className="text-xs text-[#0A0A0A]/65">
                        Measure around your natural waistline without drawing
                        the tape tight.
                      </p>
                    </div>
                    <div className="p-4 border border-[#0A0A0A]/10 bg-[#F2EFE9]/40">
                      <span className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#0A0A0A] block mb-1">
                        3. Hips
                      </span>
                      <p className="text-xs text-[#0A0A0A]/65">
                        Stand with feet together and measure around the fullest
                        part of your hips.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </EditorialReveal>

          {/* Client Concierge */}
          <EditorialReveal>
            <section id="concierge" className="py-12 small:py-16 scroll-mt-24">
              <div className="grid grid-cols-1 small:grid-cols-[260px_1fr] gap-8">
                <div>
                  <span className="text-[10px] uppercase tracking-[0.26em] text-[#0A0A0A]/45 block mb-2">
                    03 / Private Assistance
                  </span>
                  <h2 className="font-display text-2xl small:text-3xl font-light text-[#0A0A0A]">
                    Client Concierge
                  </h2>
                </div>
                <div className="space-y-4 text-sm text-[#0A0A0A]/75 leading-relaxed">
                  <p>
                    Our Client Concierge assists with red-carpet or gala event
                    timelines, standard sizing guidance, and collection
                    inquiries.
                  </p>
                  <div className="p-5 border border-[#0A0A0A]/15 bg-[#0A0A0A] text-[#FAF9F6] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <span className="text-[10px] uppercase tracking-[0.24em] text-[#FAF9F6]/55 block mb-1">
                        Client Direct Desk
                      </span>
                      <a
                        href="mailto:support@illusionline.com"
                        className="font-editorial text-base uppercase tracking-[0.08em] text-white hover:opacity-80 transition-opacity"
                      >
                        support@illusionline.com
                      </a>
                    </div>
                    <LocalizedClientLink
                      href="/store"
                      className="px-6 py-3 border border-[#FAF9F6]/30 text-[11px] uppercase tracking-[0.22em] text-[#FAF9F6] hover:bg-[#FAF9F6] hover:text-[#0A0A0A] transition-colors text-center"
                    >
                      Explore Eveningwear
                    </LocalizedClientLink>
                  </div>
                </div>
              </div>
            </section>
          </EditorialReveal>
        </div>
      </div>
    </div>
  )
}
