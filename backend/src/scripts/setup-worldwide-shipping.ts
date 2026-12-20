import { ExecArgs } from "@medusajs/framework/types"
import { ensureWorldwideAedShippingSetup } from "../lib/worldwide-shipping-setup"

export default async function setupWorldwideShippingScript({
  container,
}: ExecArgs) {
  const summary = await ensureWorldwideAedShippingSetup(container)

  // eslint-disable-next-line no-console
  console.log("\n=== ILLUSION WORLDWIDE AED REGION & 3-TIER SHIPPING SUMMARY ===")
  // eslint-disable-next-line no-console
  console.log(
    `Region: ${summary.regionName} (${summary.regionId}) | Currency: ${summary.currencyCode.toUpperCase()} | Countries Attached: ${summary.totalCountriesAttached} | Payment Providers: [${summary.paymentProviders.join(", ")}]`
  )
  // eslint-disable-next-line no-console
  console.table(
    summary.shippingOptions.map((opt) => ({
      zone: opt.serviceZoneName,
      countries: opt.countryCount,
      shippingOption: opt.name,
      optionId: opt.id,
      priceAED: `AED ${opt.aedAmount}`,
    }))
  )
}
