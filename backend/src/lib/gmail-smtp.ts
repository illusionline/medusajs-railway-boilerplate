import { BigNumber, MedusaError } from "@medusajs/framework/utils"
import nodemailer from "nodemailer"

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

export function formatOrderDisplayId(order: {
  id: string
  display_id?: number | string | null
}): string {
  return order.display_id !== null &&
    order.display_id !== undefined &&
    String(order.display_id).trim() !== ""
    ? String(order.display_id)
    : order.id.replace(/^order_/, "").slice(-8).toUpperCase()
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
    lines.push(`Tel: ${addr.phone.trim()}`)
  }

  return lines.length > 0 ? lines : ["Not provided"]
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
  introHtml,
  ctaLabel,
  ctaUrl,
  bodyRowsHtml,
  supportEmail = "support@illusionline.com",
}: {
  documentTitle: string
  heading: string
  subheadline?: string
  introHtml?: string
  ctaLabel?: string
  ctaUrl?: string
  bodyRowsHtml: string
  supportEmail?: string
}): string {
  const year = new Date().getUTCFullYear()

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
        <table role="presentation" width="640" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:640px;background-color:#FFFFFF;border:1px solid #E5E5E5;">
          <!-- Monochrome Wordmark Masthead -->
          <tr>
            <td align="center" style="padding:40px 36px 28px 36px;border-bottom:1px solid #E5E5E5;">
              <div style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:18px;letter-spacing:0.38em;text-transform:uppercase;color:#0A0A0A;font-weight:500;">
                ILLUSION
              </div>
              <div style="margin-top:18px;font-family:Georgia,'Times New Roman',serif;font-size:24px;font-weight:400;letter-spacing:0.05em;text-transform:uppercase;color:#111111;">
                ${escapeHtml(heading)}
              </div>
              ${
                subheadline
                  ? `<div style="margin-top:6px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:#767676;">
                      ${escapeHtml(subheadline)}
                    </div>`
                  : ""
              }
              ${
                introHtml
                  ? `<p style="margin:18px auto 0 auto;max-width:480px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:13px;line-height:1.65;color:#333333;">
                      ${introHtml}
                    </p>`
                  : ""
              }
              ${
                ctaLabel && ctaUrl
                  ? `<div style="margin-top:22px;">
                      <a href="${escapeHtml(
                        ctaUrl
                      )}" target="_blank" style="display:inline-block;padding:13px 28px;background-color:#0A0A0A;color:#FFFFFF;text-decoration:none;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:11px;letter-spacing:0.22em;text-transform:uppercase;font-weight:500;">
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
              &copy; ${year} ILLUSION &middot; Eveningwear &amp; Ready-to-Wear
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}
