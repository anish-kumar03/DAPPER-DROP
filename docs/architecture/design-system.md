# Dapper Drop Design System (Phase 02)

- **Brand**: Dapper Drop (`https://dapperdrop.online`)
- **Tagline**: _Style Drops. Smarter Finds._
- **Visual Direction**: Crisp sky-blue and deep navy menswear & deal-discovery interface engineered for high readability, zero horizontal overflow, and strict WCAG 2.1 AA contrast.

## 1. Color System & Semantic Tokens (`src/app/globals.css`)

| Token                 | Hex       | Role                                                                                                       |
| --------------------- | --------- | ---------------------------------------------------------------------------------------------------------- |
| `--dd-primary`        | `#8FC9F4` | Primary interactive CTA background (paired with `#172B40` ink for ~8.9:1 contrast)                         |
| `--dd-primary-hover`  | `#66B3ED` | Primary interactive hover & active focus ring                                                              |
| `--dd-light-blue`     | `#EAF5FF` | Secondary pills, utility strip, mega menu accents, and subtle surfaces                                     |
| `--dd-white`          | `#FFFFFF` | Card, header, popover, modal, drawer, and footer surfaces                                                  |
| `--dd-background`     | `#F7FAFD` | Application canvas background                                                                              |
| `--dd-text-primary`   | `#172B40` | Primary typography, brand mark base, and dark ink                                                          |
| `--dd-text-secondary` | `#718096` | Secondary design token (`--dd-text-muted-aa: #4E6075` used where small copy requires >= 4.5:1 AA contrast) |
| `--dd-border`         | `#E5EDF5` | Card, table, input, and divider borders                                                                    |
| `--dd-success`        | `#16865B` | In-stock and verified savings indicators                                                                   |
| `--dd-sale`           | `#E65C5C` | Deal markdown and price-drop accents (`--dd-sale-ink: #B92D2D` on `--dd-sale-tint: #FDEEEE`)               |

## 2. Typography Scale (`Inter` + `Geist_Mono`)

Configured via `next/font/google` in `src/app/layout.tsx` and mapped to `--font-sans` / `--font-heading` in `src/app/globals.css`:

- `.dd-text-display`: `clamp(1.875rem, 3.4vw, 3.125rem)`, weight `700`
- `.dd-text-page-heading`: `clamp(1.5rem, 2.4vw, 2.125rem)`, weight `700`
- `.dd-text-section-heading`: `clamp(1.1875rem, 1.75vw, 1.5rem)`, weight `700`
- `.dd-text-product-title`: `0.9375rem`, weight `600`
- `.dd-text-body`: `0.9375rem`, line-height `1.6`
- `.dd-text-caption`: `0.75rem`, line-height `1.4`
- `.dd-text-price`: `tabular-nums`, weight `700`

## 3. Brand Assets & Campaign Imagery Policy

- **Brand Vector Assets**: `public/brand/dapper-drop-mark.svg`, `public/brand/dapper-drop-logo.svg`, `src/app/icon.svg`, `src/app/favicon.ico`, `src/app/apple-icon.tsx`, `src/app/opengraph-image.tsx`, `src/app/twitter-image.tsx`.
- **AI Editorial Campaign Imagery**: Stored exclusively under `public/campaigns/` (`hero-campaign.jpg`, `menswear-campaign.jpg`, `footwear-campaign.jpg`, `essentials-campaign.jpg`, `grooming-campaign.jpg`) for editorial banners and lookbook collections.
- **Fixture Separation Policy**: Development product cards (`ProductCard` and `ProductGallery`) use `FixtureProductArtwork` architectural schematics explicitly labelled `DEV FIXTURE`, never AI-generated garments masquerading as verified retailer product photos.

## 4. Editable Homepage Configuration

Homepage sections (`A` through `O` plus `SiteFooter`) are driven declaratively from `src/config/homepage.ts` (`HOMEPAGE_SECTIONS`), allowing section ordering, visibility toggles, copy, and display limits to be updated centrally.
