import { BigNumber, MedusaError } from "@medusajs/framework/utils"
import nodemailer from "nodemailer"
import {
  getIllusionOrderNumber,
  OrderWithIllusionNumber,
} from "./illusion-order-number"
import { normalizePhoneToE164 } from "./phone-e164"

export type EmailAddressRecord = {
  first_name?: string | null
  last_name?: string | null
  company?: string | null
  address_1?: string | null
  address_2?: string | null
  city?: string | null
  province?: string | null
  postal_code?: string | null
  country_code?: string | null
  phone?: string | null
}

export type ResolvedEmailEnv = {
  gmailUser: string
  gmailAppPassword: string
  emailFromName: string
  adminAlertEmail: string
  storefrontUrl: string
  backendUrl: string
}

export type DispatchedMailInfo = {
  messageId: string
  sentTo: string
  sentAt: string
}

/**
 * Resolves Gmail SMTP & URL settings lazily at runtime so `medusa build` never fails when secrets are unset.
 */
export function resolveEmailEnv(): ResolvedEmailEnv {
  const gmailUser = (
    process.env.GMAIL_USER || "support@illusionline.com"
  ).trim()
  const gmailAppPassword = (process.env.GMAIL_APP_PASSWORD || "").replace(
    /\s+/g,
    ""
  )
  const emailFromName = (process.env.EMAIL_FROM_NAME || "ILLUSIONLINE")
    .trim()
    .replace(/"/g, "")
  const adminAlertEmail = (
    process.env.ADMIN_ALERT_EMAIL ||
    gmailUser ||
    "support@illusionline.com"
  ).trim()
  const storefrontUrl = (
    process.env.STOREFRONT_URL || "https://beta.illusionline.com"
  )
    .trim()
    .replace(/\/+$/, "")
  const backendUrl = (process.env.BACKEND_URL || "http://localhost:9000")
    .trim()
    .replace(/\/+$/, "")

  return {
    gmailUser,
    gmailAppPassword,
    emailFromName,
    adminAlertEmail,
    storefrontUrl,
    backendUrl,
  }
}

export async function sendGmailSmtpMail({
  to,
  subject,
  html,
  text,
  replyTo,
}: {
  to: string
  subject: string
  html: string
  text: string
  replyTo?: string
}): Promise<DispatchedMailInfo> {
  const recipient = (to || "").trim()
  if (!recipient) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Recipient email address is required."
    )
  }

  const env = resolveEmailEnv()
  if (!env.gmailAppPassword) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "GMAIL_APP_PASSWORD is not configured in Backend environment variables."
    )
  }

  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: {
      user: env.gmailUser,
      pass: env.gmailAppPassword,
    },
  })

  const info = await transporter.sendMail({
    from: `"${env.emailFromName}" <${env.gmailUser}>`,
    replyTo: (replyTo || env.gmailUser).trim(),
    to: recipient,
    subject,
    text,
    html,
  })

  return {
    messageId: info.messageId || "",
    sentTo: recipient,
    sentAt: new Date().toISOString(),
  }
}

export function toSafeNumber(value: unknown): number {
  if (value === null || value === undefined) return 0
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0
  }
  if (typeof value === "string") {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  try {
    if (typeof value === "object") {
      const obj = value as Record<string, unknown>
      if (typeof obj.numeric === "number" && Number.isFinite(obj.numeric)) {
        return obj.numeric
      }
      const bn = new BigNumber(value as any)
      if (Number.isFinite(bn.numeric)) {
        return bn.numeric
      }
      if (obj.value !== undefined) {
        const parsedVal = Number(obj.value)
        if (Number.isFinite(parsedVal)) return parsedVal
      }
    }
  } catch {
    // fallback below
  }
  const fallback = Number(value)
  return Number.isFinite(fallback) ? fallback : 0
}

