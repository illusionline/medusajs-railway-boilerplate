import {
  defineMiddlewares,
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ensureIllusionOrderNumberSequenceOnce } from "../lib/illusion-order-number"

/**
 * 1. Before `POST /store/carts/:id/complete` creates an order row, ensures the global
 *    `illusion_order_number_seq` (calibrated to 1236 -> 29123721 next) and `BEFORE INSERT`
 *    trigger exist in Postgres even if Medusa booted directly without `railway/start.js`.
 * 2. On `GET /store/orders/:id`, ensures `+metadata` is included in `req.query.fields`
 *    even when a client calls `/store/orders/:id` without explicit `fields` query params.
 */
export default defineMiddlewares({
  routes: [
    {
      matcher: "/store/carts/:id/complete",
      method: "POST",
      middlewares: [
        async (
          _req: MedusaRequest,
          _res: MedusaResponse,
          next: MedusaNextFunction
        ) => {
          await ensureIllusionOrderNumberSequenceOnce()
          next()
        },
      ],
    },
    {
      matcher: "/store/orders/:id",
      method: "GET",
      middlewares: [
        async (
          req: MedusaRequest,
          _res: MedusaResponse,
          next: MedusaNextFunction
        ) => {
          await ensureIllusionOrderNumberSequenceOnce()
          const rawFields = req.query?.fields
          if (typeof rawFields === "string") {
            const parts = rawFields
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean)
            const hasMetadata = parts.some(
              (p) => p === "metadata" || p === "+metadata"
            )
            if (!hasMetadata) {
              req.query.fields = [...parts, "+metadata"].join(",")
            }
          } else if (rawFields === undefined) {
            req.query = {
              ...(req.query || {}),
              fields: "+metadata",
            }
          }
          next()
        },
      ],
    },
  ],
})
