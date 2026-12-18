import { defineWidgetConfig } from "@medusajs/admin-sdk"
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

const ShopifyCatalogSyncWidget = () => {
  const [jobState, setJobState] = useState<SyncJobStatusResponse | null>(null)
  const [triggering, setTriggering] = useState(false)
  const [requestError, setRequestError] = useState<string | null>(null)

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch("/admin/shopify-sync", {
        method: "GET",
        credentials: "include",
      })
      if (!res.ok) return
      const data = (await res.json()) as SyncJobStatusResponse
      setJobState(data)
    } catch {
      // ignore transient poll errors
    }
  }, [])

  useEffect(() => {
    fetchStatus()
  }, [fetchStatus])

  const isRunning = triggering || jobState?.status === "running"

  useEffect(() => {
    if (jobState?.status !== "running") {
      return
    }
    const interval = setInterval(() => {
      fetchStatus()
    }, 2500)

    return () => clearInterval(interval)
  }, [jobState?.status, fetchStatus])

  const handleStartFullSync = async () => {
    setTriggering(true)
    setRequestError(null)

    try {
      const res = await fetch("/admin/shopify-sync", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      })

      const payload = (await res.json()) as Partial<SyncJobStatusResponse> & {
        success?: boolean
        message?: string
      }

      if (!res.ok && res.status !== 202) {
        setRequestError(
          payload.message || `Failed to start sync (HTTP ${res.status})`
        )
      } else {
        await fetchStatus()
      }
    } catch (err) {
      setRequestError(
        err instanceof Error ? err.message : "Network error triggering sync"
      )
    } finally {
      setTriggering(false)
    }
  }

  const totalWebps =
    (jobState?.imagesUploadedCount ?? 0) + (jobState?.imagesReusedCount ?? 0)
  const progressPercent =
    jobState && jobState.totalCount > 0
      ? Math.min(
          100,
          Math.round((jobState.processedCount / jobState.totalCount) * 100)
        )
      : 0

  return (
    <div
      style={{
        background: "var(--bg-base, #ffffff)",
        border: "1px solid var(--border-base, #e5e7eb)",
        borderRadius: "8px",
        boxShadow:
          "var(--elevation-card-rest, 0 1px 2px 0 rgba(0, 0, 0, 0.05))",
        padding: "16px 20px",
        marginBottom: "16px",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
        }}
      >
        <div style={{ flex: "1 1 420px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "8px",
            }}
          >
            <h2
              style={{
                fontSize: "14px",
                fontWeight: 600,
                color: "var(--fg-base, #111827)",
                margin: 0,
              }}
            >
              Shopify &rarr; ILLUSION Catalog &amp; S3 WebP Sync
            </h2>

            {jobState && (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  padding: "2px 8px",
                  borderRadius: "9999px",
                  fontSize: "11px",
                  fontWeight: 500,
                  background:
                    jobState.remainingShopifyCdnCount === 0
                      ? "rgba(22, 163, 74, 0.12)"
                      : "rgba(217, 119, 6, 0.14)",
                  color:
                    jobState.remainingShopifyCdnCount === 0
                      ? "#15803d"
                      : "#b45309",
                }}
              >
                {jobState.totalPublishedProducts} Published &middot;{" "}
                {jobState.remainingShopifyCdnCount} Shopify CDN URLs Remaining
              </span>
            )}
          </div>

          <p
            style={{
              fontSize: "12px",
              color: "var(--fg-subtle, #6b7280)",
              margin: "4px 0 0 0",
              lineHeight: 1.45,
            }}
          >
            Paginates all active gowns from{" "}
            <strong>{jobState?.sourceDomain || "illusionline.com"}</strong>,
            converts &amp; re-hosts all imagery to S3/Bucket Q92 WebP, enforces
            Ready-to-Wear sizes (<code>32</code>&ndash;<code>46</code> only,
            removing <code>Custom</code>), and strips legacy MTM copy.
          </p>
        </div>

        <button
          type="button"
          onClick={handleStartFullSync}
          disabled={isRunning}
          style={{
            background: isRunning ? "#6b7280" : "#111827",
            color: "#ffffff",
            border: "none",
            borderRadius: "6px",
            padding: "9px 15px",
            fontSize: "12px",
            fontWeight: 500,
            cursor: isRunning ? "not-allowed" : "pointer",
            whiteSpace: "nowrap",
          }}
        >
          {isRunning
            ? "Syncing Catalog to S3 WebP..."
            : "Sync Full Shopify Catalog (S3 WebP)"}
        </button>
      </div>

      {jobState?.status === "running" && (
        <div
          style={{
            marginTop: "14px",
            padding: "12px 14px",
            borderRadius: "6px",
            background: "var(--bg-subtle, #f9fafb)",
            border: "1px solid var(--border-base, #e5e7eb)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: "12px",
              fontWeight: 500,
              color: "var(--fg-base, #111827)",
              marginBottom: "6px",
            }}
          >
            <span>
              Syncing {jobState.processedCount} /{" "}
              {jobState.totalCount || "..."}
              {jobState.currentHandle
                ? `: ${jobState.currentHandle}`
                : ""}{" "}
              &mdash; {jobState.imagesUploadedCount} WebPs uploaded
              {jobState.imagesReusedCount > 0
                ? ` (${jobState.imagesReusedCount} reused)`
                : ""}
              ...
            </span>
            <span>{progressPercent}%</span>
          </div>

          <div
            style={{
              width: "100%",
              height: "6px",
              borderRadius: "9999px",
              background: "rgba(107, 114, 128, 0.2)",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: `${progressPercent}%`,
                height: "100%",
                background: "#111827",
                transition: "width 0.3s ease",
              }}
            />
          </div>
        </div>
      )}

      {requestError && (
        <div
          style={{
            marginTop: "12px",
            padding: "10px 12px",
            borderRadius: "6px",
            background: "rgba(220, 38, 38, 0.08)",
            color: "#b91c1c",
            fontSize: "12px",
          }}
        >
          {requestError}
        </div>
      )}

      {jobState?.status === "completed" && (
        <div
          style={{
            marginTop: "14px",
            padding: "11px 14px",
            borderRadius: "6px",
            background:
              jobState.errors.length === 0
                ? "rgba(22, 163, 74, 0.08)"
                : "rgba(217, 119, 6, 0.1)",
            border:
              jobState.errors.length === 0
                ? "1px solid rgba(22, 163, 74, 0.25)"
                : "1px solid rgba(217, 119, 6, 0.3)",
            fontSize: "12px",
            color: "var(--fg-base, #111827)",
          }}
        >
          <div style={{ fontWeight: 600 }}>
            Sync Verified &amp; Complete: {jobState.createdCount} created
            &middot; {jobState.updatedCount} updated &middot; {totalWebps} S3
            WebP images ({jobState.imagesUploadedCount} uploaded,{" "}
            {jobState.imagesReusedCount} reused) &middot;{" "}
            {jobState.customVariantsRemovedCount} Custom variants cleaned
            &middot;{" "}
            <span
              style={{
                color:
                  jobState.remainingShopifyCdnCount === 0
                    ? "#15803d"
                    : "#b45309",
              }}
            >
              cdn.shopify.com remaining: {jobState.remainingShopifyCdnCount}
            </span>
          </div>

          {jobState.errors.length > 0 && (
            <div style={{ marginTop: "6px", color: "#b91c1c" }}>
              {jobState.errors.slice(0, 5).map((errLine, idx) => (
                <div key={idx}>{errLine}</div>
              ))}
            </div>
          )}
        </div>
      )}

      {jobState?.status === "failed" && (
        <div
          style={{
            marginTop: "14px",
            padding: "11px 14px",
            borderRadius: "6px",
            background: "rgba(220, 38, 38, 0.08)",
            border: "1px solid rgba(220, 38, 38, 0.25)",
            fontSize: "12px",
            color: "#b91c1c",
          }}
        >
          <strong>Sync Failed:</strong>{" "}
          {jobState.errors[jobState.errors.length - 1] ||
            "Check server logs for details."}
        </div>
      )}
    </div>
  )
}

export const config = defineWidgetConfig({
  zone: "product.list.before",
})

export default ShopifyCatalogSyncWidget
