import { defineRouteConfig } from "@medusajs/admin-sdk"
import React, { useCallback, useEffect, useMemo, useState } from "react"

type NewProductPlacement = "top" | "bottom"

type MerchandisingProduct = {
  id: string
  title: string
  handle: string
  status: string
  thumbnail: string | null
  created_at: string | null
  sort_rank: number
  product_code: string | null
  collection_title: string | null
  min_aed_price: number | null
  variant_count: number
}

type MerchandisingApiResponse = {
  success?: boolean
  message?: string
  products: MerchandisingProduct[]
  totalCount: number
  publishedCount: number
  draftCount: number
  lowTestPriceCount: number
  newProductPlacement: NewProductPlacement
}

type StatusFilterMode = "all" | "published" | "test_price"

const MerchandisingGridIcon = () => (
  <svg
    width="15"
    height="15"
    viewBox="0 0 15 15"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <rect
      x="1.75"
      y="1.75"
      width="4.75"
      height="4.75"
      rx="1"
      stroke="currentColor"
      strokeWidth="1.35"
    />
    <rect
      x="8.5"
      y="1.75"
      width="4.75"
      height="4.75"
      rx="1"
      stroke="currentColor"
      strokeWidth="1.35"
    />
    <rect
      x="1.75"
      y="8.5"
      width="4.75"
      height="4.75"
      rx="1"
      stroke="currentColor"
      strokeWidth="1.35"
    />
    <rect
      x="8.5"
      y="8.5"
      width="4.75"
      height="4.75"
      rx="1"
      stroke="currentColor"
      strokeWidth="1.35"
    />
  </svg>
)

function formatAedPrice(amount: number | null): string {
  if (amount === null || !Number.isFinite(amount)) {
    return "No AED Price"
  }
  const isWhole = Math.abs(amount - Math.round(amount)) < 0.005
  return `AED ${new Intl.NumberFormat("en-US", {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount)}`
}

function moveItemToIndex<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex < 0 ||
    fromIndex >= items.length ||
    toIndex < 0 ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return items
  }
  const next = [...items]
  const [moved] = next.splice(fromIndex, 1)
  next.splice(toIndex, 0, moved)
  return next
}

