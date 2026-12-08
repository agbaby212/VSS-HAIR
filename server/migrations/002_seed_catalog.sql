CREATE SEQUENCE IF NOT EXISTS order_number_seq START WITH 10482;
CREATE SEQUENCE IF NOT EXISTS booking_reference_seq START WITH 20931;

INSERT INTO products (id, slug, name, category, texture, description, media) VALUES
  ('00000001-0000-4000-8000-000000000001', 'body-wave-bundle', 'Body wave bundle', 'bundles', 'Body wave',
   'A soft, bouncy wave. Sold per bundle.', '[{"type":"image","url":"/images/body-wave-bundle.jpg"}]'),
  ('00000001-0000-4000-8000-000000000002', 'straight-bone-bundle', 'Straight bone bundle', 'bundles', 'Straight',
   'Smooth and flat, easy to colour and style. Sold per bundle.', '[{"type":"image","url":"/images/cat-bundles.jpg"}]'),
  ('00000001-0000-4000-8000-000000000003', 'kinky-curly-bundle', 'Kinky curly bundle', 'bundles', 'Kinky curly',
   'Tight curls that blend with natural hair. Sold per bundle.', '[{"type":"image","url":"/images/cat-bundles.jpg"}]'),
  ('00000001-0000-4000-8000-000000000004', 'hd-lace-frontal-13x4', 'HD lace frontal 13x4', 'frontals_closures', 'Straight',
   'Thin, melt-into-skin lace with a wide ear-to-ear parting space.', '[{"type":"image","url":"/images/cat-frontals-closures.jpg"}]'),
  ('00000001-0000-4000-8000-000000000005', 'hd-lace-closure-5x5', 'HD lace closure 5x5', 'frontals_closures', 'Body wave',
   'A square closure for a neat middle or side parting.', '[{"type":"image","url":"/images/cat-frontals-closures.jpg"}]'),
  ('00000001-0000-4000-8000-000000000006', 'transparent-lace-frontal-13x6', 'Transparent lace frontal 13x6 with a deep wave pattern', 'frontals_closures', 'Deep wave',
   'Extra-deep lace for a natural hairline.', '[{"type":"image","url":"/images/cat-frontals-closures.jpg"}]'),
  ('00000001-0000-4000-8000-000000000007', 'glueless-bob-wig', 'Glueless bob wig', 'wigs', 'Straight',
   'Put it on and go. Adjustable cap, no glue needed.', '[{"type":"image","url":"/images/cat-wigs.jpg"}]'),
  ('00000001-0000-4000-8000-000000000008', 'body-wave-lace-wig', 'Body wave lace wig', 'wigs', 'Body wave',
   'Full, long waves on a pre-plucked lace cap.', '[{"type":"image","url":"/images/cat-wigs.jpg"}]'),
  ('00000001-0000-4000-8000-000000000009', 'burgundy-straight-wig', 'Burgundy straight wig', 'wigs', 'Straight',
   'A deep wine colour, already dyed.', '[{"type":"image","url":"/images/cat-wigs.jpg"}]'),
  ('00000001-0000-4000-8000-000000000010', 'tape-in-extensions', 'Tape-in extensions', 'extensions', 'Straight',
   'Flat tape wefts that lie close to the scalp. Pack of 20 pieces.', '[{"type":"image","url":"/images/cat-extensions.jpg"}]'),
  ('00000001-0000-4000-8000-000000000011', 'clip-in-extensions', 'Clip-in extensions', 'extensions', 'Straight',
   'Add length and fullness in minutes, then take them out at night.', '[{"type":"image","url":"/images/cat-extensions.jpg"}]'),
  ('00000001-0000-4000-8000-000000000012', 'silk-shine-hair-oil', 'Silk shine hair oil', 'hair_care', NULL,
   'A light oil for shine and for sealing in moisture.', '[{"type":"image","url":"/images/cat-hair-care.jpg"}]')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO product_variants (product_id, sku, length_in, color, density, size, price_kobo, stock) VALUES
  ((SELECT id FROM products WHERE slug = 'body-wave-bundle'), 'VSS-1-1', 12, 'Natural black', NULL, NULL, 3800000, 8),
  ((SELECT id FROM products WHERE slug = 'body-wave-bundle'), 'VSS-1-2', 16, 'Natural black', NULL, NULL, 4500000, 6),
  ((SELECT id FROM products WHERE slug = 'body-wave-bundle'), 'VSS-1-3', 20, 'Natural black', NULL, NULL, 5500000, 3),
  ((SELECT id FROM products WHERE slug = 'body-wave-bundle'), 'VSS-1-4', 24, 'Natural black', NULL, NULL, 6800000, 0),
  ((SELECT id FROM products WHERE slug = 'straight-bone-bundle'), 'VSS-2-1', 14, 'Natural black', NULL, NULL, 4000000, 10),
  ((SELECT id FROM products WHERE slug = 'straight-bone-bundle'), 'VSS-2-2', 18, 'Natural black', NULL, NULL, 4800000, 5),
  ((SELECT id FROM products WHERE slug = 'straight-bone-bundle'), 'VSS-2-3', 22, 'Natural black', NULL, NULL, 6000000, 2),
  ((SELECT id FROM products WHERE slug = 'kinky-curly-bundle'), 'VSS-3-1', 12, 'Natural black', NULL, NULL, 3600000, 4),
  ((SELECT id FROM products WHERE slug = 'kinky-curly-bundle'), 'VSS-3-2', 16, 'Natural black', NULL, NULL, 4400000, 4),
  ((SELECT id FROM products WHERE slug = 'kinky-curly-bundle'), 'VSS-3-3', 20, 'Natural black', NULL, NULL, 5200000, 4),
  ((SELECT id FROM products WHERE slug = 'hd-lace-frontal-13x4'), 'VSS-4-1', 14, NULL, NULL, '13x4', 5500000, 5),
  ((SELECT id FROM products WHERE slug = 'hd-lace-frontal-13x4'), 'VSS-4-2', 16, NULL, NULL, '13x4', 6200000, 5),
  ((SELECT id FROM products WHERE slug = 'hd-lace-frontal-13x4'), 'VSS-4-3', 18, NULL, NULL, '13x4', 7000000, 5),
  ((SELECT id FROM products WHERE slug = 'hd-lace-closure-5x5'), 'VSS-5-1', 12, NULL, NULL, '5x5', 3500000, 6),
  ((SELECT id FROM products WHERE slug = 'hd-lace-closure-5x5'), 'VSS-5-2', 14, NULL, NULL, '5x5', 4000000, 6),
  ((SELECT id FROM products WHERE slug = 'hd-lace-closure-5x5'), 'VSS-5-3', 16, NULL, NULL, '5x5', 4600000, 0),
  ((SELECT id FROM products WHERE slug = 'transparent-lace-frontal-13x6'), 'VSS-6-1', 16, NULL, NULL, '13x6', 7200000, 3),
  ((SELECT id FROM products WHERE slug = 'transparent-lace-frontal-13x6'), 'VSS-6-2', 18, NULL, NULL, '13x6', 8000000, 2),
  ((SELECT id FROM products WHERE slug = 'glueless-bob-wig'), 'VSS-7-1', 10, 'Natural black', '180%', NULL, 9500000, 3),
  ((SELECT id FROM products WHERE slug = 'glueless-bob-wig'), 'VSS-7-2', 12, 'Natural black', '180%', NULL, 10500000, 2),
  ((SELECT id FROM products WHERE slug = 'glueless-bob-wig'), 'VSS-7-3', 14, 'Natural black', '180%', NULL, 11800000, 2),
  ((SELECT id FROM products WHERE slug = 'body-wave-lace-wig'), 'VSS-8-1', 22, 'Natural black', '200%', NULL, 21000000, 2),
  ((SELECT id FROM products WHERE slug = 'body-wave-lace-wig'), 'VSS-8-2', 26, 'Natural black', '200%', NULL, 26000000, 1),
  ((SELECT id FROM products WHERE slug = 'body-wave-lace-wig'), 'VSS-8-3', 26, 'Honey blonde', '200%', NULL, 28000000, 1),
  ((SELECT id FROM products WHERE slug = 'burgundy-straight-wig'), 'VSS-9-1', 24, 'Burgundy', '180%', NULL, 18500000, 0),
  ((SELECT id FROM products WHERE slug = 'tape-in-extensions'), 'VSS-10-1', 18, 'Natural black', NULL, NULL, 6000000, 6),
  ((SELECT id FROM products WHERE slug = 'tape-in-extensions'), 'VSS-10-2', 22, 'Natural black', NULL, NULL, 7200000, 4),
  ((SELECT id FROM products WHERE slug = 'tape-in-extensions'), 'VSS-10-3', 18, 'Dark brown', NULL, NULL, 6000000, 3),
  ((SELECT id FROM products WHERE slug = 'clip-in-extensions'), 'VSS-11-1', 16, 'Dark brown', NULL, NULL, 4800000, 7),
  ((SELECT id FROM products WHERE slug = 'clip-in-extensions'), 'VSS-11-2', 20, 'Dark brown', NULL, NULL, 5800000, 4),
  ((SELECT id FROM products WHERE slug = 'silk-shine-hair-oil'), 'VSS-12-1', NULL, NULL, NULL, '100ml', 850000, 25),
  ((SELECT id FROM products WHERE slug = 'silk-shine-hair-oil'), 'VSS-12-2', NULL, NULL, NULL, '250ml', 1750000, 12)
