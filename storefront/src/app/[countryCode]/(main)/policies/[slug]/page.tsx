import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Metadata } from "next"
import { notFound } from "next/navigation"
import React from "react"

type PolicyEntry = {
  kicker: string
  title: string
  updated: string
  sections: Array<{
    heading: string
    paragraphs: React.ReactNode[]
  }>
}

const inlineLinkClass =
  "text-[#0A0A0A] underline underline-offset-4 hover:opacity-70 transition-opacity"

const POLICIES: Record<string, PolicyEntry> = {
  "refund-policy": {
    kicker: "CLIENT POLICY",
    title: "Refund & Returns Policy",
    updated: "Updated for 2026 Season",
    sections: [
      {
        heading: "1. Order Processing & Confirmation",
        paragraphs: [
          "Orders could take up to 1–5 business days processing period depending on availability prior to courier dispatch.",
          "Because garment preparation and quality inspection begin upon order confirmation, orders cannot be modified once dispatched.",
        ],
      },
      {
        heading: "2. Return & Store Credit Eligibility",
        paragraphs: [
          "Eligible unworn, unaltered garments in their original condition with all security tags intact may be requested for return within 7 days of delivery for ILLUSIONLINE Store Credit only (excluding shipping and duties).",
          <>
            To initiate a return authorization request, contact{" "}
            <a href="mailto:support@illusionline.com" className={inlineLinkClass}>
              support@illusionline.com
            </a>{" "}
            with your Order Confirmation number.
          </>,
        ],
      },
    ],
  },
  "shipping-policy": {
    kicker: "LOGISTICS & DISPATCH",
    title: "Shipping & International Customs Policy",
    updated: "Updated for 2026 Season",
    sections: [
      {
        heading: "1. UAE Courier & Worldwide DHL Express",
        paragraphs: [
          "ILLUSIONLINE provides Complimentary Courier Delivery across the United Arab Emirates (1–2 business days within the UAE & GCC) and Worldwide DHL Express shipping at a flat rate of $25 (2–5 business days internationally). Orders could take up to 1–5 business days processing period depending on availability.",
        ],
      },
      {
        heading: "2. International Customs, Duties & Taxes (DDU)",
        paragraphs: [
          "International orders outside the UAE ship DDU (Delivered Duty Unpaid). Destination import duties, local VAT/GST, customs taxes, and brokerage clearance fees are the sole responsibility of the recipient.",
          "Refusal, delay, or non-payment of destination import duties resulting in carrier hold, return-to-origin, or customs abandonment is strictly non-refundable.",
        ],
      },
    ],
  },
  "terms-of-service": {
    kicker: "LEGAL TERMS",
    title: "Terms of Service",
    updated: "Updated for 2026 Season",
    sections: [
      {
        heading: "1. Overview & Acceptance of Terms",
        paragraphs: [
          <>
            Welcome to ILLUSION (illusionline.com), operated by ILLUSIONLINE
            CLOTHING TRADING L.L.C (&ldquo;ILLUSION&rdquo;,
            &ldquo;ILLUSIONLINE&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;, or
            &ldquo;our&rdquo;). By accessing, browsing, or purchasing from our
            website, you agree to be bound by these Terms of Service and our{" "}
            <LocalizedClientLink
              href="/policies/privacy-policy"
              className={inlineLinkClass}
            >
              Privacy Policy
            </LocalizedClientLink>
            . You represent that you are at least 18 years of age (or the age of
            legal majority in your jurisdiction) and possess the legal authority
            to enter into binding contracts. We reserve the right to update
            these Terms at any time by posting the revised version on this page;
            the version published at the time you place an order governs that
            transaction.
          </>,
        ],
      },
      {
        heading: "2. Currency of Settlement (AED) & Pricing",
        paragraphs: [
          "All transactions on ILLUSIONLINE are processed and settled strictly in United Arab Emirates Dirhams (AED). Any foreign currency figures displayed on the storefront (including USD, EUR, GBP, AUD, CAD, SAR, KWD, or QAR) are informational conversions only. Final charges at checkout are processed in AED, and your card-issuing bank determines the applicable foreign exchange conversion rate and any international card processing fees. Prices, product availability, and promotional offers are subject to change without notice. You warrant that you are fully authorized to use the payment method provided at checkout.",
        ],
      },
      {
        heading: "3. Sizing, Fit Selection & Product Representation",
        paragraphs: [
          <>
            Clients are encouraged to consult the Measurement Guide on each
            product page prior to placing an order. For personal sizing
            assistance, contact{" "}
            <a
              href="mailto:support@illusionline.com"
              className={inlineLinkClass}
            >
              support@illusionline.com
            </a>
            . While every effort is made to photograph and describe our
            ready-to-wear eveningwear accurately, slight variations in color or
            sheen may occur due to individual screen calibration and lighting.
            We reserve the right to correct any typographical, pricing, or
            availability errors at any time—including after an order has been
            submitted—and to limit quantities or discontinue styles at our sole
            discretion.
          </>,
        ],
      },
      {
        heading: "4. Orders, Contract Formation & Personal Use",
        paragraphs: [
          "Placing an item in your shopping bag does not reserve inventory. When you submit an order at checkout, you are making an offer to purchase. An automated order confirmation email acknowledges receipt of your order details only; a binding contract of sale is formed solely once payment verification is completed and ILLUSION dispatches your order with a shipment confirmation. We reserve the right to decline or cancel any order prior to dispatch (including for stock discrepancies, pricing errors, or payment security flags), in which case a full refund in AED will be issued to your original payment method. All purchases are strictly for personal, non-commercial use and may not be purchased for commercial resale.",
        ],
      },
      {
        heading: "5. Processing, Worldwide DHL Express & Customs Duties",
        paragraphs: [
          "Orders could take up to 1–5 business days processing period depending on availability prior to dispatch. Estimated transit times following dispatch are 1–2 business days within the United Arab Emirates (Complimentary UAE Courier) and 2–5 business days internationally via Worldwide DHL Express. All delivery timelines are estimates only; ILLUSION is not liable for carrier delays or customs clearance holds outside our control, and risk of loss transfers upon courier handover/delivery in accordance with applicable law. International orders shipped outside the UAE may be subject to import duties, local VAT/GST, and customs clearance fees levied by the destination country, which are the sole responsibility of the recipient. If a recipient refuses customs payment or delivery, any return shipping charges and customs fees billed back to ILLUSION will be deducted from any eligible refund or store credit.",
        ],
      },
      {
        heading: "6. Returns, Exchanges & Security Tags",
        paragraphs: [
          <>
            Returns and exchanges are governed strictly by our{" "}
            <LocalizedClientLink
              href="/policies/refund-policy"
              className={inlineLinkClass}
            >
              Returns &amp; Refund Policy
            </LocalizedClientLink>
            . Due to the delicate nature of luxury eveningwear, eligible items
            must be returned unworn, unwashed, unaltered, free of makeup,
            fragrance, or deodorant marks, and in their original packaging with
            all ILLUSION brand tags and security return ribbons intact and
            untampered with. Removal or tampering with attached security tags
            voids return and exchange eligibility. ILLUSION reserves the right
            to refuse returns that fail quality inspection or to restrict
            ordering from accounts exhibiting excessive return or wardrobing
            activity.
          </>,
        ],
      },
      {
        heading: "7. Intellectual Property",
        paragraphs: [
          "All garment designs, photography, editorial layouts, lookbooks, text, logos, and trademarks displayed on ILLUSIONLINE are the exclusive property of ILLUSIONLINE and its licensors, protected under UAE and international copyright and trademark laws, and may not be reproduced, scraped, modified, distributed, used for AI/machine-learning training, or exploited for any commercial purpose without our prior written consent. Any voluntarily submitted client reviews, styling photos tagged for feature, or product feedback may be used by ILLUSION on a royalty-free, worldwide basis to operate and promote the brand.",
        ],
      },
      {
        heading: "8. Acceptable Use & Account Security",
        paragraphs: [
          "You are responsible for maintaining the confidentiality of your account credentials and for all activities conducted under your account. You agree not to use the website for any unlawful purpose, transmit malicious code, deploy automated scrapers or bots, circumvent site security features, submit fraudulent orders, or abuse payment dispute mechanisms. We reserve the right to suspend or terminate access without notice for any breach of these Terms.",
        ],
      },
      {
        heading: "9. Third-Party Services & External Links",
        paragraphs: [
          "Our storefront may integrate third-party services (including payment gateways such as Network International / N-Genius, courier tracking portals, and social platforms) or links to external websites. Access to third-party tools and links is provided \"as is\" without endorsement, and ILLUSION assumes no liability for the content, privacy practices, or availability of external services.",
        ],
      },
      {
        heading: "10. Disclaimer of Warranties & Limitation of Liability",
        paragraphs: [
          "Except for statutory consumer rights that cannot be excluded under mandatory UAE law, our website and services are provided on an \"as is\" and \"as available\" basis without warranties of uninterrupted or error-free operation. To the fullest extent permitted by applicable law, ILLUSIONLINE CLOTHING TRADING L.L.C, its directors, employees, and service providers shall not be liable for any indirect, incidental, punitive, or consequential damages arising from your use of the website or products purchased, and our total aggregate liability for any claim relating to an order shall not exceed the actual AED purchase price paid by you for the specific product giving rise to the claim.",
        ],
      },
      {
        heading: "11. Indemnification & General Provisions",
        paragraphs: [
          <>
            You agree to indemnify and hold harmless ILLUSIONLINE CLOTHING
            TRADING L.L.C from any third-party claims, losses, or reasonable
            legal fees arising out of your breach of these Terms or violation of
            applicable law. If any provision of these Terms is held
            unenforceable, the remaining provisions shall remain in full force
            and effect. Our failure to enforce any right shall not constitute a
            waiver, and these Terms (together with our{" "}
            <LocalizedClientLink
              href="/policies/privacy-policy"
              className={inlineLinkClass}
            >
              Privacy Policy
            </LocalizedClientLink>{" "}
            and{" "}
            <LocalizedClientLink
              href="/policies/refund-policy"
              className={inlineLinkClass}
            >
              Returns &amp; Refund Policy
            </LocalizedClientLink>
            ) constitute the entire agreement between you and ILLUSION regarding
            your use of the website.
          </>,
        ],
      },
      {
        heading: "12. Governing Law & Contact Information",
        paragraphs: [
          "These Terms of Service and all transactions conducted through illusionline.com are governed by and construed in accordance with the laws of the Emirate of Dubai and the federal laws of the United Arab Emirates, and you consent to the exclusive jurisdiction of the courts of Dubai, UAE.",
          <>
            For client care, sizing inquiries, or questions regarding these
            Terms, please contact:
            <br />
            <strong className="font-semibold text-[#0A0A0A]">
              ILLUSIONLINE CLOTHING TRADING L.L.C
            </strong>
            <br />
            Dubai, United Arab Emirates (Trade License No. 1490937)
            <br />
            Email:{" "}
            <a
              href="mailto:support@illusionline.com"
              className={inlineLinkClass}
            >
              support@illusionline.com
            </a>
            <br />
            Telephone / WhatsApp:{" "}
            <a href="tel:+971551121700" className={inlineLinkClass}>
              +971 55 112 1700
            </a>
          </>,
        ],
      },
    ],
  },
  "privacy-policy": {
    kicker: "DATA PROTECTION",
    title: "Privacy Policy",
    updated: "Updated for 2026 Season",
    sections: [
      {
        heading: "1. Client Information",
        paragraphs: [
          "We collect only the personal information required to process, fulfill, and support your order—including contact details and delivery addresses.",
        ],
      },
      {
        heading: "2. Payment Security",
        paragraphs: [
          "Card and Apple Pay transactions are processed over encrypted PCI-DSS compliant hosted payment infrastructure via Network International (N-Genius Online). ILLUSIONLINE never stores raw payment card numbers.",
        ],
      },
      {
        heading: "3. Concierge & Privacy Inquiries",
        paragraphs: [
          <>
            To request access to or deletion of your personal client profile,
            please contact our team at{" "}
            <a
              href="mailto:support@illusionline.com"
              className={inlineLinkClass}
            >
              support@illusionline.com
            </a>
            .
          </>,
        ],
      },
    ],
  },
}

