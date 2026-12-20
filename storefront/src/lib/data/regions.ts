"use server"

import { sdk } from "@lib/config"
import medusaError from "@lib/util/medusa-error"
import { HttpTypes } from "@medusajs/types"
import { getCacheOptions } from "./cookies"

const REGION_CACHE_TTL_MS = 60_000

let regionCache: {
  map: Map<string, HttpTypes.StoreRegion>
  primaryRegion: HttpTypes.StoreRegion | null
  expiresAt: number
} = {
  map: new Map(),
  primaryRegion: null,
  expiresAt: 0,
}

export const listRegions = async () => {
  const next = {
    revalidate: 60,
    ...(await getCacheOptions("regions")),
  }

  return sdk.client
    .fetch<{ regions: HttpTypes.StoreRegion[] }>(`/store/regions`, {
      method: "GET",
      next,
    })
    .then(({ regions }) => regions)
    .catch(medusaError)
}

export const retrieveRegion = async (id: string) => {
  const next = {
    revalidate: 60,
    ...(await getCacheOptions(["regions", id].join("-"))),
  }

  return sdk.client
    .fetch<{ region: HttpTypes.StoreRegion }>(`/store/regions/${id}`, {
      method: "GET",
      next,
    })
    .then(({ region }) => region)
    .catch(medusaError)
}

export const getRegion = async (countryCode: string) => {
  try {
    const normalizedCode = (countryCode || "ae").trim().toLowerCase()
    const now = Date.now()

    if (
      now < regionCache.expiresAt &&
      regionCache.map.size > 0 &&
      regionCache.map.has(normalizedCode)
    ) {
      return regionCache.map.get(normalizedCode) ?? regionCache.primaryRegion
    }

    const regions = await listRegions()

    if (!regions || regions.length === 0) {
      return null
    }

    const freshMap = new Map<string, HttpTypes.StoreRegion>()
    regions.forEach((region) => {
      region.countries?.forEach((c) => {
        const iso2 = c?.iso_2?.trim().toLowerCase()
        if (iso2) {
          freshMap.set(iso2, region)
        }
      })
    })

    const primaryRegion =
      freshMap.get("ae") ||
      regions.find((r) => r.currency_code?.toLowerCase() === "aed") ||
      regions[0] ||
      null

    regionCache = {
      map: freshMap,
      primaryRegion,
      expiresAt: now + REGION_CACHE_TTL_MS,
    }

    return freshMap.get(normalizedCode) ?? primaryRegion
  } catch {
    return null
  }
}