ON CONFLICT (sku) DO NOTHING;

INSERT INTO delivery_zones (state, fee_kobo, eta_days_min, eta_days_max) VALUES
  ('Abia',600000,3,6),('Adamawa',600000,3,6),('Akwa Ibom',600000,3,6),('Anambra',600000,3,6),
  ('Bauchi',600000,3,6),('Bayelsa',600000,3,6),('Benue',600000,3,6),('Borno',600000,3,6),
  ('Cross River',600000,3,6),('Delta',600000,3,6),('Ebonyi',600000,3,6),('Edo',600000,3,6),
  ('Ekiti',400000,2,3),('Enugu',600000,3,6),('FCT',600000,3,6),('Gombe',600000,3,6),
  ('Imo',600000,3,6),('Jigawa',600000,3,6),('Kaduna',600000,3,6),('Kano',600000,3,6),
  ('Katsina',600000,3,6),('Kebbi',600000,3,6),('Kogi',600000,3,6),('Kwara',600000,3,6),
  ('Lagos',250000,1,2),('Nasarawa',600000,3,6),('Niger',600000,3,6),('Ogun',400000,2,3),
  ('Ondo',400000,2,3),('Osun',400000,2,3),('Oyo',400000,2,3),('Plateau',600000,3,6),
  ('Rivers',600000,3,6),('Sokoto',600000,3,6),('Taraba',600000,3,6),('Yobe',600000,3,6),
  ('Zamfara',600000,3,6)