export function escapeHtml(input: unknown): string {
  if (input === null || input === undefined) return ""
  return String(input)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

export function formatAEDAmountOnly(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0
  const isWhole = Math.abs(safe - Math.round(safe)) < 0.005
  try {
    return new Intl.NumberFormat("en-US", {
      minimumFractionDigits: isWhole ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(safe)
  } catch {
    return isWhole ? String(Math.round(safe)) : safe.toFixed(2)
  }
}

export function formatAED(amount: number): string {
  return `AED ${formatAEDAmountOnly(amount)}`
}

export function formatUtcTimestamp(raw?: unknown): string {
  if (!raw) return new Date().toISOString()
  const date = raw instanceof Date ? raw : new Date(String(raw))
  if (Number.isNaN(date.getTime())) {
    return String(raw)
  }
  return date.toISOString()
}

export function formatEditorialDate(raw?: unknown): string {
  const date = raw ? new Date(String(raw)) : new Date()
  if (Number.isNaN(date.getTime())) {
    return new Date().toUTCString()
  }
  try {
    return new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(date)
  } catch {
    return date.toISOString().slice(0, 10)
  }
}

export function formatOrderDisplayId(order: OrderWithIllusionNumber): string {
  return getIllusionOrderNumber(order)
}

export function formatAddressLines(addr?: EmailAddressRecord | null): string[] {
  if (!addr) return ["Not provided"]
  const lines: string[] = []
  const fullName = [addr.first_name, addr.last_name]
    .map((s) => (s || "").trim())
    .filter(Boolean)
    .join(" ")
  if (fullName) lines.push(fullName)
  if (addr.company?.trim()) lines.push(addr.company.trim())
  if (addr.address_1?.trim()) lines.push(addr.address_1.trim())
  if (addr.address_2?.trim()) lines.push(addr.address_2.trim())

  const cityRegionPostal = [addr.city, addr.province, addr.postal_code]
    .map((s) => (s || "").trim())
    .filter(Boolean)
    .join(", ")
  if (cityRegionPostal) lines.push(cityRegionPostal)

  if (addr.country_code?.trim()) {
    lines.push(addr.country_code.trim().toUpperCase())
  }
  if (addr.phone?.trim()) {
    const normalizedPhone =
      normalizePhoneToE164(addr.phone, addr.country_code) || addr.phone.trim()
    lines.push(`Tel: ${normalizedPhone}`)
  }

  return lines.length > 0 ? lines : ["Not provided"]
}

export type EmailThumbnailCandidateItem = {
  thumbnail?: string | null
  variant?: {
    thumbnail?: string | null
    images?: Array<{ url?: string | null } | null> | null
    product?: {
      thumbnail?: string | null
      images?: Array<{ url?: string | null } | null> | null
    } | null
  } | null
  product?: {
    thumbnail?: string | null
    images?: Array<{ url?: string | null } | null> | null
  } | null
}

/**
 * Resolves a line item's dress thumbnail across item, variant, and product images,
 * ensuring an absolute, Gmail-safe percent-encoded HTTPS/HTTP URL.
 */
export function resolveItemThumbnail(
  item?: EmailThumbnailCandidateItem | null
): string | null {
  if (!item) {
    return null
  }

  const candidates = [
    item.thumbnail,
    item.variant?.thumbnail,
    item.variant?.images?.[0]?.url,
    item.product?.thumbnail,
    item.product?.images?.[0]?.url,
    item.variant?.product?.thumbnail,
    item.variant?.product?.images?.[0]?.url,
  ]

  const raw = candidates.find(
    (c): c is string => typeof c === "string" && c.trim() !== ""
  )
  if (!raw) {
    return null
  }

  let cleaned = raw.trim()

  if (cleaned.startsWith("//")) {
    cleaned = `https:${cleaned}`
  } else if (!/^https?:\/\//i.test(cleaned)) {
    const env = resolveEmailEnv()
    const s3Base = (process.env.AWS_S3_FILE_URL || "")
      .trim()
      .replace(/\/+$/, "")
    const publicStorefront = /^https:\/\//i.test(env.storefrontUrl)
      ? env.storefrontUrl
      : "https://beta.illusionline.com"
    const publicBackend = /^https:\/\//i.test(env.backendUrl)
      ? env.backendUrl
      : ""

    const relPath = cleaned.replace(/^\/+/, "")
    if (cleaned.startsWith("/static/") && publicBackend) {
      cleaned = `${publicBackend}/${relPath}`
    } else if (
      s3Base &&
      !cleaned.startsWith("/images/") &&
      !cleaned.startsWith("/email/")
    ) {
      cleaned = `${s3Base}/${relPath}`
    } else {
      cleaned = `${publicStorefront}/${relPath}`
    }
  }

  try {
    const parsed = new URL(cleaned)
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null
    }
    return parsed.href
  } catch {
    const encoded = encodeURI(cleaned)
    return /^https?:\/\//i.test(encoded) ? encoded : null
  }
}

export function extractStandardSizeLabel(item: {
  variant_title?: string | null
  subtitle?: string | null
  metadata?: Record<string, unknown> | null
}): string {
  const rawVariant = (item.variant_title || item.subtitle || "").trim()
  if (rawVariant && rawVariant.toLowerCase() !== "default variant") {
    return rawVariant
  }
  const metaSize =
    item.metadata &&
    typeof item.metadata === "object" &&
    typeof item.metadata.standard_size === "string"
      ? item.metadata.standard_size.trim()
      : ""
  return metaSize
}

/**
 * Wraps email body sections in ILLUSION's cohesive monochrome luxury editorial HTML shell.
 */
export function renderEditorialEmailShell({
  documentTitle,
  heading,
  subheadline,
  preserveHeadingCase = false,
  preserveSubheadlineCase = false,
  metaLines,
  introHtml,
  ctaLabel,
  ctaUrl,
  ctaBackgroundColor = "#0A0A0A",
  bodyRowsHtml,
  supportEmail = "support@illusionline.com",
}: {
  documentTitle: string
  heading: string
  subheadline?: string
  preserveHeadingCase?: boolean
  preserveSubheadlineCase?: boolean
  metaLines?: string[]
  introHtml?: string
  ctaLabel?: string
  ctaUrl?: string
  ctaBackgroundColor?: string
  bodyRowsHtml: string
  supportEmail?: string
}): string {
  const year = new Date().getUTCFullYear()
  const env = resolveEmailEnv()
  const publicStorefrontOrigin = /^https:\/\//i.test(env.storefrontUrl)
    ? env.storefrontUrl
    : "https://beta.illusionline.com"
  const logoUrl = `${publicStorefrontOrigin}/email/illusion-logo-light.png`

  const headingStyle = preserveHeadingCase
    ? "margin:0;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:26px;font-weight:300;letter-spacing:0.01em;color:#0A0A0A;"
    : "margin:0;font-family:Georgia,'Times New Roman',serif;font-size:24px;font-weight:400;letter-spacing:0.05em;text-transform:uppercase;color:#111111;"
  const subheadlineStyle = preserveSubheadlineCase
    ? "margin-top:6px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;font-weight:400;color:#767676;"
    : "margin-top:6px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:#767676;"

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(documentTitle)}</title>
</head>
<body style="margin:0;padding:0;background-color:#FFFFFF;color:#0A0A0A;-webkit-font-smoothing:antialiased;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#FFFFFF;padding:36px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="640" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:640px;border-collapse:collapse;background-color:#FFFFFF;">
          <!-- Full-Bleed Black Brand Header Bar -->
          <tr>
            <td align="center" bgcolor="#000000" style="padding:20px 24px;text-align:center;background-color:#000000;background-image:linear-gradient(#000000,#000000);">
              <img
                src="${escapeHtml(logoUrl)}"
                alt="ILLUSION"
                width="129"
                height="24"
                style="display:block;margin:0 auto;border:0;outline:none;text-decoration:none;width:129px;height:24px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:18px;letter-spacing:0.32em;color:#FFFFFF;"
              />
            </td>
          </tr>

          <!-- Bordered White Email Card Body -->
          <tr>
            <td style="padding:0;background-color:#FFFFFF;border-left:1px solid #E5E5E5;border-right:1px solid #E5E5E5;border-bottom:1px solid #E5E5E5;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;background-color:#FFFFFF;">
                <!-- Title & Greeting Block -->
                <tr>
                  <td align="center" style="padding:32px 36px 28px 36px;border-bottom:1px solid #E5E5E5;">
                    <div style="${headingStyle}">
                      ${escapeHtml(heading)}
                    </div>
                    ${
                      subheadline
                        ? `<div style="${subheadlineStyle}">
                            ${escapeHtml(subheadline)}
                          </div>`
                        : ""
                    }
                    ${
                      metaLines && metaLines.length > 0
                        ? `<div style="margin-top:14px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12.5px;line-height:1.7;color:#111111;">
                            ${metaLines.map((line) => escapeHtml(line)).join("<br />")}
                          </div>`
                        : ""
                    }
                    ${
                      introHtml
                        ? `<p style="margin:16px auto 0 auto;max-width:480px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:13px;line-height:1.65;color:#333333;">
                            ${introHtml}
                          </p>`
                        : ""
                    }
                    ${
                      ctaLabel && ctaUrl
                        ? `<div style="margin-top:${introHtml ? "22px" : "18px"};">
                            <a href="${escapeHtml(
                              ctaUrl
                            )}" target="_blank" style="display:inline-block;padding:13px 28px;background-color:${escapeHtml(
                            ctaBackgroundColor
                          )};color:#ffffff;text-decoration:none;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:11px;letter-spacing:0.22em;text-transform:uppercase;font-weight:500;">
                              ${escapeHtml(ctaLabel)}
                            </a>
                          </div>`
                        : ""
                    }
                  </td>
                </tr>

                ${bodyRowsHtml}

                <!-- Footer -->
                <tr>
                  <td align="center" style="padding:22px 36px 32px 36px;border-top:1px solid #E5E5E5;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:11px;line-height:1.65;color:#767676;">
                    Client Care: <a href="mailto:${escapeHtml(
                      supportEmail
                    )}" style="color:#111111;text-decoration:underline;">${escapeHtml(
    supportEmail
  )}</a><br />
                    &copy; ${year} ILLUSION
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}
