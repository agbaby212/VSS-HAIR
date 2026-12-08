CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE admins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  category text NOT NULL CHECK (category IN ('bundles', 'frontals_closures', 'wigs', 'extensions', 'hair_care')),
  texture text,
  description text,
  media jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(media) = 'array'),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sku text UNIQUE,
  length_in integer CHECK (length_in IS NULL OR length_in > 0),
  color text,
  density text,
  size text,
  price_kobo bigint NOT NULL CHECK (price_kobo >= 0),
  stock integer NOT NULL DEFAULT 0 CHECK (stock >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX product_variants_product_id_idx ON product_variants(product_id);

CREATE TABLE delivery_zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  state text NOT NULL UNIQUE,
  fee_kobo bigint NOT NULL CHECK (fee_kobo >= 0),
  eta_days_min integer NOT NULL CHECK (eta_days_min >= 0),
  eta_days_max integer NOT NULL CHECK (eta_days_max >= eta_days_min),
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text NOT NULL CHECK (category IN ('hair', 'bridal', 'makeup', 'nails_feet')),
  description text,
  duration_min integer NOT NULL CHECK (duration_min > 0),
  price_kobo bigint NOT NULL CHECK (price_kobo >= 0),
  home_eligible boolean NOT NULL DEFAULT false,
  is_bridal boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE service_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  includes jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(includes) = 'array'),
  duration_min integer NOT NULL CHECK (duration_min > 0),
  price_kobo bigint NOT NULL CHECK (price_kobo >= 0),
  home_eligible boolean NOT NULL DEFAULT false,
  is_bridal boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE travel_zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  areas jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(areas) = 'array'),
  fee_kobo bigint NOT NULL CHECK (fee_kobo >= 0),
  travel_buffer_min integer NOT NULL DEFAULT 0 CHECK (travel_buffer_min >= 0),
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author text NOT NULL,
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body text NOT NULL,
  avatar_url text,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  business_name text NOT NULL DEFAULT 'VSS Hair',
  business_city text NOT NULL DEFAULT 'Benin City',
  business_address text NOT NULL DEFAULT '',
  hours_text text NOT NULL DEFAULT '',
  away_mode boolean NOT NULL DEFAULT false,
  bridal_deposit_percent integer NOT NULL DEFAULT 50 CHECK (bridal_deposit_percent BETWEEN 0 AND 100),
  free_cancel_hours integer NOT NULL DEFAULT 48 CHECK (free_cancel_hours >= 0),
  cancellation_policy_text text NOT NULL DEFAULT '',
  slot_minutes integer NOT NULL DEFAULT 30 CHECK (slot_minutes > 0),
  min_notice_hours_home integer NOT NULL DEFAULT 24 CHECK (min_notice_hours_home >= 0),
  order_hold_hours integer NOT NULL DEFAULT 24 CHECK (order_hold_hours > 0),
  booking_hold_hours integer NOT NULL DEFAULT 24 CHECK (booking_hold_hours > 0),
  bridal_hold_hours integer NOT NULL DEFAULT 48 CHECK (bridal_hold_hours > 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE,
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  customer_email text,
  fulfilment text NOT NULL CHECK (fulfilment IN ('delivery', 'pickup')),
  state text,
  city text,
  address text,
  delivery_fee_kobo bigint NOT NULL DEFAULT 0 CHECK (delivery_fee_kobo >= 0),
  subtotal_kobo bigint NOT NULL CHECK (subtotal_kobo >= 0),
  total_kobo bigint NOT NULL CHECK (total_kobo >= 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled')),
  hold_expires_at timestamptz,
  paid_at timestamptz,
  paid_confirmed_by uuid REFERENCES admins(id) ON DELETE SET NULL,
  courier_tracking text,
  notes text,
  stock_released boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX orders_created_at_idx ON orders(created_at DESC);
CREATE INDEX orders_status_idx ON orders(status);
CREATE TABLE order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  variant_id uuid REFERENCES product_variants(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  variant_label text,
  unit_price_kobo bigint NOT NULL CHECK (unit_price_kobo >= 0),
  qty integer NOT NULL CHECK (qty > 0)
);

CREATE TABLE bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_ref text NOT NULL UNIQUE,
  manage_token text NOT NULL UNIQUE,
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  item_name text NOT NULL,
  service_id uuid REFERENCES services(id) ON DELETE SET NULL,
  package_id uuid REFERENCES service_packages(id) ON DELETE SET NULL,
  location_type text NOT NULL CHECK (location_type IN ('salon', 'home')),
  address text,
  state text,
  city text,
  landmark text,
  travel_zone_id uuid REFERENCES travel_zones(id) ON DELETE SET NULL,
  price_kobo bigint NOT NULL CHECK (price_kobo >= 0),
  travel_fee_kobo bigint NOT NULL DEFAULT 0 CHECK (travel_fee_kobo >= 0),
  start_at timestamptz NOT NULL,
  end_at timestamptz NOT NULL,
  block_start_at timestamptz NOT NULL,
  block_end_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'cancelled', 'completed', 'no_show')),
  hold_expires_at timestamptz,
  is_bridal boolean NOT NULL DEFAULT false,
  event_date date,
  venue text,
  call_time text,
  party_size integer CHECK (party_size IS NULL OR party_size > 0),
  trial_session boolean NOT NULL DEFAULT false,
  deposit_required_kobo bigint NOT NULL DEFAULT 0 CHECK (deposit_required_kobo >= 0),
  deposit_paid boolean NOT NULL DEFAULT false,
  deposit_confirmed_by uuid REFERENCES admins(id) ON DELETE SET NULL,
  notes text,
  inspiration_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((service_id IS NOT NULL) <> (package_id IS NOT NULL)),
  CHECK (end_at > start_at),
  CHECK (block_end_at > block_start_at)
);
CREATE INDEX bookings_start_at_idx ON bookings(start_at);
CREATE INDEX bookings_status_idx ON bookings(status);
CREATE INDEX bookings_manage_token_idx ON bookings(manage_token);

CREATE TABLE bridal_blocks (
  event_date date PRIMARY KEY,
  booking_id uuid NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE business_hours (
  weekday smallint PRIMARY KEY CHECK (weekday BETWEEN 0 AND 6),
  is_open boolean NOT NULL DEFAULT true,
  opens_at time,
  closes_at time,
  CHECK ((is_open AND opens_at IS NOT NULL AND closes_at IS NOT NULL AND closes_at > opens_at)
    OR (NOT is_open AND opens_at IS NULL AND closes_at IS NULL))
);

CREATE TABLE business_closures (
  closed_date date PRIMARY KEY,
  reason text
);
