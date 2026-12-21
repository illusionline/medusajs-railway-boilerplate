import { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"
import {
  createRegionsWorkflow,
  createSalesChannelsWorkflow,
  createServiceZonesWorkflow,
  createShippingOptionsWorkflow,
  createShippingProfilesWorkflow,
  createStockLocationsWorkflow,
  deleteRegionsWorkflow,
  deleteServiceZonesWorkflow,
  deleteShippingOptionsWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
  updateRegionsWorkflow,
  updateServiceZonesWorkflow,
  updateShippingOptionsWorkflow,
  updateStoresWorkflow,
} from "@medusajs/medusa/core-flows"

import { ensureIllusionOrderNumberSequence } from "./illusion-order-number"
import { ensureMerchandisingBootstrap } from "./merchandising"

export const UAE_ISO2 = "ae"
export const GCC_ISO2_LIST = ["sa", "kw", "qa", "bh", "om"] as const

export type ActiveShippingOptionSummary = {
  id: string
  name: string
  serviceZoneId: string
  serviceZoneName: string
  countryCount: number
  aedAmount: number
}

export type WorldwideShippingSetupSummary = {
  regionId: string
  regionName: string
  currencyCode: string
  totalCountriesAttached: number
  paymentProviders: string[]
  archivedSecondaryRegions: string[]
  stockLocationId: string
  fulfillmentSetId: string
  shippingProfileId: string
  shippingOptions: ActiveShippingOptionSummary[]
}

type CanonicalShippingTierSpec = {
  zoneName: string
  optionName: string
  optionCode: string
  optionLabel: string
  optionDescription: string
  aedAmount: number
  countries: string[]
}

function areStringSetsEqual(a: string[], b: string[]): boolean {
  const setA = new Set(a.map((v) => v.toLowerCase()))
  const setB = new Set(b.map((v) => v.toLowerCase()))
  if (setA.size !== setB.size) return false
  for (const item of setA) {
    if (!setB.has(item)) return false
  }
  return true
}

/**
 * Idempotently configures ILLUSION's Worldwide AED Region & 3-Tier Flat-Rate Shipping:
 * 1. Consolidates all Medusa ISO-2 countries into ONE primary Worldwide AED Region (`pp_ngenius_ngenius` enabled),
 *    safely detaching countries from and soft-archiving any split secondary AED region (e.g. `"Intl"`).
 * 2. Ensures Stock Location, Default Sales Channel, `manual_manual` Fulfillment Provider, Default Shipping Profile,
 *    and Shipping Fulfillment Set are linked cleanly.
 * 3. Configures strictly 3 geo-scoped Service Zones & customer-visible Flat-Rate AED Shipping Options:
 *    - Zone 1 (`UAE`: `ae`) -> `"Complimentary UAE Courier Delivery"` (`AED 0`)
 *    - Zone 2 (`GCC`: `sa, kw, qa, bh, om`) -> `"GCC Express Delivery"` (`AED 99`)
 *    - Zone 3 (`Worldwide`: all remaining ISO-2 countries) -> `"Worldwide DHL Express"` (`AED 99`)
 */
export async function ensureWorldwideAedShippingSetup(
  container: MedusaContainer
): Promise<WorldwideShippingSetupSummary> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const link = container.resolve(ContainerRegistrationKeys.LINK)

  const storeModuleService = container.resolve(Modules.STORE)
  const salesChannelModuleService = container.resolve(Modules.SALES_CHANNEL)
  const regionModuleService = container.resolve(Modules.REGION)
  const paymentModuleService = container.resolve(Modules.PAYMENT)
  const fulfillmentModuleService = container.resolve(Modules.FULFILLMENT)

  try {
    const seqInfo = await ensureIllusionOrderNumberSequence(container)
    if (seqInfo) {
      logger.info(
        `[Worldwide Shipping Setup] Verified ILLUSION 8-digit order sequence (next order number: ${seqInfo.nextOrderNumber}).`
      )
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    logger.warn(
      `[Worldwide Shipping Setup] Could not verify ILLUSION order sequence trigger: ${msg}`
    )
  }

  try {
    const merchInfo = await ensureMerchandisingBootstrap(container)
    if (merchInfo?.reversedNow) {
      logger.info(
        `[Worldwide Shipping Setup] Reversed initial merchandising sort_rank across ${merchInfo.rankedCount} products.`
      )
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    logger.warn(
      `[Worldwide Shipping Setup] Could not verify merchandising sort_rank bootstrap: ${msg}`
    )
  }

  // ---------------------------------------------------------------------------
  // 1. Ensure Store, Default Sales Channel & AED Supported Currency
  // ---------------------------------------------------------------------------
  const { data: stores } = await query.graph({
    entity: "store",
    fields: [
      "id",
      "default_sales_channel_id",
      "default_location_id",
      "supported_currencies.*",
    ],
  })

  const store = stores?.[0]
  if (!store) {
    throw new Error("[Worldwide Shipping Setup] No Medusa store record found.")
  }

  let defaultSalesChannelId = store.default_sales_channel_id || ""
  if (!defaultSalesChannelId) {
    const namedChannels = await salesChannelModuleService.listSalesChannels({
      name: "Default Sales Channel",
    })
    if (namedChannels.length > 0) {
      defaultSalesChannelId = namedChannels[0].id
    } else {
      const allChannels = await salesChannelModuleService.listSalesChannels()
      if (allChannels.length > 0) {
        defaultSalesChannelId = allChannels[0].id
      } else {
        const { result: createdChannels } = await createSalesChannelsWorkflow(
          container
        ).run({
          input: {
            salesChannelsData: [{ name: "Default Sales Channel" }],
          },
        })
        defaultSalesChannelId = createdChannels[0].id
      }
    }

    await updateStoresWorkflow(container).run({
      input: {
        selector: { id: store.id },
        update: { default_sales_channel_id: defaultSalesChannelId },
      },
    })
  }

  const existingCurrencies = Array.isArray(store.supported_currencies)
    ? store.supported_currencies
    : []
  const hasAedCurrency = existingCurrencies.some(
    (c: any) => String(c?.currency_code || "").toLowerCase() === "aed"
  )
  if (!hasAedCurrency) {
    const hasAnyDefault = existingCurrencies.some((c: any) =>
      Boolean(c?.is_default)
    )
    await storeModuleService.updateStores(store.id, {
      supported_currencies: [
        ...existingCurrencies.map((c: any) => ({
          currency_code: String(c.currency_code).toLowerCase(),
          is_default: Boolean(c.is_default),
        })),
        {
          currency_code: "aed",
          is_default: !hasAnyDefault,
        },
      ],
    } as any)
  }

  // ---------------------------------------------------------------------------
  // 2. Consolidate All Available ISO-2 Countries Into ONE Worldwide AED Region
  // ---------------------------------------------------------------------------
  const allDbCountries = await regionModuleService.listCountries(
    {},
    {
      select: ["iso_2", "display_name", "region_id"],
      take: 500,
    }
  )

  const allIso2Codes = Array.from(
    new Set(
      allDbCountries
        .map((c) => (c.iso_2 || "").trim().toLowerCase())
        .filter((code) => /^[a-z]{2}$/.test(code))
    )
  ).sort()

  if (allIso2Codes.length === 0) {
    throw new Error(
      "[Worldwide Shipping Setup] No ISO-2 countries found in Medusa region_country table."
    )
  }

  const registeredProviders = await paymentModuleService.listPaymentProviders()
  const registeredProviderIds = new Set(registeredProviders.map((p) => p.id))

  const { data: existingRegions } = await query.graph({
    entity: "region",
    fields: [
      "id",
      "name",
      "currency_code",
      "countries.iso_2",
      "payment_providers.id",
    ],
  })

  const activeRegions = Array.isArray(existingRegions) ? existingRegions : []

  // Prefer the existing "AE" AED region (or whichever AED region currently owns "ae")
  let primaryRegion =
    activeRegions.find(
      (r: any) =>
        String(r.currency_code || "").toLowerCase() === "aed" &&
        Array.isArray(r.countries) &&
        r.countries.some(
          (c: any) => String(c?.iso_2 || "").toLowerCase() === "ae"
        )
    ) ||
    activeRegions.find(
      (r: any) =>
        String(r.currency_code || "").toLowerCase() === "aed" &&
        /^ae$/i.test(String(r.name || "").trim())
    ) ||
    activeRegions.find(
      (r: any) => String(r.currency_code || "").toLowerCase() === "aed"
    ) ||
    null

  const archivedSecondaryRegions: string[] = []

  // Detach countries from ALL non-primary regions first so `validateCountries` succeeds cleanly
  for (const other of activeRegions) {
    if (primaryRegion && other.id === primaryRegion.id) continue

    const otherCountries = Array.isArray(other.countries) ? other.countries : []
    if (otherCountries.length > 0) {
      await regionModuleService.updateRegions(other.id, {
        countries: [],
      })
      logger.info(
        `[Worldwide Shipping Setup] Detached ${otherCountries.length} countries from secondary region "${other.name}" (${other.id}).`
      )
    }

    // Soft-archive any secondary split region (e.g. "Intl" or unused seed "Germany") safely
    try {
      await deleteRegionsWorkflow(container).run({
        input: { ids: [other.id] },
      })
      archivedSecondaryRegions.push(`${other.name} (${other.id})`)
      logger.info(
        `[Worldwide Shipping Setup] Archived secondary region "${other.name}" (${other.id}).`
      )
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      logger.warn(
        `[Worldwide Shipping Setup] Kept secondary region "${other.name}" (${other.id}) record intact with 0 countries: ${msg}`
      )
    }
  }

  // Build desired payment providers list for the Worldwide AED Region
  const existingPrimaryProviders = Array.isArray(
    primaryRegion?.payment_providers
  )
    ? primaryRegion.payment_providers
        .map((p: any) => String(p?.id || "").trim())
        .filter((id: string) => Boolean(id) && registeredProviderIds.has(id))
    : []

  const desiredPaymentProviders = Array.from(
    new Set([
      ...(registeredProviderIds.has("pp_ngenius_ngenius")
        ? ["pp_ngenius_ngenius"]
        : []),
      ...existingPrimaryProviders,
    ])
  )
  if (
    desiredPaymentProviders.length === 0 &&
    registeredProviderIds.has("pp_system_default")
  ) {
    desiredPaymentProviders.push("pp_system_default")
  }

  if (!primaryRegion) {
    const { result: createdRegions } = await createRegionsWorkflow(
      container
    ).run({
      input: {
        regions: [
          {
            name: "AE",
            currency_code: "aed",
            countries: allIso2Codes,
            payment_providers: desiredPaymentProviders,
          },
        ],
      },
    })
    const createdPrimary = createdRegions[0] as any
    if (!createdPrimary) {
      throw new Error(
        "[Worldwide Shipping Setup] Failed to create primary Worldwide AED Region."
      )
    }
    primaryRegion = createdPrimary
    logger.info(
      `[Worldwide Shipping Setup] Created primary Worldwide AED Region "${createdPrimary.name}" (${createdPrimary.id}) with ${allIso2Codes.length} countries.`
    )
  } else {
    const currentRegionCountries = Array.isArray(primaryRegion.countries)
      ? primaryRegion.countries
          .map((c: any) => String(c?.iso_2 || "").toLowerCase())
          .filter(Boolean)
      : []

    const countriesMatch = areStringSetsEqual(
      currentRegionCountries,
      allIso2Codes
    )
    const providersMatch = areStringSetsEqual(
      existingPrimaryProviders,
      desiredPaymentProviders
    )

    if (!countriesMatch || !providersMatch) {
      await updateRegionsWorkflow(container).run({
        input: {
          selector: { id: primaryRegion.id },
          update: {
            countries: allIso2Codes,
            payment_providers: desiredPaymentProviders,
          },
        },
      })
      logger.info(
        `[Worldwide Shipping Setup] Updated primary Worldwide AED Region "${primaryRegion.name}" (${primaryRegion.id}) with ${allIso2Codes.length} countries and providers [${desiredPaymentProviders.join(", ")}].`
      )
    }
  }

  if (!primaryRegion) {
    throw new Error(
      "[Worldwide Shipping Setup] Primary Worldwide AED Region could not be resolved."
    )
  }

  // ---------------------------------------------------------------------------
  // 3. Ensure Default Shipping Profile, Stock Location & Shipping Fulfillment Set
  // ---------------------------------------------------------------------------
  const defaultProfiles = await fulfillmentModuleService.listShippingProfiles({
    type: "default",
  })
  let shippingProfile = defaultProfiles[0] || null
  if (!shippingProfile) {
    const allProfiles = await fulfillmentModuleService.listShippingProfiles()
    shippingProfile = allProfiles[0] || null
  }
  if (!shippingProfile) {
    const { result: createdProfiles } = await createShippingProfilesWorkflow(
      container
    ).run({
      input: {
        data: [
          {
            name: "Default Shipping Profile",
            type: "default",
          },
        ],
      },
    })
    shippingProfile = createdProfiles[0]
  }

  const { data: queriedLocations } = await query.graph({
    entity: "stock_location",
    fields: [
      "id",
      "name",
      "sales_channels.id",
      "fulfillment_providers.id",
      "fulfillment_sets.*",
    ],
  })

  const locations = Array.isArray(queriedLocations) ? queriedLocations : []
  let stockLocation: any =
    (store.default_location_id &&
      locations.find((l: any) => l.id === store.default_location_id)) ||
    locations.find(
      (l: any) =>
        Array.isArray(l.fulfillment_sets) &&
        l.fulfillment_sets.some((fs: any) => fs?.type === "shipping")
    ) ||
    locations[0] ||
    null

  if (!stockLocation) {
    const { result: createdLocations } = await createStockLocationsWorkflow(
      container
    ).run({
      input: {
        locations: [
          {
            name: "ILLUSION Dubai Fulfillment",
            address: {
              city: "Dubai",
              country_code: "AE",
              address_1: "Dubai",
            },
          },
        ],
      },
    })
    stockLocation = createdLocations[0]

    await updateStoresWorkflow(container).run({
      input: {
        selector: { id: store.id },
        update: { default_location_id: stockLocation.id },
      },
    })
  } else if (!store.default_location_id) {
    await updateStoresWorkflow(container).run({
      input: {
        selector: { id: store.id },
        update: { default_location_id: stockLocation.id },
      },
    })
  }

  // Ensure Stock Location <-> Default Sales Channel link
  const linkedChannelIds = Array.isArray(stockLocation.sales_channels)
    ? stockLocation.sales_channels.map((sc: any) => sc?.id).filter(Boolean)
    : []
  if (!linkedChannelIds.includes(defaultSalesChannelId)) {
    await linkSalesChannelsToStockLocationWorkflow(container).run({
      input: {
        id: stockLocation.id,
        add: [defaultSalesChannelId],
      },
    })
  }

  // Ensure Stock Location <-> `manual_manual` Fulfillment Provider link
  const linkedFulfillmentProviders = Array.isArray(
    stockLocation.fulfillment_providers
  )
    ? stockLocation.fulfillment_providers
        .map((fp: any) => fp?.id)
        .filter(Boolean)
    : []
  if (!linkedFulfillmentProviders.includes("manual_manual")) {
    try {
      await link.create({
        [Modules.STOCK_LOCATION]: {
          stock_location_id: stockLocation.id,
        },
        [Modules.FULFILLMENT]: {
          fulfillment_provider_id: "manual_manual",
        },
      })
    } catch {
      // Link may already exist
    }
  }

  // Ensure a Shipping Fulfillment Set is linked to Stock Location
  const locationShippingSets = (
    Array.isArray(stockLocation.fulfillment_sets)
      ? stockLocation.fulfillment_sets
      : []
  ).filter((fs: any) => fs && fs.type === "shipping")

  let activeFulfillmentSetId: string
  if (locationShippingSets.length > 0) {
    activeFulfillmentSetId = locationShippingSets[0].id

    // Clean any stale duplicate shipping options on secondary shipping fulfillment sets if any exist
    for (const extraSet of locationShippingSets.slice(1)) {
      const fullExtra = await fulfillmentModuleService.retrieveFulfillmentSet(
        extraSet.id,
        {
          relations: ["service_zones", "service_zones.shipping_options"],
        }
      )
      const extraOptionIds = (fullExtra.service_zones || [])
        .flatMap((sz) => (sz.shipping_options || []).map((so) => so.id))
        .filter(Boolean)
      if (extraOptionIds.length > 0) {
        try {
          await deleteShippingOptionsWorkflow(container).run({
            input: { ids: extraOptionIds },
          })
        } catch (err) {
          logger.warn(
            `[Worldwide Shipping Setup] Warning cleaning extra fulfillment set options: ${
              err instanceof Error ? err.message : String(err)
            }`
          )
        }
      }
    }
  } else {
    const createdSet = await fulfillmentModuleService.createFulfillmentSets({
      name: "ILLUSION Worldwide Delivery",
      type: "shipping",
    })
    activeFulfillmentSetId = createdSet.id

    await link.create({
      [Modules.STOCK_LOCATION]: {
        stock_location_id: stockLocation.id,
      },
      [Modules.FULFILLMENT]: {
        fulfillment_set_id: activeFulfillmentSetId,
      },
    })
  }

  // ---------------------------------------------------------------------------
  // 4. Reconcile the 3 Geo-Scoped Service Zones & Flat-Rate AED Shipping Options
  // ---------------------------------------------------------------------------
  const allIso2Set = new Set(allIso2Codes)
  const uaeCountries = [UAE_ISO2].filter((c) => allIso2Set.has(c))
  const gccCountries = GCC_ISO2_LIST.filter((c) => allIso2Set.has(c))
  const gccSet = new Set<string>(gccCountries)
  const worldwideCountries = allIso2Codes.filter(
    (c) => c !== UAE_ISO2 && !gccSet.has(c)
  )

  const canonicalTiers: CanonicalShippingTierSpec[] = [
    {
      zoneName: "UAE",
      optionName: "Complimentary UAE Courier Delivery",
      optionCode: "uae-complimentary-courier",
      optionLabel: "Complimentary UAE Courier",
      optionDescription:
        "Complimentary courier delivery across the United Arab Emirates (1–2 business days).",
      aedAmount: 0,
      countries: uaeCountries,
    },
    {
      zoneName: "GCC",
      optionName: "GCC Express Delivery",
      optionCode: "gcc-express-delivery",
      optionLabel: "GCC Express",
      optionDescription:
        "Express delivery across Saudi Arabia, Kuwait, Qatar, Bahrain & Oman (2–3 business days).",
      aedAmount: 99,
      countries: gccCountries,
    },
    {
      zoneName: "Worldwide",
      optionName: "Worldwide DHL Express",
      optionCode: "worldwide-dhl-express",
      optionLabel: "Worldwide DHL Express",
      optionDescription:
        "Worldwide DHL Express delivery (2–5 business days from dispatch).",
      aedAmount: 99,
      countries: worldwideCountries,
    },
  ]

  const currentSet = await fulfillmentModuleService.retrieveFulfillmentSet(
    activeFulfillmentSetId,
    {
      relations: [
        "service_zones",
        "service_zones.geo_zones",
        "service_zones.shipping_options",
      ],
    }
  )

  const canonicalZoneNamesLower = new Set(
    canonicalTiers.map((t) => t.zoneName.toLowerCase())
  )

  // Archive any non-canonical legacy Service Zones (e.g. "Germany", "Europe", old partial test zones)
  for (const existingZone of currentSet.service_zones || []) {
    const zoneKey = (existingZone.name || "").trim().toLowerCase()
    if (canonicalZoneNamesLower.has(zoneKey)) {
      continue
    }

    const staleOptionIds = (existingZone.shipping_options || [])
      .map((so) => so.id)
      .filter(Boolean)
    if (staleOptionIds.length > 0) {
      try {
        await deleteShippingOptionsWorkflow(container).run({
          input: { ids: staleOptionIds },
        })
      } catch (err) {
        logger.warn(
          `[Worldwide Shipping Setup] Warning removing stale options on zone "${existingZone.name}": ${
            err instanceof Error ? err.message : String(err)
          }`
        )
      }
    }

    try {
      await deleteServiceZonesWorkflow(container).run({
        input: { ids: [existingZone.id] },
      })
      logger.info(
        `[Worldwide Shipping Setup] Removed legacy service zone "${existingZone.name}" (${existingZone.id}).`
      )
    } catch (err) {
      logger.warn(
        `[Worldwide Shipping Setup] Warning removing legacy service zone "${existingZone.name}": ${
          err instanceof Error ? err.message : String(err)
        }`
      )
    }
  }

  // Re-read fulfillment set after legacy cleanup
  const refreshedSet = await fulfillmentModuleService.retrieveFulfillmentSet(
    activeFulfillmentSetId,
    {
      relations: [
        "service_zones",
        "service_zones.geo_zones",
        "service_zones.shipping_options",
      ],
    }
  )

  const zonesByLowerName = new Map(
    (refreshedSet.service_zones || []).map((z) => [
      (z.name || "").trim().toLowerCase(),
      z,
    ])
  )

  const activeShippingOptionSummaries: ActiveShippingOptionSummary[] = []

  for (const tier of canonicalTiers) {
    if (tier.countries.length === 0) continue

    const targetGeoZones = tier.countries.map((country_code) => ({
      type: "country" as const,
      country_code,
    }))

    let serviceZone = zonesByLowerName.get(tier.zoneName.toLowerCase())

    if (!serviceZone) {
      const { result: createdZones } = await createServiceZonesWorkflow(
        container
      ).run({
        input: {
          data: [
            {
              name: tier.zoneName,
              fulfillment_set_id: activeFulfillmentSetId,
              geo_zones: targetGeoZones,
            },
          ],
        },
      })
      serviceZone = createdZones[0] as any
      logger.info(
        `[Worldwide Shipping Setup] Created service zone "${tier.zoneName}" (${serviceZone!.id}) covering ${tier.countries.length} country/countries.`
      )
    } else {
      const existingCountryGeoCodes = (serviceZone.geo_zones || [])
        .filter((g) => g.type === "country" && Boolean(g.country_code))
        .map((g) => g.country_code.toLowerCase())

      const hasNonCountryZones = (serviceZone.geo_zones || []).some(
        (g) => g.type !== "country"
      )
      const exactGeoMatch =
        !hasNonCountryZones &&
        existingCountryGeoCodes.length === tier.countries.length &&
        areStringSetsEqual(existingCountryGeoCodes, tier.countries)

      if (!exactGeoMatch || serviceZone.name !== tier.zoneName) {
        await updateServiceZonesWorkflow(container).run({
          input: {
            selector: { id: serviceZone.id },
            update: {
              name: tier.zoneName,
              geo_zones: targetGeoZones,
            },
          },
        })
        logger.info(
          `[Worldwide Shipping Setup] Updated service zone "${tier.zoneName}" (${serviceZone.id}) geo_zones (${tier.countries.length} countries).`
        )
      }
    }

    const existingZoneOptions = Array.isArray(serviceZone?.shipping_options)
      ? serviceZone!.shipping_options
      : []

    let canonicalOption =
      existingZoneOptions.find(
        (so) =>
          (so.name || "").trim().toLowerCase() ===
          tier.optionName.toLowerCase()
      ) || null

    // Delete any extra/conflicting options inside this service zone so strictly 1 clean option appears per destination
    const staleInZoneIds = existingZoneOptions
      .filter((so) => !canonicalOption || so.id !== canonicalOption.id)
      .map((so) => so.id)
      .filter(Boolean)

    if (staleInZoneIds.length > 0) {
      try {
        await deleteShippingOptionsWorkflow(container).run({
          input: { ids: staleInZoneIds },
        })
      } catch (err) {
        logger.warn(
          `[Worldwide Shipping Setup] Warning removing stale option(s) in zone "${tier.zoneName}": ${
            err instanceof Error ? err.message : String(err)
          }`
        )
      }
    }

    const optionPrices = [
      {
        currency_code: "aed",
        amount: tier.aedAmount,
      },
      {
        region_id: primaryRegion.id,
        amount: tier.aedAmount,
      },
    ]

    const storeRules = [
      {
        attribute: "enabled_in_store",
        value: "true",
        operator: "eq" as const,
      },
      {
        attribute: "is_return",
        value: "false",
        operator: "eq" as const,
      },
    ]

    if (!canonicalOption) {
      const { result: createdOpts } = await createShippingOptionsWorkflow(
        container
      ).run({
        input: [
          {
            name: tier.optionName,
            price_type: "flat",
            provider_id: "manual_manual",
            service_zone_id: serviceZone!.id,
            shipping_profile_id: shippingProfile.id,
            type: {
              label: tier.optionLabel,
              description: tier.optionDescription,
              code: tier.optionCode,
            },
            prices: optionPrices,
            rules: storeRules,
          },
        ],
      })
      canonicalOption = createdOpts[0] as any
      logger.info(
        `[Worldwide Shipping Setup] Created shipping option "${tier.optionName}" (${canonicalOption!.id}) — AED ${tier.aedAmount}.`
      )
    } else {
      await updateShippingOptionsWorkflow(container).run({
        input: [
          {
            id: canonicalOption.id,
            name: tier.optionName,
            price_type: "flat",
            provider_id: "manual_manual",
            shipping_profile_id: shippingProfile.id,
            type: {
              label: tier.optionLabel,
              description: tier.optionDescription,
              code: tier.optionCode,
            },
            prices: optionPrices,
            rules: storeRules,
          },
        ],
      })
    }

    activeShippingOptionSummaries.push({
      id: canonicalOption!.id,
      name: tier.optionName,
      serviceZoneId: serviceZone!.id,
      serviceZoneName: tier.zoneName,
      countryCount: tier.countries.length,
      aedAmount: tier.aedAmount,
    })
  }

  logger.info(
    `[Worldwide Shipping Setup] Verified Region ${primaryRegion.id} (${allIso2Codes.length} countries, currency=AED) with 3 shipping tiers: ` +
      activeShippingOptionSummaries
        .map(
          (o) =>
            `${o.serviceZoneName}="${o.name}" (AED ${o.aedAmount}, ${o.countryCount} countries)`
        )
        .join(" | ")
  )

  return {
    regionId: primaryRegion.id,
    regionName: primaryRegion.name,
    currencyCode: "aed",
    totalCountriesAttached: allIso2Codes.length,
    paymentProviders: desiredPaymentProviders,
    archivedSecondaryRegions,
    stockLocationId: stockLocation.id,
    fulfillmentSetId: activeFulfillmentSetId,
    shippingProfileId: shippingProfile.id,
    shippingOptions: activeShippingOptionSummaries,
  }
}