const MerchandisingAdminPage: React.FC = () => {
  const [products, setProducts] = useState<MerchandisingProduct[]>([])
  const [savedOrderSignature, setSavedOrderSignature] = useState<string>("")
  const [newProductPlacement, setNewProductPlacement] =
    useState<NewProductPlacement>("top")

  const [loading, setLoading] = useState<boolean>(true)
  const [saving, setSaving] = useState<boolean>(false)
  const [updatingPlacement, setUpdatingPlacement] = useState<boolean>(false)

  const [searchQuery, setSearchQuery] = useState<string>("")
  const [statusFilter, setStatusFilter] = useState<StatusFilterMode>("all")

  const [slotDrafts, setSlotDrafts] = useState<Record<string, string>>({})
  const [draggedId, setDraggedId] = useState<string | null>(null)
  const [dragOverId, setDragOverId] = useState<string | null>(null)

  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const applyServerSnapshot = useCallback((data: MerchandisingApiResponse) => {
    const list = Array.isArray(data.products) ? data.products : []
    setProducts(list)
    setSavedOrderSignature(list.map((p) => p.id).join("|"))
    if (
      data.newProductPlacement === "top" ||
      data.newProductPlacement === "bottom"
    ) {
      setNewProductPlacement(data.newProductPlacement)
    }
    setSlotDrafts({})
  }, [])

  const fetchCatalog = useCallback(async () => {
    setLoading(true)
    setErrorMessage(null)
    try {
      const res = await fetch("/admin/merchandising", {
        method: "GET",
        credentials: "include",
      })
      const data = (await res.json()) as MerchandisingApiResponse
      if (!res.ok) {
        throw new Error(
          data.message || `Failed to load merchandising order (HTTP ${res.status})`
        )
      }
      applyServerSnapshot(data)
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to load catalog."
      )
    } finally {
      setLoading(false)
    }
  }, [applyServerSnapshot])

  useEffect(() => {
    fetchCatalog()
  }, [fetchCatalog])

  useEffect(() => {
    if (!toastMessage) return
    const timer = window.setTimeout(() => {
      setToastMessage(null)
    }, 4500)
    return () => window.clearTimeout(timer)
  }, [toastMessage])

  const currentOrderSignature = useMemo(
    () => products.map((p) => p.id).join("|"),
    [products]
  )
  const hasUnsavedChanges =
    !loading &&
    savedOrderSignature !== "" &&
    currentOrderSignature !== savedOrderSignature

  const stats = useMemo(() => {
    let publishedCount = 0
    let draftCount = 0
    let lowTestPriceCount = 0
    for (const p of products) {
      if (p.status === "published") publishedCount += 1
      else draftCount += 1
      if (p.min_aed_price !== null && p.min_aed_price < 50) {
        lowTestPriceCount += 1
      }
    }
    return {
      totalCount: products.length,
      publishedCount,
      draftCount,
      lowTestPriceCount,
    }
  }, [products])

  const globalIndexById = useMemo(() => {
    const map = new Map<string, number>()
    products.forEach((p, idx) => {
      map.set(p.id, idx)
    })
    return map
  }, [products])

  const isFilteredView =
    searchQuery.trim() !== "" || statusFilter !== "all"

  const visibleProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return products.filter((p) => {
      if (statusFilter === "published" && p.status !== "published") {
        return false
      }
      if (
        statusFilter === "test_price" &&
        !(p.min_aed_price !== null && p.min_aed_price < 50)
      ) {
        return false
      }
      if (!q) {
        return true
      }
      const haystack = `${p.title} ${p.product_code || ""} ${p.handle} ${
        p.collection_title || ""
      }`.toLowerCase()
      return haystack.includes(q)
    })
  }, [products, searchQuery, statusFilter])

  const jumpProductToSlot = useCallback(
    (productId: string, targetOneBasedSlot: number) => {
      setProducts((prev) => {
        const fromIdx = prev.findIndex((p) => p.id === productId)
        if (fromIdx === -1) return prev
        const clampedSlot = Math.max(
          1,
          Math.min(prev.length, Math.round(targetOneBasedSlot))
        )
        return moveItemToIndex(prev, fromIdx, clampedSlot - 1)
      })
      setSlotDrafts((prev) => {
        const next = { ...prev }
        delete next[productId]
        return next
      })
    },
    []
  )

  const handleSaveOrder = async () => {
    if (products.length === 0 || saving) return
    setSaving(true)
    setErrorMessage(null)
    setToastMessage(null)

    try {
      const res = await fetch("/admin/merchandising", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_order",
          orderedProductIds: products.map((p) => p.id),
        }),
      })
      const data = (await res.json()) as MerchandisingApiResponse
      if (!res.ok || data.success === false) {
        throw new Error(
          data.message || `Failed to save order (HTTP ${res.status})`
        )
      }
      applyServerSnapshot(data)
      setToastMessage(data.message || "Saved! Storefront grid order updated.")
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Network error saving order."
      )
    } finally {
      setSaving(false)
    }
  }

  const handleReverseEntireOrder = async () => {
    if (products.length < 2 || saving) return
    const confirmed = window.confirm(
      `Reverse the entire catalog order (#1 ↔ #${products.length}) and save immediately to the live storefront?`
    )
    if (!confirmed) return

    setSaving(true)
    setErrorMessage(null)
    setToastMessage(null)

    try {
      const reversedIds = [...products].reverse().map((p) => p.id)
      const res = await fetch("/admin/merchandising", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          hasUnsavedChanges
            ? { action: "save_order", orderedProductIds: reversedIds }
            : { action: "reverse_all" }
        ),
      })
      const data = (await res.json()) as MerchandisingApiResponse
      if (!res.ok || data.success === false) {
        throw new Error(
          data.message || `Failed to reverse order (HTTP ${res.status})`
        )
      }
      applyServerSnapshot(data)
      setToastMessage(
        "Entire catalog order reversed and saved to live storefront."
      )
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Network error reversing order."
      )
    } finally {
      setSaving(false)
    }
  }

  const handlePlacementChange = async (placement: NewProductPlacement) => {
    if (placement === newProductPlacement || updatingPlacement) return
    setUpdatingPlacement(true)
    setErrorMessage(null)

    try {
      const res = await fetch("/admin/merchandising", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "set_new_product_placement",
          placement,
        }),
      })
      const data = (await res.json()) as {
        success?: boolean
        newProductPlacement?: NewProductPlacement
        message?: string
      }
      if (!res.ok || data.success === false) {
        throw new Error(
          data.message || `Failed updating placement (HTTP ${res.status})`
        )
      }
      setNewProductPlacement(data.newProductPlacement || placement)
      setToastMessage(
        data.message ||
          (placement === "top"
            ? "Newly created products will now land at Top (#1)."
            : "Newly created products will now land at Bottom (End).")
      )
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Network error updating new-product placement."
      )
    } finally {
      setUpdatingPlacement(false)
    }
  }

  const handleDragStart = (
    e: React.DragEvent<HTMLDivElement>,
    productId: string
  ) => {
    if (isFilteredView) return
    setDraggedId(productId)
    e.dataTransfer.effectAllowed = "move"
    e.dataTransfer.setData("text/plain", productId)
  }

  const handleDragOver = (
    e: React.DragEvent<HTMLDivElement>,
    targetId: string
  ) => {
    if (isFilteredView || !draggedId || draggedId === targetId) return
    e.preventDefault()
    e.dataTransfer.dropEffect = "move"
    if (dragOverId !== targetId) {
      setDragOverId(targetId)
    }
  }

  const handleDrop = (
    e: React.DragEvent<HTMLDivElement>,
    targetId: string
  ) => {
    e.preventDefault()
    const sourceId = draggedId || e.dataTransfer.getData("text/plain")
    setDraggedId(null)
    setDragOverId(null)

    if (isFilteredView || !sourceId || sourceId === targetId) return

    setProducts((prev) => {
      const fromIdx = prev.findIndex((p) => p.id === sourceId)
      const toIdx = prev.findIndex((p) => p.id === targetId)
      if (fromIdx === -1 || toIdx === -1) return prev
      return moveItemToIndex(prev, fromIdx, toIdx)
    })
  }

  const handleDragEnd = () => {
    setDraggedId(null)
    setDragOverId(null)
  }

  return (
    <div style={{ padding: "20px 24px 56px 24px", maxWidth: "1440px", margin: "0 auto" }}>
      <style>{`
        .illusion-merch-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 16px;
        }
        @media (min-width: 920px) {
          .illusion-merch-grid {
            grid-template-columns: repeat(4, minmax(0, 1fr));
          }
        }
        .illusion-merch-card {
          transition: transform 120ms ease, box-shadow 120ms ease, border-color 120ms ease;
        }
        .illusion-merch-card:hover {
          box-shadow: 0 6px 18px rgba(0, 0, 0, 0.08);
        }
        .illusion-merch-btn {
          border: 1px solid var(--border-base, #e5e7eb);
          background: var(--bg-base, #ffffff);
          color: var(--fg-base, #111827);
          border-radius: 5px;
          padding: 5px 8px;
          font-size: 11px;
          font-weight: 500;
          cursor: pointer;
          line-height: 1.2;
        }
        .illusion-merch-btn:hover:not(:disabled) {
          background: var(--bg-subtle, #f3f4f6);
        }
        .illusion-merch-btn:disabled {
          opacity: 0.4;
          cursor: not-allowed;
        }
      `}</style>

      {/* Sticky Top Merchandising Control Bar */}
      <div
        style={{
          position: "sticky",
          top: "0",
          zIndex: 30,
          background: "var(--bg-base, #ffffff)",
          border: "1px solid var(--border-base, #e5e7eb)",
          borderRadius: "10px",
          padding: "18px 20px",
          marginBottom: "20px",
          boxShadow: "0 4px 14px rgba(0, 0, 0, 0.05)",
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "14px",
          }}
        >
          <div>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: "10px",
              }}
            >
              <h1
                style={{
                  fontSize: "19px",
                  fontWeight: 600,
                  color: "var(--fg-base, #111827)",
                  margin: 0,
                }}
              >
                Storefront Merchandising Order
              </h1>

              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 600,
                  padding: "3px 9px",
                  borderRadius: "999px",
                  background: "rgba(21, 128, 61, 0.1)",
                  color: "#15803d",
                }}
              >
                {stats.publishedCount} Published
              </span>

              {stats.draftCount > 0 && (
                <span
                  style={{
                    fontSize: "11px",
                    fontWeight: 500,
                    padding: "3px 9px",
                    borderRadius: "999px",
                    background: "var(--bg-subtle, #f3f4f6)",
                    color: "var(--fg-subtle, #6b7280)",
                  }}
                >
                  {stats.draftCount} Draft
                </span>
              )}

              {stats.lowTestPriceCount > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setStatusFilter((prev) =>
                      prev === "test_price" ? "all" : "test_price"
                    )
                  }
                  style={{
                    fontSize: "11px",
                    fontWeight: 600,
                    padding: "3px 10px",
                    borderRadius: "999px",
                    background:
                      statusFilter === "test_price" ? "#d97706" : "#fef3c7",
                    color:
                      statusFilter === "test_price" ? "#ffffff" : "#92400e",
                    border: "1px solid #f59e0b",
                    cursor: "pointer",
                  }}
                  title="Click to filter dresses priced under AED 50"
                >
                  {stats.lowTestPriceCount} Test Price (&lt; AED 50)
                </button>
              )}

              {hasUnsavedChanges && (
                <span
                  style={{
                    fontSize: "11px",
                    fontWeight: 600,
                    padding: "3px 10px",
                    borderRadius: "999px",
                    background: "#fef3c7",
                    color: "#b45309",
                    border: "1px solid #f59e0b",
                  }}
                >
                  Unsaved Changes
                </span>
              )}
            </div>

            <p
              style={{
                fontSize: "12px",
                color: "var(--fg-subtle, #6b7280)",
                margin: "5px 0 0 0",
              }}
            >
              4-column preview matching <code>/ae/store</code>. Drag cards, type
              any slot number (<code>#1</code>&ndash;
              <code>#{stats.totalCount || 1}</code>) and press Enter, or use
              quick actions. Controls <strong>All Dresses</strong>,{" "}
              <strong>New Arrivals</strong>, <strong>Evening Gowns</strong>,{" "}
              <strong>Noir Edit</strong>, and Homepage rails.
            </p>
          </div>

          {/* Primary Save & Reverse Controls */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: "10px",
            }}
          >
            {hasUnsavedChanges && (
              <button
                type="button"
                onClick={fetchCatalog}
                disabled={saving}
                style={{
                  background: "transparent",
                  color: "var(--fg-subtle, #6b7280)",
                  border: "1px solid var(--border-base, #d1d5db)",
                  borderRadius: "6px",
                  padding: "8px 13px",
                  fontSize: "12px",
                  fontWeight: 500,
                  cursor: saving ? "not-allowed" : "pointer",
                }}
              >
                Discard Changes
              </button>
            )}

            <button
              type="button"
              onClick={handleReverseEntireOrder}
              disabled={saving || loading || products.length < 2}
              style={{
                background: "var(--bg-base, #ffffff)",
                color: "var(--fg-base, #111827)",
                border: "1px solid var(--border-base, #d1d5db)",
                borderRadius: "6px",
                padding: "8px 14px",
                fontSize: "12.5px",
                fontWeight: 500,
                cursor:
                  saving || loading || products.length < 2
                    ? "not-allowed"
                    : "pointer",
              }}
            >
              &#8645; Reverse Entire Order
            </button>

            <button
              type="button"
              onClick={handleSaveOrder}
              disabled={saving || loading || products.length === 0}
              style={{
                background: hasUnsavedChanges ? "#0a0a0a" : "#1f2937",
                color: "#ffffff",
                border: "none",
                borderRadius: "6px",
                padding: "9px 18px",
                fontSize: "12.5px",
                fontWeight: 600,
                cursor:
                  saving || loading || products.length === 0
                    ? "not-allowed"
                    : "pointer",
                boxShadow: hasUnsavedChanges
                  ? "0 2px 8px rgba(0, 0, 0, 0.2)"
                  : "none",
              }}
            >
              {saving ? "Saving Order..." : "Save Storefront Order"}
            </button>
          </div>
        </div>

        {/* Secondary Toolbar: Search, Status Filter, and New-Product Landing Rule */}
        <div
          style={{
            marginTop: "14px",
            paddingTop: "14px",
            borderTop: "1px solid var(--border-base, #e5e7eb)",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
          }}
        >
          {/* Search + View Filter */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: "8px",
              flex: "1 1 360px",
            }}
          >
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Locate dress by title, #ILS code, or handle..."
              style={{
                flex: "1 1 240px",
                maxWidth: "360px",
                padding: "7px 12px",
                fontSize: "12.5px",
                borderRadius: "6px",
                border: "1px solid var(--border-base, #d1d5db)",
                background: "var(--bg-field, #ffffff)",
                color: "var(--fg-base, #111827)",
              }}
            />

            {searchQuery.trim() !== "" && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="illusion-merch-btn"
              >
                Clear
              </button>
            )}

            <div
              style={{
                display: "inline-flex",
                borderRadius: "6px",
                border: "1px solid var(--border-base, #e5e7eb)",
                overflow: "hidden",
              }}
            >
              <button
                type="button"
                onClick={() => setStatusFilter("all")}
                style={{
                  padding: "6px 11px",
                  fontSize: "11.5px",
                  fontWeight: statusFilter === "all" ? 600 : 400,
                  border: "none",
                  background:
                    statusFilter === "all"
                      ? "#111827"
                      : "var(--bg-base, #ffffff)",
                  color:
                    statusFilter === "all"
                      ? "#ffffff"
                      : "var(--fg-subtle, #6b7280)",
                  cursor: "pointer",
                }}
              >
                All ({stats.totalCount})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("published")}
                style={{
                  padding: "6px 11px",
                  fontSize: "11.5px",
                  fontWeight: statusFilter === "published" ? 600 : 400,
                  border: "none",
                  borderLeft: "1px solid var(--border-base, #e5e7eb)",
                  background:
                    statusFilter === "published"
                      ? "#111827"
                      : "var(--bg-base, #ffffff)",
                  color:
                    statusFilter === "published"
                      ? "#ffffff"
                      : "var(--fg-subtle, #6b7280)",
                  cursor: "pointer",
                }}
              >
                Published ({stats.publishedCount})
              </button>
            </div>
          </div>

          {/* New Product Default Placement Rule */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              fontSize: "12px",
              color: "var(--fg-subtle, #6b7280)",
            }}
          >
            <span>New Products Land At:</span>
            <div
              style={{
                display: "inline-flex",
                borderRadius: "6px",
                border: "1px solid var(--border-base, #d1d5db)",
                overflow: "hidden",
              }}
            >
              <button
                type="button"
                disabled={updatingPlacement}
                onClick={() => handlePlacementChange("top")}
                style={{
                  padding: "5px 10px",
                  fontSize: "11.5px",
                  fontWeight: newProductPlacement === "top" ? 600 : 400,
                  border: "none",
                  background:
                    newProductPlacement === "top"
                      ? "#111827"
                      : "var(--bg-base, #ffffff)",
                  color:
                    newProductPlacement === "top"
                      ? "#ffffff"
                      : "var(--fg-subtle, #6b7280)",
                  cursor: updatingPlacement ? "not-allowed" : "pointer",
                }}
              >
                Top (#1)
              </button>
              <button
                type="button"
                disabled={updatingPlacement}
                onClick={() => handlePlacementChange("bottom")}
                style={{
                  padding: "5px 10px",
                  fontSize: "11.5px",
                  fontWeight: newProductPlacement === "bottom" ? 600 : 400,
                  border: "none",
                  borderLeft: "1px solid var(--border-base, #d1d5db)",
                  background:
                    newProductPlacement === "bottom"
                      ? "#111827"
                      : "var(--bg-base, #ffffff)",
                  color:
                    newProductPlacement === "bottom"
                      ? "#ffffff"
                      : "var(--fg-subtle, #6b7280)",
                  cursor: updatingPlacement ? "not-allowed" : "pointer",
                }}
              >
                Bottom (End)
              </button>
            </div>
          </div>
        </div>

        {isFilteredView && (
          <div
            style={{
              marginTop: "10px",
              padding: "8px 12px",
              borderRadius: "6px",
              background: "var(--bg-subtle, #f9fafb)",
              border: "1px solid var(--border-base, #e5e7eb)",
              fontSize: "12px",
              color: "var(--fg-subtle, #4b5563)",
            }}
          >
            Showing <strong>{visibleProducts.length}</strong> of{" "}
            <strong>{stats.totalCount}</strong> products. Direct slot jump (
            <code>#</code>) and <strong>Top / Bottom</strong> buttons move items
            to their exact global position; clear filters to drag-and-drop
            across the full 4-column grid.
          </div>
        )}

        {toastMessage && (
          <div
            style={{
              marginTop: "10px",
              padding: "9px 14px",
              borderRadius: "6px",
              background: "rgba(21, 128, 61, 0.1)",
              border: "1px solid rgba(21, 128, 61, 0.3)",
              color: "#166534",
              fontSize: "12.5px",
              fontWeight: 500,
            }}
          >
            {toastMessage}
          </div>
        )}

        {errorMessage && (
          <div
            style={{
              marginTop: "10px",
              padding: "9px 14px",
              borderRadius: "6px",
              background: "rgba(220, 38, 38, 0.08)",
              border: "1px solid rgba(220, 38, 38, 0.25)",
              color: "#b91c1c",
              fontSize: "12.5px",
            }}
          >
            {errorMessage}
          </div>
        )}
      </div>

      {/* 4-Column 4:5 Lookbook Grid */}
      {loading ? (
        <div
          style={{
            padding: "48px 24px",
            textAlign: "center",
            fontSize: "13px",
            color: "var(--fg-subtle, #6b7280)",
          }}
        >
          Loading ILLUSION catalog merchandising grid...
        </div>
      ) : visibleProducts.length === 0 ? (
        <div
          style={{
            padding: "48px 24px",
            textAlign: "center",
            border: "1px solid var(--border-base, #e5e7eb)",
            borderRadius: "8px",
            background: "var(--bg-base, #ffffff)",
            fontSize: "13px",
            color: "var(--fg-subtle, #6b7280)",
          }}
        >
          No products match your current search or filter.
        </div>
      ) : (
        <div className="illusion-merch-grid">
          {visibleProducts.map((product) => {
            const globalIndex = globalIndexById.get(product.id) ?? 0
            const globalSlot = globalIndex + 1
            const draftValue =
              slotDrafts[product.id] !== undefined
                ? slotDrafts[product.id]
                : String(globalSlot)
            const isLowTestPrice =
              product.min_aed_price !== null && product.min_aed_price < 50
            const isDragged = draggedId === product.id
            const isDropTarget = dragOverId === product.id && !isDragged

            const commitDraftSlot = () => {
              const raw = slotDrafts[product.id]
              if (raw === undefined) return
              const parsed = parseInt(raw, 10)
              if (Number.isFinite(parsed) && parsed !== globalSlot) {
                jumpProductToSlot(product.id, parsed)
              } else {
                setSlotDrafts((prev) => {
                  const next = { ...prev }
                  delete next[product.id]
                  return next
                })
              }
            }

            return (
              <div
                key={product.id}
                className="illusion-merch-card"
                draggable={!isFilteredView}
                onDragStart={(e) => handleDragStart(e, product.id)}
                onDragOver={(e) => handleDragOver(e, product.id)}
                onDragLeave={() => {
                  if (dragOverId === product.id) setDragOverId(null)
                }}
                onDrop={(e) => handleDrop(e, product.id)}
                onDragEnd={handleDragEnd}
                style={{
                  background: "var(--bg-base, #ffffff)",
                  border: isDropTarget
                    ? "2px solid #0a0a0a"
                    : isLowTestPrice
                    ? "1px solid #f59e0b"
                    : "1px solid var(--border-base, #e5e7eb)",
                  borderRadius: "8px",
                  overflow: "hidden",
                  display: "flex",
                  flexDirection: "column",
                  opacity: isDragged ? 0.45 : 1,
                  cursor: isFilteredView ? "default" : "grab",
                }}
              >
                {/* Card Top Position & Direct Slot Jump Bar */}
                <div
                  style={{
                    padding: "8px 10px",
                    borderBottom: "1px solid var(--border-base, #e5e7eb)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "6px",
                    background: "var(--bg-subtle, #f9fafb)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    <span
                      style={{
                        background: "#0a0a0a",
                        color: "#ffffff",
                        fontSize: "11px",
                        fontWeight: 700,
                        padding: "2px 7px",
                        borderRadius: "4px",
                        letterSpacing: "0.03em",
                      }}
                    >
                      #{globalSlot}
                    </span>

                    <label
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                        fontSize: "11px",
                        color: "var(--fg-subtle, #6b7280)",
                      }}
                      title="Type target position and press Enter"
                    >
                      <span>Slot:</span>
                      <input
                        type="number"
                        min={1}
                        max={products.length}
                        value={draftValue}
                        onChange={(e) =>
                          setSlotDrafts((prev) => ({
                            ...prev,
                            [product.id]: e.target.value,
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault()
                            commitDraftSlot()
                          }
                        }}
                        onBlur={commitDraftSlot}
                        style={{
                          width: "52px",
                          padding: "2px 5px",
                          fontSize: "11.5px",
                          fontWeight: 600,
                          borderRadius: "4px",
                          border: "1px solid var(--border-base, #d1d5db)",
                          background: "var(--bg-field, #ffffff)",
                          color: "var(--fg-base, #111827)",
                          textAlign: "center",
                        }}
                      />
                    </label>
                  </div>

                  <span
                    style={{
                      fontSize: "10.5px",
                      fontWeight: 600,
                      textTransform: "uppercase",
                      letterSpacing: "0.04em",
                      color:
                        product.status === "published" ? "#15803d" : "#6b7280",
                    }}
                  >
                    {product.status}
                  </span>
                </div>

                {/* 4:5 Lookbook Thumbnail */}
                <div
                  style={{
                    position: "relative",
                    width: "100%",
                    aspectRatio: "4 / 5",
                    background: "#f4f4f5",
                    overflow: "hidden",
                  }}
                >
                  {product.thumbnail ? (
                    <img
                      src={product.thumbnail}
                      alt={product.title}
                      loading="lazy"
                      draggable={false}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        objectPosition: "top center",
                        display: "block",
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: "100%",
                        height: "100%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: "12px",
                        color: "#9ca3af",
                      }}
                    >
                      No Image
                    </div>
                  )}

                  {/* Quick link to open Medusa Product Editor */}
                  <a
                    href={`/app/products/${encodeURIComponent(product.id)}`}
                    style={{
                      position: "absolute",
                      bottom: "8px",
                      right: "8px",
                      background: "rgba(10, 10, 10, 0.76)",
                      color: "#ffffff",
                      fontSize: "10.5px",
                      fontWeight: 500,
                      padding: "3px 7px",
                      borderRadius: "4px",
                      textDecoration: "none",
                    }}
                  >
                    Edit &#8599;
                  </a>
                </div>

                {/* Product Title, Code & Price */}
                <div
                  style={{
                    padding: "10px 12px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "5px",
                    flex: "1 1 auto",
                  }}
                >
                  <div
                    style={{
                      fontSize: "12px",
                      fontWeight: 600,
                      lineHeight: 1.35,
                      color: "var(--fg-base, #111827)",
                      display: "-webkit-box",
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: "vertical",
                      overflow: "hidden",
                    }}
                    title={product.title}
                  >
                    {product.title}
                  </div>

                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "6px",
                      marginTop: "auto",
                      paddingTop: "4px",
                    }}
                  >
                    {product.product_code ? (
                      <code
                        style={{
                          fontSize: "10.5px",
                          padding: "1px 5px",
                          borderRadius: "4px",
                          background: "var(--bg-subtle, #f3f4f6)",
                          color: "var(--fg-subtle, #4b5563)",
                        }}
                      >
                        {product.product_code}
                      </code>
                    ) : (
                      <span
                        style={{
                          fontSize: "10.5px",
                          color: "var(--fg-muted, #9ca3af)",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                          maxWidth: "120px",
                        }}
                        title={product.handle}
                      >
                        /{product.handle}
                      </span>
                    )}

                    <span
                      style={{
                        fontSize: "11.5px",
                        fontWeight: 600,
                        padding: isLowTestPrice ? "2px 6px" : "0",
                        borderRadius: isLowTestPrice ? "4px" : "0",
                        background: isLowTestPrice ? "#fef3c7" : "transparent",
                        color: isLowTestPrice
                          ? "#92400e"
                          : "var(--fg-base, #111827)",
                        border: isLowTestPrice ? "1px solid #f59e0b" : "none",
                      }}
                    >
                      {formatAedPrice(product.min_aed_price)}
                      {isLowTestPrice ? " · TEST" : ""}
                    </span>
                  </div>
                </div>

                {/* Quick Move Action Footer */}
                <div
                  style={{
                    padding: "8px 10px",
                    borderTop: "1px solid var(--border-base, #e5e7eb)",
                    display: "grid",
                    gridTemplateColumns: "1.2fr 0.8fr 0.8fr 1.2fr",
                    gap: "5px",
                    background: "var(--bg-subtle, #f9fafb)",
                  }}
                >
                  <button
                    type="button"
                    className="illusion-merch-btn"
                    disabled={globalSlot <= 1}
                    onClick={() => jumpProductToSlot(product.id, 1)}
                    title="Pin to Top (#1)"
                  >
                    Top (#1)
                  </button>
                  <button
                    type="button"
                    className="illusion-merch-btn"
                    disabled={globalSlot <= 1}
                    onClick={() =>
                      jumpProductToSlot(product.id, globalSlot - 1)
                    }
                    title="Move earlier by 1 slot"
                  >
                    &larr;
                  </button>
                  <button
                    type="button"
                    className="illusion-merch-btn"
                    disabled={globalSlot >= products.length}
                    onClick={() =>
                      jumpProductToSlot(product.id, globalSlot + 1)
                    }
                    title="Move later by 1 slot"
                  >
                    &rarr;
                  </button>
                  <button
                    type="button"
                    className="illusion-merch-btn"
                    disabled={globalSlot >= products.length}
                    onClick={() =>
                      jumpProductToSlot(product.id, products.length)
                    }
                    title={`Send to Bottom (#${products.length})`}
                  >
                    Bottom
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Merchandising",
  icon: MerchandisingGridIcon as Parameters<typeof defineRouteConfig>[0]["icon"],
})

export default MerchandisingAdminPage
