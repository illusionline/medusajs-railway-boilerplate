import { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"

export const STRICT_E164_REGEX = /^\+[1-9]\d{6,14}$/

/**
 * Comprehensive ISO 3166-1 alpha-2 -> ITU-T E.164 country calling code map (digits only, no '+').
 */
export const ISO2_TO_DIAL_CODE: Record<string, string> = {
  ad: "376",
  ae: "971",
  af: "93",
  ag: "1",
  ai: "1",
  al: "355",
  am: "374",
  ao: "244",
  ar: "54",
  as: "1",
  at: "43",
  au: "61",
  aw: "297",
  ax: "358",
  az: "994",
  ba: "387",
  bb: "1",
  bd: "880",
  be: "32",
  bf: "226",
  bg: "359",
  bh: "973",
  bi: "257",
  bj: "229",
  bl: "590",
  bm: "1",
  bn: "673",
  bo: "591",
  bq: "599",
  br: "55",
  bs: "1",
  bt: "975",
  bw: "267",
  by: "375",
  bz: "501",
  ca: "1",
  cc: "61",
  cd: "243",
  cf: "236",
  cg: "242",
  ch: "41",
  ci: "225",
  ck: "682",
  cl: "56",
  cm: "237",
  cn: "86",
  co: "57",
  cr: "506",
  cu: "53",
  cv: "238",
  cw: "599",
  cx: "61",
  cy: "357",
  cz: "420",
  de: "49",
  dj: "253",
  dk: "45",
  dm: "1",
  do: "1",
  dz: "213",
  ec: "593",
  ee: "372",
  eg: "20",
  eh: "212",
  er: "291",
  es: "34",
  et: "251",
  fi: "358",
  fj: "679",
  fk: "500",
  fm: "691",
  fo: "298",
  fr: "33",
  ga: "241",
  gb: "44",
  gd: "1",
  ge: "995",
  gf: "594",
  gg: "44",
  gh: "233",
  gi: "350",
  gl: "299",
  gm: "220",
  gn: "224",
  gp: "590",
  gq: "240",
  gr: "30",
  gt: "502",
  gu: "1",
  gw: "245",
  gy: "592",
  hk: "852",
  hn: "504",
  hr: "385",
  ht: "509",
  hu: "36",
  id: "62",
  ie: "353",
  il: "972",
  im: "44",
  in: "91",
  io: "246",
  iq: "964",
  ir: "98",
  is: "354",
  it: "39",
  je: "44",
  jm: "1",
  jo: "962",
  jp: "81",
  ke: "254",
  kg: "996",
  kh: "855",
  ki: "686",
  km: "269",
  kn: "1",
  kp: "850",
  kr: "82",
  kw: "965",
  ky: "1",
  kz: "7",
  la: "856",
  lb: "961",
  lc: "1",
  li: "423",
  lk: "94",
  lr: "231",
  ls: "266",
  lt: "370",
  lu: "352",
  lv: "371",
  ly: "218",
  ma: "212",
  mc: "377",
  md: "373",
  me: "382",
  mf: "590",
  mg: "261",
  mh: "692",
  mk: "389",
  ml: "223",
  mm: "95",
  mn: "976",
  mo: "853",
  mp: "1",
  mq: "596",
  mr: "222",
  ms: "1",
  mt: "356",
  mu: "230",
  mv: "960",
  mw: "265",
  mx: "52",
  my: "60",
  mz: "258",
  na: "264",
  nc: "687",
  ne: "227",
  nf: "672",
  ng: "234",
  ni: "505",
  nl: "31",
  no: "47",
  np: "977",
  nr: "674",
  nu: "683",
  nz: "64",
  om: "968",
  pa: "507",
  pe: "51",
  pf: "689",
  pg: "675",
  ph: "63",
  pk: "92",
  pl: "48",
  pm: "508",
  pr: "1",
  ps: "970",
  pt: "351",
  pw: "680",
  py: "595",
  qa: "974",
  re: "262",
  ro: "40",
  rs: "381",
  ru: "7",
  rw: "250",
  sa: "966",
  sb: "677",
  sc: "248",
  sd: "249",
  se: "46",
  sg: "65",
  sh: "290",
  si: "386",
  sj: "47",
  sk: "421",
  sl: "232",
  sm: "378",
  sn: "221",
  so: "252",
  sr: "597",
  ss: "211",
  st: "239",
  sv: "503",
  sx: "1",
  sy: "963",
  sz: "268",
  tc: "1",
  td: "235",
  tg: "228",
  th: "66",
  tj: "992",
  tk: "690",
  tl: "670",
  tm: "993",
  tn: "216",
  to: "676",
  tr: "90",
  tt: "1",
  tv: "688",
  tw: "886",
  tz: "255",
  ua: "380",
  ug: "256",
  us: "1",
  uy: "598",
  uz: "998",
  va: "39",
  vc: "1",
  ve: "58",
  vg: "1",
  vi: "1",
  vn: "84",
  vu: "678",
  wf: "681",
  ws: "685",
  xk: "383",
  ye: "967",
  yt: "262",
  za: "27",
  zm: "260",
  zw: "263",
}

const PRESERVE_LEADING_ZERO_DIAL_CODES = new Set(["39"])

function stripTrunkZero(digits: string, dialCode: string): string {
  if (PRESERVE_LEADING_ZERO_DIAL_CODES.has(dialCode)) {
    return digits
  }
  return digits.replace(/^0+/, "")
}

/**
 * Normalizes a raw phone string into strict E.164 (`+xxxxxxxxxxxx`, zero spaces or symbols).
 * Returns `null` if the resulting number does not satisfy `^\+[1-9]\d{6,14}$`.
 */
export function normalizePhoneToE164(
  rawPhone?: string | null,
  countryCode?: string | null
): string | null {
  const trimmed = (rawPhone || "").trim()
  if (!trimmed) {
    return null
  }

  const isoLower = (countryCode || "").trim().toLowerCase()
  const fallbackDial = ISO2_TO_DIAL_CODE[isoLower] || ""

  if (trimmed.startsWith("+")) {
    const digits = trimmed.slice(1).replace(/\D/g, "")
    if (
      fallbackDial &&
      digits.startsWith(`${fallbackDial}0`) &&
      !PRESERVE_LEADING_ZERO_DIAL_CODES.has(fallbackDial)
    ) {
      const cleaned = `+${fallbackDial}${digits
        .slice(fallbackDial.length)
        .replace(/^0+/, "")}`
      if (STRICT_E164_REGEX.test(cleaned)) {
        return cleaned
      }
    }
    const candidate = `+${digits}`
    return STRICT_E164_REGEX.test(candidate) ? candidate : null
  }

  if (trimmed.startsWith("00")) {
    const digits = trimmed.slice(2).replace(/\D/g, "")
    const candidate = `+${digits}`
    return STRICT_E164_REGEX.test(candidate) ? candidate : null
  }

  const digitsOnly = trimmed.replace(/\D/g, "")
  if (!digitsOnly) {
    return null
  }

  if (fallbackDial) {
    if (
      digitsOnly.startsWith(fallbackDial) &&
      digitsOnly.length - fallbackDial.length >= 7
    ) {
      const rest = stripTrunkZero(
        digitsOnly.slice(fallbackDial.length),
        fallbackDial
      )
      const candidate = `+${fallbackDial}${rest}`
      if (STRICT_E164_REGEX.test(candidate)) {
        return candidate
      }
    }

    const national = stripTrunkZero(digitsOnly, fallbackDial)
    const candidate = `+${fallbackDial}${national}`
    if (STRICT_E164_REGEX.test(candidate)) {
      return candidate
    }
  }

  const directCandidate = `+${digitsOnly.replace(/^0+/, "")}`
  return STRICT_E164_REGEX.test(directCandidate) ? directCandidate : null
}

type KnexRawConnection = {
  raw(sql: string): Promise<unknown>
}

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]+$/

