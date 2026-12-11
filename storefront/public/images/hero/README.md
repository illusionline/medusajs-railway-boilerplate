# ILLUSION — Homepage Main Hero Assets (`public/images/hero/`)

Drop hero files into this folder to automatically sync both the banner artwork **and** the featured gown's title, description, mobile `4:5` portrait, and `/products/<handle>` link:

- **Automatic Dress Matching (`<product-handle>--desktop.<ext>`):** Name your `2:1` desktop banner (`2880 × 1440` px max) after the gown's exact Medusa URL handle — e.g. `noir-lace-corset-mermaid-gown--desktop.webp` (dropping `.jpg`, `.jpeg`, `.png`, `.avif`, or `.webp` automatically converts to visual-lossless Q92 `.webp` without upscaling and generates `src/lib/hero-manifest.json` during `pnpm build`). Optionally add `<product-handle>--mobile.<ext>` (`4:5` portrait); if omitted, mobile automatically uses that gown's native `4:5` Medusa gallery portrait.
- **Optional `hero.json` Override (Collection / Campaign Banners):** Create `hero.json` in this folder to customize copy or point to a collection route (`{ "handle"?: string, "desktopImage"?: string, "mobileImage"?: string, "kicker"?: string, "title"?: string, "subtitle"?: string, "ctaText"?: string, "href"?: string }`).
- **Medusa Admin Pinning (`metadata.is_hero`):** Setting `is_hero: "true"` in any product's Medusa Admin metadata takes top priority (`Priority 1` -> `hero.json` -> `<handle>--desktop.<ext>` -> legacy `hero-desktop.<ext>` / catalog fallback).
