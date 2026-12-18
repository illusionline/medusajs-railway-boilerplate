import { DisplayCurrencyProvider } from "@lib/context/display-currency-context"
import { getDisplayCurrencySnapshot } from "@lib/util/fx-display"
import { resolveSeoDomainContext } from "@lib/util/seo-domain"
import EditorialFontController from "@modules/common/components/editorial-font-controller"
import { Metadata } from "next"
import { Cormorant_Garamond, Inter, Jost } from "next/font/google"
import { Suspense } from "react"
import "styles/globals.css"

const inter = Inter({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  variable: "--font-sans",
  display: "swap",
})

const cormorantGaramond = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-serif",
  display: "swap",
})

const jost = Jost({
  subsets: ["latin"],
  weight: ["200", "300"],
  variable: "--font-jost",
  display: "swap",
})

export async function generateMetadata(): Promise<Metadata> {
  const { isProductionPrimaryDomain, metadataBaseUrl } =
    await resolveSeoDomainContext()

  return {
    metadataBase: new URL(metadataBaseUrl),
    title: {
      default: "ILLUSION — Eveningwear & Ready-to-Wear",
      template: "%s | ILLUSION — Eveningwear & Ready-to-Wear",
    },
    description:
      "ILLUSION (@illusion.line) — Official Online Store at illusionline.com. Architectural Ready-to-Wear Eveningwear.",
    icons: {
      icon: [
        { url: "/favicon-80.png?v=3", sizes: "80x80", type: "image/png" },
        { url: "/favicon-32.png?v=3", sizes: "32x32", type: "image/png" },
      ],
      shortcut: ["/favicon-80.png?v=3"],
      apple: [
        {
          url: "/apple-touch-icon.png?v=3",
          sizes: "180x180",
          type: "image/png",
        },
      ],
    },
    robots: isProductionPrimaryDomain
      ? {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-image-preview": "large",
            "max-snippet": -1,
          },
        }
      : {
          index: false,
          follow: false,
          nocache: true,
          googleBot: {
            index: false,
            follow: false,
            noimageindex: true,
          },
        },
  }
}

export default async function RootLayout(props: { children: React.ReactNode }) {
  const { displayCurrency, rates } = await getDisplayCurrencySnapshot()

  return (
    <html
      lang="en"
      data-mode="light"
      className={`${inter.variable} ${cormorantGaramond.variable} ${jost.variable}`}
    >
      <body className="bg-white text-[#0A0A0A] font-sans antialiased">
        <Suspense fallback={null}>
          <EditorialFontController />
        </Suspense>
        <DisplayCurrencyProvider
          initialCurrency={displayCurrency}
          rates={rates}
        >
          <main className="relative min-h-screen bg-white">
            {props.children}
          </main>
        </DisplayCurrencyProvider>
      </body>
    </html>
  )
}