/**
 * Ensures `order.shipping_address.phone`, `order.billing_address.phone`,
 * and linked `customer.phone` (when empty or unformatted) are all persisted
 * in strict `+xxxxxxxxxxxx` E.164 format so Medusa Admin (`Customer -> Contact`
 * and `Shipping address`) and all transactional emails display `+xxxxxxxxxxxx`.
 */
export async function syncOrderAndCustomerPhoneE164(
  container: MedusaContainer,
  orderId: string
): Promise<void> {
  if (!orderId || !orderId.trim()) {
    return
  }

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: orders } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "customer_id",
      "customer.id",
      "customer.phone",
      "shipping_address.id",
      "shipping_address.phone",
      "shipping_address.country_code",
      "billing_address.id",
      "billing_address.phone",
      "billing_address.country_code",
    ],
    filters: { id: orderId },
  })

  const order = orders?.[0] as
    | {
        id: string
        customer_id?: string | null
        customer?: { id?: string; phone?: string | null } | null
        shipping_address?: {
          id?: string
          phone?: string | null
          country_code?: string | null
        } | null
        billing_address?: {
          id?: string
          phone?: string | null
          country_code?: string | null
        } | null
      }
    | undefined

  if (!order) {
    return
  }

  const normalizedShippingPhone = normalizePhoneToE164(
    order.shipping_address?.phone,
    order.shipping_address?.country_code
  )
  const normalizedBillingPhone = normalizePhoneToE164(
    order.billing_address?.phone,
    order.billing_address?.country_code
  )

  const pgConnection = container.resolve(
    ContainerRegistrationKeys.PG_CONNECTION
  ) as unknown as KnexRawConnection | undefined

  if (pgConnection && typeof pgConnection.raw === "function") {
    if (
      normalizedShippingPhone &&
      order.shipping_address?.id &&
      SAFE_ID_REGEX.test(order.shipping_address.id) &&
      order.shipping_address.phone !== normalizedShippingPhone
    ) {
      await pgConnection
        .raw(
          `UPDATE order_address SET phone = '${normalizedShippingPhone}', updated_at = NOW() WHERE id = '${order.shipping_address.id}'`
        )
        .catch(() => null)
    }

    if (
      normalizedBillingPhone &&
      order.billing_address?.id &&
      SAFE_ID_REGEX.test(order.billing_address.id) &&
      order.billing_address.phone !== normalizedBillingPhone
    ) {
      await pgConnection
        .raw(
          `UPDATE order_address SET phone = '${normalizedBillingPhone}', updated_at = NOW() WHERE id = '${order.billing_address.id}'`
        )
        .catch(() => null)
    }
  }

  const primaryE164 = normalizedShippingPhone || normalizedBillingPhone
  const customerId = (order.customer_id || order.customer?.id || "").trim()
  const existingCustomerPhone = (order.customer?.phone || "").trim()

  if (
    primaryE164 &&
    customerId &&
    (!existingCustomerPhone || !STRICT_E164_REGEX.test(existingCustomerPhone))
  ) {
    try {
      const customerModuleService = container.resolve(Modules.CUSTOMER)
      await customerModuleService.updateCustomers(customerId, {
        phone: primaryE164,
      })
    } catch {
      // Non-fatal if customer module rejects or record is guest-only
    }
  }
}
