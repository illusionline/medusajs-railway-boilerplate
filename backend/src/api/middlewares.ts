import {
  defineMiddlewares,
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ensureIllusionOrderNumberSequenceOnce } from "../lib/illusion-order-number"
import { ensureMerchandisingBootstrapOnce } from "../lib/merchandising"

export default defineMiddlewares({
  routes: [
    {
      matcher: "/store/products",
      methods: ["GET"],
      middlewares: [
        async (
          req: MedusaRequest,
          _res: MedusaResponse,
          next: MedusaNextFunction
        ) => {
          try {
            await ensureMerchandisingBootstrapOnce(req.scope)
            const rawFields = req.query?.fields
            if (typeof rawFields === "string" && rawFields.trim() !== "") {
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
            }
          } catch {
            // Never block product listing
          }
          next()
        },
      ],
    },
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
    {
      matcher: "/admin/orders",
      methods: ["GET"],
      middlewares: [
        async (
          req: MedusaRequest,
          _res: MedusaResponse,
          next: MedusaNextFunction
        ) => {
          try {
            await ensureIllusionOrderNumberSequenceOnce(req.scope)
            const rawQ = req.query?.q
            if (typeof rawQ === "string" && /^#+\d+$/.test(rawQ.trim())) {
              req.query.q = rawQ.trim().replace(/^#+/, "")
            }
            const filterable = (
              req as MedusaRequest & {
                filterableFields?: Record<string, unknown>
              }
            ).filterableFields
            if (
              filterable &&
              typeof filterable.q === "string" &&
              /^#+\d+$/.test(filterable.q.trim())
            ) {
              filterable.q = filterable.q.trim().replace(/^#+/, "")
            }
          } catch {
            // Never block admin orders list/search
          }
          next()
        },
      ],
    },
    {
      matcher: "/admin/orders/:id",
      methods: ["GET"],
      middlewares: [
        async (
          req: MedusaRequest,
          _res: MedusaResponse,
          next: MedusaNextFunction
        ) => {
          try {
            await ensureIllusionOrderNumberSequenceOnce(req.scope)
          } catch {
            // Never block admin order detail
          }
          next()
        },
      ],
    },
    {
      matcher: "/admin/uploads",
      methods: ["POST"],
      bodyParser: {
        sizeLimit: "250mb",
      },
    },
  ],
})
