import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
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
          "Orders could take up to 1–5 business days processing period depending on availability prior to courier dispatch. Because garment preparation and quality inspection begin upon order confirmation, orders cannot be modified or cancelled once dispatched.",
        ],
      },
      {
        heading: "2. Return Window & AED Store Credit Policy",
        paragraphs: [
          "Eligible unworn, unaltered garments may be requested for return within 15 days of the recorded delivery date for ILLUSIONLINE Store Credit only. We do not issue cash or card refunds for change of mind, styling preference, or incorrect size selection.",
          <>
            <span className="block pl-3.5 -indent-3.5">
              • Approved returns are issued as{" "}
              <strong className="font-semibold text-[#0A0A0A]">
                ILLUSIONLINE Store Credit in United Arab Emirates Dirhams (AED)
              </strong>{" "}
              for the full purchase price of the returned garment(s), with no
              expiration date.
            </span>
            <span className="block pl-3.5 -indent-3.5 mt-2">
              • Original outbound shipping charges ($25 / AED equivalent),
              international customs duties, local import taxes, and return
              courier shipping costs are non-refundable and remain the sole
              responsibility of the client.
            </span>
            <span className="block pl-3.5 -indent-3.5 mt-2">
              • To initiate a return authorization request, email{" "}
              <a
                href="mailto:support@illusionline.com"
                className={inlineLinkClass}
              >
                support@illusionline.com
              </a>{" "}
              within 15 days of delivery with your Order Confirmation number and
              the item(s) you wish to return. Unauthorized parcels sent without
              prior return authorization may be refused upon arrival.
            </span>
          </>,
        ],
      },
      {
        heading: "3. Garment Condition & Security Ribbon Requirements",
        paragraphs: [
          "Please take extreme care when trying on eveningwear. To pass quality inspection and qualify for Store Credit or a Size Exchange, all returned pieces must strictly meet the following conditions:",
          <>
            <span className="block pl-3.5 -indent-3.5">
              •{" "}
              <strong className="font-semibold text-[#0A0A0A]">
                Unworn &amp; Pristine:
              </strong>{" "}
              Unworn, unwashed, unaltered, and free of any makeup, self-tanner,
              fragrance, deodorant marks, snags, or pulls on delicate lace,
              silk, satin, or corsetry.
            </span>
            <span className="block pl-3.5 -indent-3.5 mt-2">
              •{" "}
              <strong className="font-semibold text-[#0A0A0A]">
                Security Ribbon &amp; Original Tags Intact:
              </strong>{" "}
              All original ILLUSION brand hangtags and attached security return
              ribbons must remain completely intact, untampered with, and
              fastened in their original position. Garments returned with the
              security ribbon cut, detached, damaged, or re-tied will strictly
              not be accepted.
            </span>
            <span className="block pl-3.5 -indent-3.5 mt-2">
              •{" "}
              <strong className="font-semibold text-[#0A0A0A]">
                Original Packaging:
              </strong>{" "}
              Returned neatly inside the original ILLUSION protective garment
              packaging/box along with your Order Confirmation reference.
            </span>
          </>,
        ],
      },
      {
        heading: "4. Worldwide Size Exchanges",
        paragraphs: [
          "Clients both within the United Arab Emirates and internationally may request a direct size exchange, subject to the following terms:",
          <>
            <span className="block pl-3.5 -indent-3.5">
              • Size exchanges apply strictly to a{" "}
              <strong className="font-semibold text-[#0A0A0A]">
                different standard size (32–46) of the exact same style and
                color
              </strong>
              , subject to stock availability at the time your returned garment
              arrives and passes quality inspection.
            </span>
            <span className="block pl-3.5 -indent-3.5 mt-2">
              • Return courier shipping, outbound reshipment delivery fees, and
              any applicable destination import duties or taxes on international
              exchange shipments are borne by the client.
            </span>
            <span className="block pl-3.5 -indent-3.5 mt-2">
              • Because inventory cannot be held while a return is in transit,
              if your requested replacement size is no longer available once
              your return is inspected and approved,{" "}
              <strong className="font-semibold text-[#0A0A0A]">
                ILLUSIONLINE Store Credit in AED
              </strong>{" "}
              for the full garment value will be issued automatically so you may
              select another size or silhouette at your convenience.
            </span>
            <span className="block pl-3.5 -indent-3.5 mt-2">
              • Gifted orders may be exchanged for another size or converted to
              Store Credit issued to the original purchaser&apos;s account.
            </span>
          </>,
        ],
      },
      {
        heading: "5. Non-Returnable & Final Sale Items",
        paragraphs: [
          <>
            <span className="block pl-3.5 -indent-3.5">
              • Items explicitly marked{" "}
              <strong className="font-semibold text-[#0A0A0A]">
                FINAL SALE
              </strong>{" "}
              (or archival/promotional clearance pieces designated as
              non-returnable on the product page or at checkout) are not
              eligible for return, Store Credit, or size exchange unless
              verified as faulty upon arrival.
            </span>
            <span className="block pl-3.5 -indent-3.5 mt-2">
              • For strict hygiene protection, bodysuits, intimates, and
              accessories cannot be returned or exchanged.
            </span>
          </>,
        ],
      },
      {
        heading: "6. Quality Inspection & Rejected Returns",
        paragraphs: [
          "Every returned garment undergoes a detailed quality-control inspection upon receipt in Dubai. Initial pickup by a courier agent does not constitute return approval. If an item fails inspection—due to signs of wear, odor/cosmetic transfer, missing original tags, or a detached/tampered security ribbon—ILLUSION reserves the right to decline the return request and ship the garment back to you at your expense. If return redelivery is refused or unclaimed by the client, ILLUSION will retain the parcel for up to three (3) months from the courier's return date, after which unclaimed items may be disposed of and any right to claim the item or credit is waived. We also reserve the right to monitor return patterns and restrict ordering from accounts exhibiting excessive return or wardrobing activity.",
        ],
      },
      {
        heading: "7. Faulty or Incorrectly Fulfilled Items",
        paragraphs: [
          <>
            Each ILLUSION piece is inspected individually prior to dispatch. In
            the unlikely event that you receive a garment with a manufacturing
            defect or an item different from your confirmed order, please notify{" "}
            <a
              href="mailto:support@illusionline.com"
              className={inlineLinkClass}
            >
              support@illusionline.com
            </a>{" "}
            within 48 hours of delivery with clear photographs showing the issue
            and the intact security ribbon still attached. Once received and
            verified by our quality team as a manufacturing fault or fulfillment
            error, ILLUSION will offer a complimentary replacement (subject to
            stock) or a full refund in AED to your original payment
            method—including applicable original shipping charges—in full
            accordance with mandatory consumer rights under UAE law.
          </>,
        ],
      },
      {
        heading: "8. Client Care & Contact Information",
        paragraphs: [
          <>
            For return authorizations, size exchange requests, or order
            assistance, please contact:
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
  "shipping-policy": {
    kicker: "LOGISTICS & DISPATCH",
    title: "Shipping & International Customs Policy",
    updated: "Updated for 2026 Season",
    sections: [
      {
        heading: "1. UAE Courier & Worldwide DHL Express",
        paragraphs: [
          "ILLUSIONLINE provides Complimentary Courier Delivery across the United Arab Emirates (1–2 business days within the UAE & GCC) and Worldwide DHL Express shipping at a flat rate of $25 (2–5 business days internationally). Published preparation and courier transit intervals serve as indicative estimates under standard operating conditions and remain subject to the extended allocation, peak-demand, third-party carrier handover, customs, and force majeure fulfillment provisions set forth in our Terms of Service. Orders could take up to 1–5 business days processing period depending on availability.",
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
          "Orders could take up to 1–5 business days processing period depending on availability prior to dispatch. Estimated transit times following dispatch are 1–2 business days within the United Arab Emirates (Complimentary UAE Courier) and 2–5 business days internationally via Worldwide DHL Express. All processing, dispatch, and transit timeframes referenced across the storefront or client communications are good-faith operational estimates rather than guaranteed delivery dates; during seasonal or promotional peak periods, bespoke or atelier production batch allocations, specialty textile sourcing, quality-assurance re-inspections, payment security verification, or force majeure events outside our reasonable control, order preparation prior to dispatch may take up to 10 weeks from order confirmation, during which active fulfillment period orders remain binding and non-cancellable. Production cannot be expedited for individual orders once placed, any strict event date or delivery deadline must be explicitly agreed upon and confirmed in writing by Client Care prior to order placement, and post-purchase requests or demands to rush fulfillment cannot override our production schedule. Once dispatched, shipments are entrusted to expedited third-party couriers—including DHL Express for international deliveries and Aramex Express for regional shipments—and once handed over to the carrier, ILLUSIONLINE bears no responsibility or liability for subsequent third-party courier transit extensions, operational backlogs, or destination customs clearance delays beyond our control. Risk of loss transfers upon courier handover/delivery in accordance with applicable law. International orders shipped outside the UAE may be subject to import duties, local VAT/GST, and customs clearance fees levied by the destination country, which are the sole responsibility of the recipient. If a recipient refuses customs payment or delivery, any return shipping charges and customs fees billed back to ILLUSION will be deducted from any eligible refund or store credit.",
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
    kicker: "PRIVACY & DATA PROTECTION",
    title: "Privacy Policy",
    updated: "Updated for 2026 Season",
    sections: [
      {
        heading: "1. Data Controller & Overview",
        paragraphs: [
          "This Privacy Policy explains how ILLUSIONLINE CLOTHING TRADING L.L.C (“ILLUSION”, “ILLUSIONLINE”, “we”, “us”, or “our”), registered in Dubai, United Arab Emirates (Trade License No. 1490937), collects, uses, protects, and discloses your personal data when you visit illusionline.com, create an account, place an order, or communicate with our client care team. ILLUSION acts as the Data Controller of your personal information in accordance with UAE Federal Decree-Law No. 45 of 2021 regarding the Protection of Personal Data (UAE PDPL) and, where applicable to international clients, the EU/UK General Data Protection Regulation (GDPR).",
        ],
      },
      {
        heading: "2. Personal Data We Collect",
        paragraphs: [
          "Depending on how you interact with our storefront, we collect only the data necessary to deliver a seamless shopping experience:",
          <>
            <span className="block pl-3.5 -indent-3.5">
              •{" "}
              <strong className="font-semibold text-[#0A0A0A]">
                Identity &amp; Contact Details:
              </strong>{" "}
              Full name, billing address, shipping destination address, email
              address, and telephone number. Where you provide a third
              party&apos;s delivery details (such as sending an order as a
              gift), you confirm that you have obtained their consent to share
              those details for fulfillment.
            </span>
            <span className="block pl-3.5 -indent-3.5 mt-2">
              •{" "}
              <strong className="font-semibold text-[#0A0A0A]">
                Payment &amp; Transaction Records:
              </strong>{" "}
              Order history, selected sizes, bag contents, return/exchange
              records, and payment confirmation identifiers. All credit/debit
              card and Apple Pay transactions are processed directly by PCI-DSS
              certified payment gateway partners (including Network
              International / N-Genius); ILLUSION never collects, views, or
              stores raw payment card numbers or CVV security codes on our
              servers.
            </span>
            <span className="block pl-3.5 -indent-3.5 mt-2">
              •{" "}
              <strong className="font-semibold text-[#0A0A0A]">
                Account &amp; Client Care Communications:
              </strong>{" "}
              Encrypted login credentials, saved delivery preferences, and
              messages exchanged with our team via email (
              <a
                href="mailto:support@illusionline.com"
                className={inlineLinkClass}
              >
                support@illusionline.com
              </a>
              ), WhatsApp, or official social channels (@illusion.line).
            </span>
            <span className="block pl-3.5 -indent-3.5 mt-2">
              •{" "}
              <strong className="font-semibold text-[#0A0A0A]">
                Device, Usage &amp; Country-Level IP Data:
              </strong>{" "}
              Browser type, operating system, pages viewed, and your IP
              address—used for security, fraud prevention, and automatic
              country-level geolocation so we can pre-select your local display
              currency and shipping region upon arrival (we never collect
              precise GPS coordinates).
            </span>
          </>,
        ],
      },
      {
        heading: "3. How & Why We Use Your Data (Lawful Bases)",
        paragraphs: [
          "We process your personal information strictly under recognized legal bases:",
          <>
            <span className="block pl-3.5 -indent-3.5">
              •{" "}
              <strong className="font-semibold text-[#0A0A0A]">
                Contractual Necessity:
              </strong>{" "}
              To process AED checkout settlements, dispatch orders via our UAE
              courier partners and Worldwide DHL Express, manage customs
              documentation, process returns or exchanges, and send essential
              transactional order/tracking updates via email, SMS, or WhatsApp.
            </span>
            <span className="block pl-3.5 -indent-3.5 mt-2">
              •{" "}
              <strong className="font-semibold text-[#0A0A0A]">
                Legitimate Interests:
              </strong>{" "}
              To maintain storefront security, prevent payment fraud or
              unauthorized automated scraping, remember your regional
              preferences, and analyze aggregated site performance to refine our
              collections and digital experience.
            </span>
            <span className="block pl-3.5 -indent-3.5 mt-2">
              •{" "}
              <strong className="font-semibold text-[#0A0A0A]">Consent:</strong>{" "}
              To send editorial lookbooks, new collection announcements, or
              promotional communications where you have opted in (you may
              withdraw consent at any time via the unsubscribe link in any email
              or by contacting{" "}
              <a
                href="mailto:support@illusionline.com"
                className={inlineLinkClass}
              >
                support@illusionline.com
              </a>
              ).
            </span>
            <span className="block pl-3.5 -indent-3.5 mt-2">
              •{" "}
              <strong className="font-semibold text-[#0A0A0A]">
                Legal Obligations:
              </strong>{" "}
              To comply with UAE commercial, accounting, tax, customs, and
              consumer protection regulations or valid legal requests from
              competent authorities.
            </span>
          </>,
        ],
      },
      {
        heading: "4. Cookies & Preference Technologies",
        paragraphs: [
          "Our website uses lightweight first-party cookies and selected analytics technologies grouped into four functions:",
          <>
            <span className="block pl-3.5 -indent-3.5">
              •{" "}
              <strong className="font-semibold text-[#0A0A0A]">
                Strictly Necessary Functionality Cookies:
              </strong>{" "}
              Maintain your active shopping bag, checkout session, and
              authentication state.
            </span>
            <span className="block pl-3.5 -indent-3.5 mt-2">
              •{" "}
              <strong className="font-semibold text-[#0A0A0A]">
                Customer Preference Cookies (illusion_prefs):
              </strong>{" "}
              Remember your selected shipping country, display currency, and
              language so you are not prompted repeatedly on return visits.
            </span>
            <span className="block pl-3.5 -indent-3.5 mt-2">
              •{" "}
              <strong className="font-semibold text-[#0A0A0A]">
                Performance &amp; Analytics Cookies:
              </strong>{" "}
              Help us understand page load reliability, navigation flow, and
              collection popularity in aggregated form.
            </span>
            <span className="block pl-3.5 -indent-3.5 mt-2">
              •{" "}
              <strong className="font-semibold text-[#0A0A0A]">
                Marketing &amp; Social Attribution Cookies:
              </strong>{" "}
              Measure the effectiveness of our editorial campaigns across
              external platforms where enabled.
            </span>
          </>,
          "You may manage or clear cookies at any time through your browser settings; however, disabling strictly necessary cookies may affect shopping bag and checkout functionality.",
        ],
      },
      {
        heading: "5. How We Share Personal Information",
        paragraphs: [
          "ILLUSION never sells or rents client personal data. We share limited data strictly with vetted service providers bound by confidentiality and data-protection obligations who perform core functions on our behalf:",
          <>
            <span className="block pl-3.5 -indent-3.5">
              •{" "}
              <strong className="font-semibold text-[#0A0A0A]">
                Payment Processing:
              </strong>{" "}
              Network International (N-Genius) and acquiring banking
              institutions to authorize and settle AED card payments and detect
              fraud.
            </span>
            <span className="block pl-3.5 -indent-3.5 mt-2">
              •{" "}
              <strong className="font-semibold text-[#0A0A0A]">
                Logistics &amp; Customs Clearance:
              </strong>{" "}
              DHL Express and regional UAE courier partners (such as Aramex /
              Elite) to deliver parcels and clear international customs.
            </span>
            <span className="block pl-3.5 -indent-3.5 mt-2">
              •{" "}
              <strong className="font-semibold text-[#0A0A0A]">
                Cloud Infrastructure &amp; Communications:
              </strong>{" "}
              Secure cloud hosting, transactional email, and client support
              infrastructure required to operate illusionline.com.
            </span>
            <span className="block pl-3.5 -indent-3.5 mt-2">
              •{" "}
              <strong className="font-semibold text-[#0A0A0A]">
                Legal &amp; Corporate Compliance:
              </strong>{" "}
              Government, customs, or regulatory authorities where disclosure is
              mandated by applicable law, or in connection with a corporate
              restructuring subject to equivalent privacy safeguards.
            </span>
          </>,
        ],
      },
      {
        heading: "6. International Data Transfers",
        paragraphs: [
          "Because ILLUSION serves clients worldwide from Dubai, United Arab Emirates, your personal data may be transferred to and processed in the UAE or other jurisdictions where our cloud infrastructure, payment processors, and international courier partners (such as DHL Express) operate. Where data is transferred from the European Economic Area (EEA), the United Kingdom, or other jurisdictions with cross-border transfer rules, we rely on contractual necessity for international order delivery and recognized legal safeguards (such as Standard Contractual Clauses) to protect your information.",
        ],
      },
      {
        heading: "7. Data Security & Retention",
        paragraphs: [
          "All traffic across illusionline.com is encrypted in transit via TLS/HTTPS, with strict access controls governing internal administrative and order-management systems. We retain personal data only for as long as necessary to maintain your active account, fulfill orders and returns, resolve payment or courier disputes, and satisfy mandatory statutory financial record-keeping periods under UAE commercial law, after which personal records are securely deleted or anonymized.",
        ],
      },
      {
        heading: "8. Children's Privacy",
        paragraphs: [
          <>
            Our website and collections are intended for adults aged 18 and
            over. We do not knowingly collect personal information from minors
            under 18. If you believe a minor has submitted personal data to us
            without parental authorization, please contact{" "}
            <a
              href="mailto:support@illusionline.com"
              className={inlineLinkClass}
            >
              support@illusionline.com
            </a>{" "}
            and we will promptly delete the record.
          </>,
        ],
      },
      {
        heading: "9. Your Privacy Rights & Choices",
        paragraphs: [
          "Subject to applicable data protection laws in your jurisdiction (including the UAE PDPL and EU/UK GDPR), you have the right to:",
          <>
            <span className="block pl-3.5 -indent-3.5">
              • Request access to and obtain a readable copy of the personal
              data we hold about you;
            </span>
            <span className="block pl-3.5 -indent-3.5 mt-1.5">
              • Request correction of inaccurate or incomplete personal details;
            </span>
            <span className="block pl-3.5 -indent-3.5 mt-1.5">
              • Request deletion of your personal data (subject to statutory
              retention requirements for completed financial transactions);
            </span>
            <span className="block pl-3.5 -indent-3.5 mt-1.5">
              • Object to or restrict certain processing, or withdraw consent
              for marketing communications at any time.
            </span>
          </>,
          <>
            To exercise any of these rights, email{" "}
            <a
              href="mailto:support@illusionline.com"
              className={inlineLinkClass}
            >
              support@illusionline.com
            </a>{" "}
            from the email address associated with your account or order. For
            your protection, we may verify your identity before fulfilling a
            request and will respond within 30 days in accordance with
            applicable law. If you have an unresolved data-privacy concern, you
            also retain the right to contact the UAE Data Office or the
            supervisory data protection authority in your country of residence.
          </>,
        ],
      },
      {
        heading: "10. Updates & Contact Information",
        paragraphs: [
          "We may update this Privacy Policy periodically to reflect operational, technical, or regulatory developments; the revised version takes effect upon publication on this page.",
          <>
            For any privacy inquiries or data requests, please contact our Data
            Controller team:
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
  const { countryCode, slug } = await props.params

  if (
    slug === "returns" ||
    slug === "returns-policy" ||
    slug === "return-policy"
  ) {
    redirect(`/${countryCode}/policies/refund-policy`)
  }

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
