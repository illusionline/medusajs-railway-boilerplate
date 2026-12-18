import {
  PRIMARY_PRODUCTION_ORIGIN,
  resolveSeoDomainContext,
} from "@lib/util/seo-domain"
import type { MetadataRoute } from "next"

export const dynamic = "force-dynamic"

export default async function robots(): Promise<MetadataRoute.Robots> {
  const { isProductionPrimaryDomain } = await resolveSeoDomainContext()

  if (!isProductionPrimaryDomain) {
    return {
      rules: {
        userAgent: "*",
        disallow: "/",
      },
    }
  }

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/*/cart",
        "/*/checkout",
        "/*/account",
        "/*/reset-password",
        "/*/order/",
      ],
    },
    sitemap: `${PRIMARY_PRODUCTION_ORIGIN}/sitemap.xml`,
  }
}