ON CONFLICT (state) DO NOTHING;

INSERT INTO services (id, name, category, description, duration_min, price_kobo, home_eligible, is_bridal) VALUES
  ('00000004-0000-4000-8000-000000000001','Silk press','hair','Wash, blow-dry and press for smooth, bouncy hair.',90,2500000,false,false),
  ('00000004-0000-4000-8000-000000000002','Knotless braids','hair','Neat, light braids that do not pull at the roots.',240,4500000,true,false),
  ('00000004-0000-4000-8000-000000000003','Wig install and styling','hair','We fit, cut and style your wig.',60,1500000,true,false),
  ('00000004-0000-4000-8000-000000000004','Wig revamp','hair','Wash, restore and restyle a wig you already own.',120,2000000,false,false),
  ('00000004-0000-4000-8000-000000000005','Bridal makeup','bridal','Makeup for the bride on the day, with touch-up time.',120,8000000,true,true),
  ('00000004-0000-4000-8000-000000000006','Bridal hair styling','bridal','Your wedding-day style, planned with you.',90,6000000,true,true),
  ('00000004-0000-4000-8000-000000000007','Soft glam makeup','makeup','A polished, natural look for events and photos.',75,3000000,true,false),
  ('00000004-0000-4000-8000-000000000008','Manicure and pedicure','nails_feet','Shaping, care and polish for hands and feet.',90,1800000,false,false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO service_packages (id, name, description, includes, duration_min, price_kobo, home_eligible, is_bridal) VALUES
  ('00000005-0000-4000-8000-000000000001','Bridal glam package','Everything for the bride on the day.','["Bridal makeup","Bridal hair styling","Touch-up kit"]',240,18000000,true,true),
  ('00000005-0000-4000-8000-000000000002','Bridesmaid package','Makeup and styling for up to four bridesmaids.','["Soft glam makeup","Hair styling"]',180,12000000,true,true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO travel_zones (id, name, areas, fee_kobo, travel_buffer_min) VALUES
  ('00000006-0000-4000-8000-000000000001','Lagos Island','["Victoria Island","Ikoyi","Lagos Island"]',800000,60),
  ('00000006-0000-4000-8000-000000000002','Lekki and Ajah','["Lekki Phase 1","Chevron","Ajah","Sangotedo"]',1000000,90),
  ('00000006-0000-4000-8000-000000000003','Mainland','["Ikeja","Yaba","Surulere","Maryland"]',700000,60)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public_settings (
  id, business_name, business_city, business_address, hours_text,
  bridal_deposit_percent, free_cancel_hours, cancellation_policy_text,
  slot_minutes, min_notice_hours_home, order_hold_hours, booking_hold_hours, bridal_hold_hours
) VALUES (
  true, 'VSS Hair', 'Benin City', 'Ekae Junction Off Sapele Road Benin City',
  'Monday to Saturday, 8:00 to 18:00', 50, 48,
  'You can cancel or reschedule free of charge up to 48 hours before your appointment. Later changes may result in loss of deposit.',
  30, 24, 24, 24, 48
) ON CONFLICT (id) DO NOTHING;

INSERT INTO business_hours (weekday, is_open, opens_at, closes_at) VALUES
  (0,false,NULL,NULL),(1,false,NULL,NULL),(2,true,'09:00','18:00'),
  (3,true,'09:00','18:00'),(4,true,'09:00','18:00'),(5,true,'09:00','18:00'),(6,true,'09:00','18:00')
ON CONFLICT (weekday) DO NOTHING;
