import {
  defineMiddlewares,
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ensureIllusionOrderNumberSequenceOnce } from "../lib/illusion-order-number"

export default defineMiddlewares({
  routes: [
    {
      matcher: "/store/carts/:id/complete",
      methods: ["POST"],
      middlewares: [
        async (
          req: MedusaRequest,
          _res: MedusaResponse,
          next: MedusaNextFunction
        ) => {
          try {
            await ensureIllusionOrderNumberSequenceOnce(req.scope)
          } catch {
            // Never block cart completion
          }
          next()
        },
      ],
    },
    {
      matcher: "/store/orders/:id",
      methods: ["GET"],
      middlewares: [
        async (
          req: MedusaRequest,
          _res: MedusaResponse,
          next: MedusaNextFunction
        ) => {
          try {
            await ensureIllusionOrderNumberSequenceOnce(req.scope)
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
            } else if (rawFields === undefined && req.query) {
              req.query.fields = "+metadata"
            }
          } catch {
            // Never block order retrieval
          }
          next()
        },
      ],
    },
  ],
})
