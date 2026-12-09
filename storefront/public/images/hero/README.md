# ILLUSION — Homepage Main Hero Assets (`public/images/hero/`)

Drop hero files into this folder to automatically sync both the banner artwork **and** the featured gown's title, description, mobile `4:5` portrait, and `/products/<handle>` link:

- **Automatic Dress Matching (`<product-handle>--desktop.<ext>`):** Name your `2:1` desktop banner (`3840 × 1920` px) after the gown's exact Medusa URL handle — e.g. `noir-lace-corset-mermaid-gown--desktop.jpeg` (supports `.webp`, `.jpg`, `.jpeg`, `.png`; if multiple exist, the newest modified file wins). Optionally add `<product-handle>--mobile.jpg` (`4:5` at `1536 × 1920` px); if omitted, mobile automatically uses that gown's native `4:5` Medusa gallery portrait.
- **Optional `hero.json` Override (Collection / Campaign Banners):** Create `hero.json` in this folder to customize copy or point to a collection route (`{ "handle"?: string, "desktopImage"?: string, "mobileImage"?: string, "kicker"?: string, "title"?: string, "subtitle"?: string, "ctaText"?: string, "href"?: string }`).
- **Medusa Admin Pinning (`metadata.is_hero`):** Setting `is_hero: "true"` in any product's Medusa Admin metadata takes top priority (`Priority 1` -> `hero.json` -> `<handle>--desktop.<ext>` -> legacy `hero-desktop.<ext>` / catalog fallback).
