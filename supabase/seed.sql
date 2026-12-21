-- Phase 03 Deterministic Development Seed Data
-- Safe to run repeatedly via `npx supabase db reset`.
-- ============================================================================
-- 1. CATEGORIES (34 canonical men's subcategories)
-- ============================================================================
INSERT INTO public.categories (
    id,
    slug,
    name,
    department,
    description,
    sort_order
  )
VALUES -- Clothing (12)
  (
    '10000000-0000-4000-8000-000000000101',
    'shirts',
    'Shirts',
    'clothing',
    'Oxford, linen, poplin, and structured overshirts.',
    10
  ),
  (
    '10000000-0000-4000-8000-000000000102',
    't-shirts',
    'T-shirts',
    'clothing',
    'Heavyweight Supima, relaxed crewnecks, and multipack basics.',
    20
  ),
  (
    '10000000-0000-4000-8000-000000000103',
    'polo-t-shirts',
    'Polo T-shirts',
    'clothing',
    'Pique knit and smart-casual collared polos.',
    30
  ),
  (
    '10000000-0000-4000-8000-000000000104',
    'jeans',
    'Jeans',
    'clothing',
    'Slim-straight, tapered, and selvedge denim cuts.',
    40
  ),
  (
    '10000000-0000-4000-8000-000000000105',
    'trousers',
    'Trousers',
    'clothing',
    'Pleated tailored pants, chinos, and crisp office trousers.',
    50
  ),
  (
    '10000000-0000-4000-8000-000000000106',
    'cargos',
    'Cargos',
    'clothing',
    'Utility ripstop and tapered everyday cargos.',
    60
  ),
  (
    '10000000-0000-4000-8000-000000000107',
    'joggers',
    'Joggers',
    'clothing',
    'Tapered French terry and commuter knit joggers.',
    70
  ),
  (
    '10000000-0000-4000-8000-000000000108',
    'shorts',
    'Shorts',
    'clothing',
    'Tailored chino shorts and breathable lounge styles.',
    80
  ),
  (
    '10000000-0000-4000-8000-000000000109',
    'jackets',
    'Jackets',
    'clothing',
    'Harrington, bomber, denim, and weather-ready shells.',
    90
  ),
  (
    '10000000-0000-4000-8000-000000000110',
    'hoodies',
    'Hoodies',
    'clothing',
    'Structured fleece pullovers and zip-through layers.',
    100
  ),
  (
    '10000000-0000-4000-8000-000000000111',
    'innerwear',
    'Innerwear',
    'clothing',
    'Breathable cotton briefs, trunks, and undershirts.',
    110
  ),
  (
    '10000000-0000-4000-8000-000000000112',
    'ethnic-wear',
    'Ethnic wear',
    'clothing',
    'Short kurtas, Nehru jackets, and festive silhouettes.',
    120
  ),
  -- Shoes (8)
  (
    '10000000-0000-4000-8000-000000000201',
    'sneakers',
    'Sneakers',
    'shoes',
    'Low-top leather court sneakers and retro runners.',
    10
  ),
  (
    '10000000-0000-4000-8000-000000000202',
    'casual-shoes',
    'Casual shoes',
    'shoes',
    'Canvas slip-ons, suede derbies, and everyday trainers.',
    20
  ),
  (
    '10000000-0000-4000-8000-000000000203',
    'formal-shoes',
    'Formal shoes',
    'shoes',
    'Oxfords, brogues, monk straps, and dress derbies.',
    30
  ),
  (
    '10000000-0000-4000-8000-000000000204',
    'sports-shoes',
    'Sports shoes',
    'shoes',
    'Cushioned road runners and cross-training footwear.',
    40
  ),
  (
    '10000000-0000-4000-8000-000000000205',
    'loafers',
    'Loafers',
    'shoes',
    'Penny loafers, driving moccasins, and suede tassels.',
    50
  ),
  (
    '10000000-0000-4000-8000-000000000206',
    'sandals',
    'Sandals',
    'shoes',
    'Strapped leather and cushioned recovery sandals.',
    60
  ),
  (
    '10000000-0000-4000-8000-000000000207',
    'slides',
    'Slides',
    'shoes',
    'Molded EVA post-gym and poolside slides.',
    70
  ),
  (
    '10000000-0000-4000-8000-000000000208',
    'clogs',
    'Clogs',
    'shoes',
    'Contoured slip-on utility and suede clogs.',
    80
  ),
  -- Accessories (6)
  (
    '10000000-0000-4000-8000-000000000301',
    'belts',
    'Belts',
    'accessories',
    'Reversible formal straps and braided casual belts.',
    10
  ),
  (
    '10000000-0000-4000-8000-000000000302',
    'wallets',
    'Wallets',
    'accessories',
    'Slim RFID bifold wallets and minimalist cardholders.',
    20
  ),
  (
    '10000000-0000-4000-8000-000000000303',
    'watches',
    'Watches',
    'accessories',
    'Chronographs, field watches, and minimalist dress dials.',
    30
  ),
  (
    '10000000-0000-4000-8000-000000000304',
    'ties',
    'Ties',
    'accessories',
    'Woven silk neckties, knit ties, and pocket squares.',
    40
  ),
  (
    '10000000-0000-4000-8000-000000000305',
    'bags',
    'Bags',
    'accessories',
    'Work backpacks, leather duffels, and crossbody slings.',
    50
  ),
  (
    '10000000-0000-4000-8000-000000000306',
    'sunglasses',
    'Sunglasses',
    'accessories',
    'Polarized aviators, wayfarers, and acetate frames.',
    60
  ),
  -- Grooming (8)
  (
    '10000000-0000-4000-8000-000000000401',
    'skincare',
    'Skincare',
    'grooming',
    'Targeted serums, under-eye gels, and barrier care.',
    10
  ),
  (
    '10000000-0000-4000-8000-000000000402',
    'face-wash',
    'Face wash',
    'grooming',
    'Salicylic, charcoal, and gentle hydrating cleansers.',
    20
  ),
  (
    '10000000-0000-4000-8000-000000000403',
    'moisturizers',
    'Moisturizers',
    'grooming',
    'Oil-free matte gels and ceramide daily lotions.',
    30
  ),
  (
    '10000000-0000-4000-8000-000000000404',
    'sunscreen',
    'Sunscreen',
    'grooming',
    'Zero-white-cast broad-spectrum SPF 50 protection.',
    40
  ),
  (
    '10000000-0000-4000-8000-000000000405',
    'haircare',
    'Haircare',
    'grooming',
    'Matte clays, sea-salt sprays, and fortifying shampoos.',
    50
  ),
  (
    '10000000-0000-4000-8000-000000000406',
    'perfumes',
    'Perfumes',
    'grooming',
    'Woody, citrus, aquatic, and amber Eau de Parfums.',
    60
  ),
  (
    '10000000-0000-4000-8000-000000000407',
    'trimmers',
    'Trimmers',
    'grooming',
    'Cordless beard trimmers and precision body groomers.',
    70
  ),
  (
    '10000000-0000-4000-8000-000000000408',
    'grooming-kits',
    'Grooming kits',
    'grooming',
    'Curated travel skincare, shave, and beard gift sets.',
    80
  ) ON CONFLICT (slug) DO
UPDATE
SET name = EXCLUDED.name,
  department = EXCLUDED.department,
  description = EXCLUDED.description,
  sort_order = EXCLUDED.sort_order;
-- ============================================================================
-- 2. BRANDS
-- ============================================================================
INSERT INTO public.brands (id, slug, name, description, is_featured)
VALUES (
    '20000000-0000-4000-8000-000000000001',
    'northloom-atelier',
    'Northloom Atelier',
    'Seed brand fixture for tailored shirts and trousers.',
    true
  ),
  (
    '20000000-0000-4000-8000-000000000002',
    'harbor-knit',
    'Harbor & Knit',
    'Seed brand fixture for Supima tees and polos.',
    true
  ),
  (
    '20000000-0000-4000-8000-000000000003',
    'stridecraft',
    'Stridecraft Studio',
    'Seed brand fixture for court sneakers and runners.',
    true
  ),
  (
    '20000000-0000-4000-8000-000000000004',
    'cobble-and-last',
    'Cobble & Last',
    'Seed brand fixture for formal dress shoes and loafers.',
    true
  ),
  (
    '20000000-0000-4000-8000-000000000005',
    'meridian-carry',
    'Meridian Carry',
    'Seed brand fixture for belts, wallets, and field watches.',
    true
  ),
  (
    '20000000-0000-4000-8000-000000000006',
    'clearwater-labs',
    'Clearwater Labs',
    'Seed brand fixture for daily SPF, skincare, and trimmers.',
    true
  ) ON CONFLICT (slug) DO
UPDATE
SET name = EXCLUDED.name,
  description = EXCLUDED.description,
  is_featured = EXCLUDED.is_featured;
-- ============================================================================
-- 3. MARKETPLACES & MARKETPLACE CATEGORIES
-- ============================================================================
INSERT INTO public.marketplaces (
    id,
    code,
    name,
    base_url,
    affiliate_program_name,
    allowed_redirect_hosts,
    is_active,
    sync_enabled
  )
VALUES (
    '30000000-0000-4000-8000-000000000001',
    'flipkart',
    'Flipkart',
    'https://www.flipkart.com',
    'Flipkart Affiliate API',
    ARRAY ['flipkart.com', 'www.flipkart.com', 'dl.flipkart.com', 'fkrt.it'],
    true,
    false
  ),
  (
    '30000000-0000-4000-8000-000000000002',
    'dapper-drop-manual',
    'Dapper Drop Direct / Curated',
    'https://dapperdrop.online',
    'Direct & Manual Curation',
    ARRAY ['dapperdrop.online', 'www.dapperdrop.online'],
    true,
    false
  ) ON CONFLICT (code) DO
UPDATE
SET name = EXCLUDED.name,
  base_url = EXCLUDED.base_url,
  allowed_redirect_hosts = EXCLUDED.allowed_redirect_hosts;
INSERT INTO public.marketplace_categories (
    marketplace_id,
    external_category_id,
    external_category_name,
    category_id
  )
VALUES (
    '30000000-0000-4000-8000-000000000001',
    'clo_ash_shi',
    'Men''s Casual & Formal Shirts',
    '10000000-0000-4000-8000-000000000101'
  ),
  (
    '30000000-0000-4000-8000-000000000001',
    'sho_sne_men',
    'Men''s Sneakers',
    '10000000-0000-4000-8000-000000000201'
  ),
  (
    '30000000-0000-4000-8000-000000000001',
    'acc_wat_men',
    'Men''s Watches',
    '10000000-0000-4000-8000-000000000303'
  ),
  (
    '30000000-0000-4000-8000-000000000001',
    'gro_sun_men',
    'Men''s Sunscreens',
    '10000000-0000-4000-8000-000000000404'
  ) ON CONFLICT (marketplace_id, external_category_id) DO NOTHING;
-- ============================================================================
-- 4. PRODUCTS (Demonstrating AFFILIATE, MANUAL, OWNED + DRAFT visibility)
-- ============================================================================
INSERT INTO public.products (
    id,
    slug,
    title,
    description,
    brand_id,
    category_id,
    product_type,
    publishing_status,
    featured_status,
    specifications
  )
VALUES (
    '40000000-0000-4000-8000-000000000001',
    'brushed-oxford-button-down-sky-blue',
    'Brushed Cotton Oxford Button-Down Shirt',
    'Combed cotton Oxford weave shirt with soft roll button-down collar and tailored everyday drape.',
    '20000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000101',
    'AFFILIATE',
    'PUBLISHED',
    'FEATURED',
    '[{"key":"Fabric","value":"100% Combed Cotton Oxford","group":"Material"},{"key":"Fit","value":"Tailored Regular","group":"Sizing"},{"key":"Collar","value":"Soft-Roll Button-Down","group":"Construction"}]'::jsonb
  ),
  (
    '40000000-0000-4000-8000-000000000002',
    'minimal-leather-court-sneakers-white',
    'Full-Grain Leather Minimal Court Sneakers',
    'Low-profile leather court sneaker built on a stitched cup sole with removable cushioned footbed.',
    '20000000-0000-4000-8000-000000000003',
    '10000000-0000-4000-8000-000000000201',
    'MANUAL',
    'PUBLISHED',
    'TRENDING',
    '[{"key":"Upper Material","value":"Full-Grain Leather","group":"Material"},{"key":"Sole","value":"Stitched Rubber Cup Sole","group":"Construction"},{"key":"Lining","value":"Breathable Pigskin Leather","group":"Comfort"}]'::jsonb
  ),
  (
    '40000000-0000-4000-8000-000000000003',
    'dapper-drop-capsule-wardrobe-kit',
    'Dapper Drop Capsule Everyday Essentials Pack',
    'First-party curated Supima tee and leather cardholder bundle.',
    '20000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000102',
    'OWNED',
    'PUBLISHED',
    'HERO',
    '[{"key":"Jersey Weight","value":"220 GSM Supima Cotton","group":"Material"},{"key":"Cardholder","value":"Full-Grain Vegetable Tanned","group":"Accessories"}]'::jsonb
  ),
  (
    '40000000-0000-4000-8000-000000000004',
    'unpublished-draft-blazer-preview',
    'Unpublished Draft Structured Wool Blazer',
    'Internal draft record used to verify RLS hides non-published rows from public callers.',
    '20000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000109',
    'MANUAL',
    'DRAFT',
    'NONE',
    '[]'::jsonb
  ) ON CONFLICT (slug) DO
UPDATE
SET title = EXCLUDED.title,
  product_type = EXCLUDED.product_type,
  publishing_status = EXCLUDED.publishing_status,
  featured_status = EXCLUDED.featured_status,
  specifications = EXCLUDED.specifications;
INSERT INTO public.product_categories (product_id, category_id, is_primary)
VALUES (
    '40000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000101',
    true
  ),
  (
    '40000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000201',
    true
  ),
  (
    '40000000-0000-4000-8000-000000000003',
    '10000000-0000-4000-8000-000000000102',
    true
  ),
  (
    '40000000-0000-4000-8000-000000000004',
    '10000000-0000-4000-8000-000000000109',
    true
  ) ON CONFLICT (product_id, category_id) DO NOTHING;
INSERT INTO public.product_variants (
    id,
    product_id,
    sku,
    variant_label,
    size_code,
    color_name,
    color_hex
  )
VALUES (
    '41000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000001',
    'NL-OXF-SKY-M',
    'Sky Blue / M',
    'M',
    'Sky Blue',
    '#8FC9F4'
  ),
  (
    '41000000-0000-4000-8000-000000000002',
    '40000000-0000-4000-8000-000000000001',
    'NL-OXF-SKY-L',
    'Sky Blue / L',
    'L',
    'Sky Blue',
    '#8FC9F4'
  ),
  (
    '41000000-0000-4000-8000-000000000003',
    '40000000-0000-4000-8000-000000000002',
    'SC-CRT-WHT-UK9',
    'Chalk White / UK 9',
    'UK 9',
    'Chalk White',
    '#FFFFFF'
  ) ON CONFLICT (product_id, sku) DO NOTHING;
INSERT INTO public.product_tags (product_id, tag)
VALUES ('40000000-0000-4000-8000-000000000001', 'oxford'),
  (
    '40000000-0000-4000-8000-000000000001',
    'office-wear'
  ),
  (
    '40000000-0000-4000-8000-000000000002',
    'court-sneakers'
  ),
  (
    '40000000-0000-4000-8000-000000000003',
    'capsule-wardrobe'
  ) ON CONFLICT (product_id, tag) DO NOTHING;
INSERT INTO public.external_product_identifiers (
    product_id,
    marketplace_id,
    external_product_id,
    external_sku,
    canonical_url
  )
VALUES (
    '40000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000001',
    'FK-SEED-OXF-001',
    'FK-OXF-001',
    'https://www.flipkart.com/seed-preview/oxf-001'
  ),
  (
    '40000000-0000-4000-8000-000000000002',
    '30000000-0000-4000-8000-000000000002',
    'DD-MAN-CRT-002',
    'DD-CRT-002',
    'https://dapperdrop.online/product/minimal-leather-court-sneakers-white'
  ) ON CONFLICT (marketplace_id, external_product_id) DO NOTHING;
-- ============================================================================
-- 5. OFFERS & APPEND-ONLY HISTORY
-- ============================================================================
INSERT INTO public.product_offers (
    id,
    product_id,
    marketplace_id,
    external_product_id,
    source_product_url,
    affiliate_url,
    selling_price,
    mrp,
    currency,
    stock_status,
    data_source,
    sync_status,
    is_active
  )
VALUES (
    '50000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000001',
    'FK-SEED-OXF-001',
    'https://www.flipkart.com/seed-preview/oxf-001',
    'https://dapperdrop.online/deals?preview=fk-seed-oxf-001',
    1649.00,
    2999.00,
    'INR',
    'IN_STOCK',
    'API_FEED',
    'ACTIVE',
    true
  ),
  (
    '50000000-0000-4000-8000-000000000002',
    '40000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000002',
    'DD-MAN-OXF-001',
    'https://dapperdrop.online/product/brushed-oxford-button-down-sky-blue',
    'https://dapperdrop.online/deals?preview=dd-man-oxf-001',
    1749.00,
    2999.00,
    'INR',
    'IN_STOCK',
    'ADMIN_MANUAL',
    'ACTIVE',
    true
  ),
  (
    '50000000-0000-4000-8000-000000000003',
    '40000000-0000-4000-8000-000000000002',
    '30000000-0000-4000-8000-000000000002',
    'DD-MAN-CRT-002',
    'https://dapperdrop.online/product/minimal-leather-court-sneakers-white',
    'https://dapperdrop.online/deals?preview=dd-man-crt-002',
    3199.00,
    5499.00,
    'INR',
    'IN_STOCK',
    'ADMIN_MANUAL',
    'ACTIVE',
    true
  ),
  (
    '50000000-0000-4000-8000-000000000004',
    '40000000-0000-4000-8000-000000000003',
    '30000000-0000-4000-8000-000000000002',
    'DD-OWN-CAP-003',
    'https://dapperdrop.online/product/dapper-drop-capsule-wardrobe-kit',
    'https://dapperdrop.online/deals?preview=dd-own-cap-003',
    2499.00,
    3999.00,
    'INR',
    'IN_STOCK',
    'ADMIN_MANUAL',
    'ACTIVE',
    true
  ) ON CONFLICT (marketplace_id, external_product_id) DO
UPDATE
SET selling_price = EXCLUDED.selling_price,
  mrp = EXCLUDED.mrp,
  stock_status = EXCLUDED.stock_status;
UPDATE public.product_offers
SET deal_status = 'ACTIVE',
  last_checked_at = now(),
  verified_until = now() + interval '24 hours'
WHERE id IN (
    '50000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000002',
    '50000000-0000-4000-8000-000000000003',
    '50000000-0000-4000-8000-000000000004'
  );
INSERT INTO public.price_history (
    id,
    offer_id,
    product_id,
    marketplace_id,
    previous_price,
    new_price,
    currency,
    source_reference
  )
VALUES (
    '60000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000001',
    1999.00,
    1649.00,
    'INR',
    'seed:initial-price-drop'
  ) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.stock_history (
    id,
    offer_id,
    product_id,
    marketplace_id,
    previous_status,
    new_status,
    source_reference,
    api_check_succeeded
  )
VALUES (
    '61000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000001',
    'UNKNOWN',
    'IN_STOCK',
    'seed:initial-stock-check',
    true
  ) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.deal_events (
    id,
    offer_id,
    product_id,
    marketplace_id,
    event_type,
    previous_price,
    new_price,
    discount_percent
  )
VALUES (
    '62000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000001',
    'PRICE_DROP',
    1999.00,
    1649.00,
    45
  ) ON CONFLICT (id) DO NOTHING;
-- ============================================================================
-- 6. ADMINISTRATION & EDITORIAL CONTENT
-- ============================================================================
INSERT INTO public.banners (
    slug,
    title,
    subtitle,
    cta_label,
    cta_href,
    storage_bucket,
    storage_path,
    placement,
    publishing_status,
    sort_order
  )
VALUES (
    'phase-03-hero-banner',
    'Style Drops. Smarter Finds.',
    'Database-backed editorial hero configuration.',
    'Explore Deals',
    '/deals',
    'promotional-banners',
    'campaigns/hero-campaign.jpg',
    'HERO',
    'PUBLISHED',
    1
  ) ON CONFLICT (slug) DO NOTHING;
INSERT INTO public.homepage_sections (
    section_key,
    display_order,
    is_enabled,
    eyebrow,
    title,
    subtitle,
    cta_label,
    cta_href,
    max_items
  )
VALUES (
    'hero',
    1,
    true,
    'Dapper Drop',
    'Style Drops. Smarter Finds.',
    'Curated menswear & deal discovery.',
    'Explore Today''s Deals',
    '/deals',
    1
  ),
  (
    'shop-by-category',
    2,
    true,
    'Departments',
    'Shop by category',
    'Browse 34 curated men''s categories.',
    'All Departments',
    '/men',
    4
  ),
  (
    'todays-best-deals',
    3,
    true,
    'High Markdowns',
    'Today''s Best Deals',
    'Top active markdowns across partner offers.',
    'View all deals',
    '/deals',
    4
  ) ON CONFLICT (section_key) DO NOTHING;
INSERT INTO public.article_categories (id, slug, name, description, sort_order)
VALUES (
    '70000000-0000-4000-8000-000000000001',
    'wardrobe-guides',
    'Wardrobe Guides',
    'Foundational menswear styling and capsule guides.',
    5
  ),
  (
    '70000000-0000-4000-8000-000000000002',
    'budget-shirts',
    'Best Budget Shirts',
    'Fabric weight, weave breathability, and collar craftsmanship across everyday shirts.',
    20
  ),
  (
    '70000000-0000-4000-8000-000000000003',
    'sneaker-recommendations',
    'Everyday Sneaker Recommendations',
    'Outsole cushioning, upper leather durability, and versatile court & trainer picks.',
    30
  ),
  (
    '70000000-0000-4000-8000-000000000004',
    'skincare-essentials',
    'Skincare Essentials',
    'SPF formulation checks, active ingredient pairings, and barrier hydration routines.',
    50
  ) ON CONFLICT (slug) DO NOTHING;
INSERT INTO public.articles (
    id,
    slug,
    title,
    excerpt,
    body_markdown,
    article_category_id,
    author_name,
    author_role,
    seo_title,
    seo_description,
    reading_time_minutes,
    related_department,
    is_featured,
    publishing_status,
    published_at
  )
VALUES (
    '71000000-0000-4000-8000-000000000001',
    'five-piece-smart-casual-rotation',
    'Building a 5-Piece Smart Casual Rotation',
    'How to pair Oxford shirting, stretch trousers, and minimalist leather court sneakers without redundant closet overlap.',
    '# Building a 5-Piece Smart Casual Rotation\n\n## Core Fit Architecture\nStart with breathable 145–160 GSM Oxford cotton shirting, neutral high-twist chinos, and clean full-grain leather court sneakers.\n\n## Care & Longevity Notes\nRotate leather sneakers with cedar shoe trees between wears and air-dry button-downs on structured hangers.',
    (
      SELECT id
      FROM public.article_categories
      WHERE slug = 'wardrobe-guides'
      LIMIT 1
    ), 'Arjun Mehta', 'Menswear Research Editor', 'Building a 5-Piece Smart Casual Menswear Rotation', 'A practical guide to pairing Oxford button-down shirts, tailored trousers, and court sneakers for versatile everyday wear.', 6, 'clothing', true,
    'PUBLISHED',
    now()
  ),
  (
    '71000000-0000-4000-8000-000000000002',
    'oxford-vs-poplin-budget-shirt-guide',
    'Oxford vs Poplin: How to Judge Budget Men''s Shirts Before Buying',
    'Inspect stitch density, collar interfacing, and fabric GSM to separate durable shirts from disposable weaves.',
    '# Oxford vs Poplin: How to Judge Budget Men''s Shirts\n\n## Weave Weight & Climate Fit\nBasketweave Oxford holds structure cleanly across humid commutes, while crisp poplin layers cleanly beneath structured knitwear.\n\n## Stitching & Seam Checklist\nCheck for clean single-needle side seams, fused-free collar roll, and lock-stitched buttonholes.',
    (
      SELECT id
      FROM public.article_categories
      WHERE slug = 'budget-shirts'
      LIMIT 1
    ), 'Rohan Kulkarni', 'Apparel Construction Analyst', 'Oxford vs Poplin Men''s Shirt Buying Guide', 'Compare weave GSM, seam density, and breathability before purchasing affordable men''s formal and casual shirts.', 5, 'clothing', false, 'PUBLISHED', now()
  ),
  (
    '71000000-0000-4000-8000-000000000003',
    'everyday-leather-sneaker-durability-guide',
    'Everyday Men''s Sneakers: Cup-Sole Stitching, Leather Grain & Arch Support',
    'Technical breakdown of stitched cupsoles, heel-counter reinforcement, and leather conditioning for daily commute footwear.',
    '# Everyday Men''s Sneakers Guide\n\n## Outsole Construction\nStitched rubber cupsoles resist edge separation longer than purely cemented foam soles under wet-monsoon wear.\n\n## Leather & Care Pairing\nAvoid harsh bleaches on white court leather; wipe lightly with damp microfiber cloth after wearing.',
    (
      SELECT id
      FROM public.article_categories
      WHERE slug = 'sneaker-recommendations'
      LIMIT 1
    ), 'Kabir Nair', 'Footwear Specialist', 'Everyday Men''s Leather Sneaker Buying & Care Guide', 'Learn how stitched cupsoles, grain thickness, and heel counters determine everyday sneaker comfort and longevity.', 5, 'shoes', false, 'PUBLISHED', now()
  ),
  (
    '71000000-0000-4000-8000-000000000004',
    'mens-three-step-skincare-spf-guide',
    'A Research-Backed 3-Step Skincare & Broad-Spectrum SPF Guide for Men',
    'Understand pH-balanced cleansers, barrier moisturizers, and PA++++ UVA filters without multi-step complexity.',
    '# 3-Step Men''s Skincare & SPF Framework\n\n## Gentle Barrier Cleansing\nChoose sulphate-free salicylic or amino-acid cleansers that remove urban particulate grime without stripping lipids.\n\n## Broad-Spectrum UV Protection\nLook for SPF 50 with clear PA+++ or PA++++ UVA ratings in lightweight gel-cream emulsions suitable for humid weather.',
    (
      SELECT id
      FROM public.article_categories
      WHERE slug = 'skincare-essentials'
      LIMIT 1
    ), 'Dr. Sameer Verma', 'Grooming Formulation Reviewer', 'Men''s 3-Step Skincare & Broad-Spectrum Sunscreen Guide', 'A straightforward breakdown of pH-balanced face washes, barrier moisturizers, and zero-white-cast SPF 50 sunscreens for men.', 7, 'grooming', false, 'PUBLISHED', now()
  ) ON CONFLICT (slug) DO NOTHING;
INSERT INTO public.article_related_products (article_id, product_id, sort_order, editor_note)
VALUES (
    '71000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000001',
    1,
    'Core breathable cotton Oxford anchor piece.'
  ),
  (
    '71000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000002',
    2,
    'Clean stitched cupsole court sneaker pairing.'
  ) ON CONFLICT (article_id, product_id) DO NOTHING;
INSERT INTO public.editorial_collections (
    slug,
    eyebrow,
    title,
    description,
    cta_label,
    cta_href,
    cover_storage_bucket,
    cover_storage_path,
    publishing_status,
    sort_order
  )
VALUES (
    'atelier-shirting',
    'Editorial Lookbook 01',
    'Crisp Tailoring & Breathable Shirting',
    'North-light poplin, navy wool, and relaxed slate linen pairings.',
    'Explore Clothing',
    '/men/clothing/shirts',
    'editorial-media',
    'campaigns/menswear-campaign.jpg',
    'PUBLISHED',
    1
  ) ON CONFLICT (slug) DO NOTHING;