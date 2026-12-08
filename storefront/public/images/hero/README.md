# ILLUSION — Homepage Main Hero Assets (`public/images/hero/`)

Drop viewport-matched hero campaign files directly into this folder to update Section 1 (Homepage Main Hero Banner) automatically without touching code:

1. **Desktop & Tablet (`>= 768px`) — Strict `2 : 1` Landscape**
   - **Filename:** `hero-desktop.webp`, `hero-desktop.jpg`, `hero-desktop.jpeg`, or `hero-desktop.png`
   - **Recommended Dimensions:** `3840 × 1920` px (or `2880 × 1440` px)
   - **Composition Note:** Keep the left `~38%` calm/uncluttered for the container-proportional (`cqw`) editorial copy block.

2. **Mobile (`< 768px`) — Strict `4 : 5` Vertical Portrait**
   - **Filename:** `hero-mobile.webp`, `hero-mobile.jpg`, `hero-mobile.jpeg`, or `hero-mobile.png`
   - **Recommended Dimensions:** `1536 × 1920` px (or `1200 × 1500` px)
   - **Composition Note:** Keep the lower `~28%` clear for the mobile lower-left headline & CTA overlay.

## Resolution Priority
1. **Medusa Product Metadata Override** (on the featured hero product): `hero_desktop_image` (or `hero_image`) and `hero_mobile_image`
2. **Local Static Auto-Discovery** (`storefront/public/images/hero/`): `hero-desktop.<ext>` and `hero-mobile.<ext>` (checked in order: `.webp`, `.jpg`, `.jpeg`, `.png`)
3. **Catalog Product Fallback**: Featured hero product's primary `4:5` catalog image (`images[0].url` / `thumbnail`), falling back to `/images/hero-editorial.jpg`.
