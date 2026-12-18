import { defineRouteConfig } from "@medusajs/admin-sdk"
import { useCallback, useEffect, useState } from "react"

type SyncJobStatusResponse = {
  status: "idle" | "running" | "completed" | "failed"
  startedAt: string | null
  completedAt: string | null
  currentHandle: string | null
  processedCount: number
  totalCount: number
  createdCount: number
  updatedCount: number
  imagesUploadedCount: number
  imagesReusedCount: number
  customVariantsRemovedCount: number
  remainingShopifyCdnCount: number
  recentLogs: string[]
  errors: string[]
  totalMedusaProducts: number
  totalPublishedProducts: number
  syncedFromShopifyCount: number
  s3Configured: boolean
  sourceDomain: string
}

const ShopifySyncAdminPage = () => {
  const [jobState, setJobState] = useState<SyncJobStatusResponse | null>(null)
  const [triggering, setTriggering] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch("/admin/shopify-sync", {
        method: "GET",
        credentials: "include",
      })
      if (res.ok) {
        const data = (await res.json()) as SyncJobStatusResponse
        setJobState(data)
      }
    } catch {
      // ignore transient network errors
    }
  }, [])

  useEffect(() => {
    loadStatus()
  }, [loadStatus])

  useEffect(() => {
    if (jobState?.status !== "running") {
      return
    }
    const timer = setInterval(() => {
      loadStatus()
    }, 2500)
    return () => clearInterval(timer)
  }, [jobState?.status, loadStatus])

  const isRunning = triggering || jobState?.status === "running"

  const triggerSync = async (limit?: number) => {
    setTriggering(true)
    setErrorMsg(null)

    try {
      const res = await fetch("/admin/shopify-sync", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(limit ? { limit } : {}),
      })

      const data = (await res.json()) as {
        success?: boolean
        message?: string
      }

      if (!res.ok && res.status !== 202) {
        setErrorMsg(data.message || `Sync failed with HTTP ${res.status}`)
      } else {
        await loadStatus()
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Network error triggering sync"
      )
    } finally {
      setTriggering(false)
    }
  }

  return (
    <div style={{ padding: "24px", maxWidth: "960px" }}>
      <div
        style={{
          background: "var(--bg-base, #ffffff)",
          border: "1px solid var(--border-base, #e5e7eb)",
          borderRadius: "8px",
          padding: "24px",
        }}
      >
        <h1
          style={{
            fontSize: "20px",
            fontWeight: 600,
            color: "var(--fg-base, #111827)",
            margin: 0,
          }}
        >
          Shopify &rarr; ILLUSION Catalog &amp; S3 WebP Sync
        </h1>
        <p
          style={{
            fontSize: "13px",
            color: "var(--fg-subtle, #6b7280)",
            marginTop: "6px",
            lineHeight: 1.5,
          }}
        >
          Paginates all published eveningwear from{" "}
          <strong>{jobState?.sourceDomain || "illusionline.com"}</strong>,
          converts and permanently re-hosts every photo into your Railway S3
          Bucket as Q92 WebP, creates strictly Ready-to-Wear sizes (
          <code>32</code>&ndash;<code>46</code>, removing <code>Custom</code>),
          and sanitizes legacy MTM descriptions.
        </p>

        {jobState && (
          <div
            style={{
              marginTop: "16px",
              display: "flex",
              flexWrap: "wrap",
              gap: "20px",
              fontSize: "12px",
              color: "var(--fg-subtle, #6b7280)",
            }}
          >
            <span>
              Published Products:{" "}
              <strong style={{ color: "var(--fg-base, #111827)" }}>
                {jobState.totalPublishedProducts}
              </strong>
            </span>
            <span>
              Synced from Shopify:{" "}
              <strong style={{ color: "var(--fg-base, #111827)" }}>
                {jobState.syncedFromShopifyCount}
              </strong>
            </span>
            <span>
              Remaining <code>cdn.shopify.com</code> URLs:{" "}
              <strong
                style={{
                  color:
                    jobState.remainingShopifyCdnCount === 0
                      ? "#15803d"
                      : "#b45309",
                }}
              >
                {jobState.remainingShopifyCdnCount}
              </strong>
            </span>
            <span>
              S3 Bucket Provider:{" "}
              <strong style={{ color: "var(--fg-base, #111827)" }}>
                {jobState.s3Configured ? "Active (@medusajs/file-s3)" : "Local"}
              </strong>
            </span>
          </div>
        )}

        <div
          style={{
            marginTop: "20px",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: "12px",
          }}
        >
          <button
            type="button"
            onClick={() => triggerSync()}
            disabled={isRunning}
            style={{
              background: isRunning ? "#6b7280" : "#111827",
              color: "#ffffff",
              border: "none",
              borderRadius: "6px",
              padding: "10px 18px",
              fontSize: "13px",
              fontWeight: 500,
              cursor: isRunning ? "not-allowed" : "pointer",
            }}
          >
            {isRunning
              ? "Syncing Full Catalog to S3 WebP..."
              : "Sync Full Shopify Catalog (S3 WebP)"}
          </button>
        </div>

        {errorMsg && (
          <div
            style={{
              marginTop: "16px",
              padding: "12px",
              borderRadius: "6px",
              background: "rgba(220, 38, 38, 0.08)",
              color: "#b91c1c",
              fontSize: "13px",
            }}
          >
            {errorMsg}
          </div>
        )}

        {jobState && jobState.status !== "idle" && (
          <div
            style={{
              marginTop: "20px",
              paddingTop: "16px",
              borderTop: "1px solid var(--border-base, #e5e7eb)",
              fontSize: "13px",
              color: "var(--fg-base, #111827)",
            }}
          >
            <div style={{ fontWeight: 600, marginBottom: "8px" }}>
              {jobState.status === "running"
                ? `Syncing ${jobState.processedCount} / ${
                    jobState.totalCount || "..."
                  }${
                    jobState.currentHandle ? `: ${jobState.currentHandle}` : ""
                  } — ${jobState.imagesUploadedCount} WebPs uploaded (${
                    jobState.imagesReusedCount
                  } reused)...`
                : `Status: ${jobState.status.toUpperCase()} — ${
                    jobState.createdCount
                  } created · ${jobState.updatedCount} updated · ${
                    jobState.imagesUploadedCount
                  } WebPs uploaded (${jobState.imagesReusedCount} reused) · ${
                    jobState.customVariantsRemovedCount
                  } Custom variants removed · ${
                    jobState.remainingShopifyCdnCount
                  } cdn.shopify.com URLs remaining`}
            </div>

            {jobState.recentLogs.length > 0 && (
              <pre
                style={{
                  marginTop: "10px",
                  padding: "12px",
                  borderRadius: "6px",
                  background: "#111827",
                  color: "#e5e7eb",
                  fontSize: "11px",
                  lineHeight: 1.5,
                  maxHeight: "280px",
                  overflowY: "auto",
                  whiteSpace: "pre-wrap",
                }}
              >
                {jobState.recentLogs.join("\n")}
              </pre>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Shopify Catalog Sync",
})

export default ShopifySyncAdminPage
