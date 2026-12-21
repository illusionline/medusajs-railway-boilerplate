import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  getNewProductPlacementSetting,
  listMerchandisingProducts,
  MerchandisingAdminProduct,
  NewProductPlacement,
  reverseAllMerchandisingOrder,
  saveMerchandisingOrder,
  setNewProductPlacementSetting,
} from "../../../lib/merchandising"

function buildMerchandisingSummary(
  products: MerchandisingAdminProduct[],
  newProductPlacement: NewProductPlacement
) {
  let publishedCount = 0
  let draftCount = 0
  let lowTestPriceCount = 0

  for (const prod of products) {
    if (prod.status === "published") {
      publishedCount += 1
    } else {
      draftCount += 1
    }
    if (prod.min_aed_price !== null && prod.min_aed_price < 50) {
      lowTestPriceCount += 1
    }
  }

  return {
    products,
    totalCount: products.length,
    publishedCount,
    draftCount,
    lowTestPriceCount,
    newProductPlacement,
  }
}

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  try {
    const [products, newProductPlacement] = await Promise.all([
      listMerchandisingProducts(req.scope),
      getNewProductPlacementSetting(req.scope),
    ])

    res.status(200).json(
      buildMerchandisingSummary(products, newProductPlacement)
    )
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    res.status(500).json({
      success: false,
      message,
    })
  }
}

type MerchandisingPostBody =
  | {
      action: "save_order"
      orderedProductIds?: unknown
    }
  | {
      action: "reverse_all"
    }
  | {
      action: "set_new_product_placement"
      placement?: unknown
    }

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as Partial<MerchandisingPostBody> & {
    action?: string
    orderedProductIds?: unknown
    placement?: unknown
  }

  try {
    if (body.action === "save_order") {
      if (
        !Array.isArray(body.orderedProductIds) ||
        body.orderedProductIds.length === 0
      ) {
        res.status(400).json({
          success: false,
          message:
            "orderedProductIds must be a non-empty array of product IDs.",
        })
        return
      }

      const orderedIds = body.orderedProductIds.map((v) => String(v || ""))
      const [products, newProductPlacement] = await Promise.all([
        saveMerchandisingOrder(req.scope, orderedIds),
        getNewProductPlacementSetting(req.scope),
      ])

      res.status(200).json({
        success: true,
        message: "Saved! Storefront grid order updated.",
        ...buildMerchandisingSummary(products, newProductPlacement),
      })
      return
    }

    if (body.action === "reverse_all") {
      const [products, newProductPlacement] = await Promise.all([
        reverseAllMerchandisingOrder(req.scope),
        getNewProductPlacementSetting(req.scope),
      ])

      res.status(200).json({
        success: true,
        message: "Entire catalog order reversed and saved to storefront.",
        ...buildMerchandisingSummary(products, newProductPlacement),
      })
      return
    }

    if (body.action === "set_new_product_placement") {
      const rawPlacement = String(body.placement || "")
        .trim()
        .toLowerCase()
      if (rawPlacement !== "top" && rawPlacement !== "bottom") {
        res.status(400).json({
          success: false,
          message: 'placement must be either "top" or "bottom".',
        })
        return
      }

      const updatedPlacement = await setNewProductPlacementSetting(
        req.scope,
        rawPlacement as NewProductPlacement
      )

      res.status(200).json({
        success: true,
        newProductPlacement: updatedPlacement,
        message:
          updatedPlacement === "top"
            ? "Newly created products will now land at Top (#1)."
            : "Newly created products will now land at Bottom (End of Catalog).",
      })
      return
    }

    res.status(400).json({
      success: false,
      message:
        'Unsupported action. Expected "save_order", "reverse_all", or "set_new_product_placement".',
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    res.status(500).json({
      success: false,
      message,
    })
  }
}