type Props = {
  params: Promise<{ countryCode: string; slug: string }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { slug } = await props.params
  const policy = POLICIES[slug]
  if (!policy) {
    return { title: "Policy" }
  }
  return {
    title: policy.title,
    description: `${policy.title} — ILLUSION Architectural Eveningwear.`,
  }
}

export default async function PolicyPage(props: Props) {
  const { slug } = await props.params
  const policy = POLICIES[slug]

  if (!policy) {
    notFound()
  }

  return (
    <div className="bg-white text-[#0A0A0A] py-16 md:py-24">
      <div className="max-w-3xl mx-auto px-4 md:px-8">
        <div className="border-b border-[#E5E5E5] pb-8 mb-10">
          <span className="block text-[10px] uppercase tracking-[0.2em] text-[#0A0A0A]/50 mb-3">
            {policy.kicker}
          </span>
          <h1 className="font-editorial text-2xl sm:text-3xl md:text-4xl uppercase tracking-[0.06em] font-medium text-[#0A0A0A]">
            {policy.title}
          </h1>
          <p className="mt-2 text-[11px] uppercase tracking-[0.14em] text-[#0A0A0A]/45">
            {policy.updated}
          </p>
        </div>

        <div className="space-y-10">
          {policy.sections.map((section) => (
            <section key={section.heading} className="space-y-3">
              <h2 className="text-xs uppercase tracking-[0.14em] font-semibold text-[#0A0A0A]">
                {section.heading}
              </h2>
              {section.paragraphs.map((p, idx) => (
                <p
                  key={idx}
                  className="text-xs sm:text-sm leading-relaxed text-[#0A0A0A]/75"
                >
                  {p}
                </p>
              ))}
            </section>
          ))}
        </div>

        <div className="mt-14 pt-8 border-t border-[#E5E5E5] flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs text-[#0A0A0A]/65">
            Questions? Contact{" "}
            <a
              href="mailto:support@illusionline.com"
              className="text-[#0A0A0A] underline underline-offset-4"
            >
              support@illusionline.com
            </a>
          </div>
          <LocalizedClientLink
            href="/store"
            className="px-6 py-3 bg-[#0A0A0A] text-white text-[11px] uppercase tracking-[0.16em] font-medium hover:bg-black/85 transition-colors"
          >
            Continue Shopping
          </LocalizedClientLink>
        </div>
      </div>
    </div>
  )
}
