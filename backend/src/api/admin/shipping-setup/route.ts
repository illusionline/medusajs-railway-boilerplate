import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { ensureWorldwideAedShippingSetup } from "../../../lib/worldwide-shipping-setup"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const [{ data: regions }, { data: shippingOptions }] = await Promise.all([
    query.graph({
      entity: "region",
      fields: [
        "id",
        "name",
        "currency_code",
        "countries.iso_2",
        "payment_providers.id",
      ],
    }),
    query.graph({
      entity: "shipping_option",
      fields: [
        "id",
        "name",
        "price_type",
        "provider_id",
        "service_zone.id",
        "service_zone.name",
        "prices.*",
      ],
    }),
  ])

  res.status(200).json({
    regions: (regions || []).map((r: any) => ({
      id: r.id,
      name: r.name,
      currency_code: r.currency_code,
      countryCount: Array.isArray(r.countries) ? r.countries.length : 0,
      paymentProviders: Array.isArray(r.payment_providers)
        ? r.payment_providers.map((p: any) => p.id)
        : [],
    })),
    shippingOptions: shippingOptions || [],
  })
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const logger = req.scope.resolve(ContainerRegistrationKeys.LOGGER)

  try {
    const summary = await ensureWorldwideAedShippingSetup(req.scope)
    res.status(200).json({
      success: true,
      ...summary,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    logger.error(`[admin/shipping-setup] Failed: ${message}`)
    res.status(500).json({
      success: false,
      message,
    })
  }
}
