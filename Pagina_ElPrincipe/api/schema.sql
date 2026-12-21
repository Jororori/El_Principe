CREATE TABLE IF NOT EXISTS branches (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  sku TEXT,
  unit TEXT NOT NULL DEFAULT 'NIU',
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  brand TEXT NOT NULL,
  category TEXT NOT NULL,
  cost NUMERIC(10, 2) CHECK (cost IS NULL OR cost >= 0),
  price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  tag TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '#048bc6',
  image_url TEXT,
  active BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE products ADD COLUMN IF NOT EXISTS sku TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS unit TEXT NOT NULL DEFAULT 'NIU';
ALTER TABLE products ADD COLUMN IF NOT EXISTS cost NUMERIC(10, 2) CHECK (cost IS NULL OR cost >= 0);
ALTER TABLE products ADD COLUMN IF NOT EXISTS image_url TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS branch_id TEXT REFERENCES branches(id);
ALTER TABLE products ALTER COLUMN active SET DEFAULT FALSE;
UPDATE products SET sku = 'WEB-' || id WHERE sku IS NULL OR sku = '';
DROP INDEX IF EXISTS products_sku_unique_idx;
CREATE UNIQUE INDEX IF NOT EXISTS products_legacy_sku_unique_idx
  ON products (sku) WHERE branch_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS products_branch_sku_unique_idx
  ON products (branch_id, sku) WHERE branch_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  google_sub TEXT,
  role TEXT NOT NULL CHECK (role IN ('customer', 'employee')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE accounts ADD COLUMN IF NOT EXISTS google_sub TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS accounts_google_sub_unique_idx
  ON accounts (google_sub) WHERE google_sub IS NOT NULL;

CREATE TABLE IF NOT EXISTS inventory (
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (product_id, branch_id)
);

CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID REFERENCES accounts(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  fulfillment TEXT NOT NULL CHECK (fulfillment IN ('pickup', 'delivery')),
  pickup_branch_id TEXT REFERENCES branches(id),
  delivery_address TEXT,
  delivery_district TEXT,
  delivery_reference TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  total NUMERIC(10, 2) NOT NULL CHECK (total >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (
    (fulfillment = 'pickup' AND pickup_branch_id IS NOT NULL)
    OR (fulfillment = 'delivery' AND delivery_address IS NOT NULL AND delivery_district IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS orders_created_at_idx ON orders (created_at DESC);

CREATE TABLE IF NOT EXISTS order_items (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id),
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price >= 0)
);

ALTER TABLE order_items ADD COLUMN IF NOT EXISTS product_name TEXT;
UPDATE order_items oi
SET product_name = p.name
FROM products p
WHERE p.id = oi.product_id AND (oi.product_name IS NULL OR oi.product_name = '');
ALTER TABLE order_items ALTER COLUMN product_name SET NOT NULL;

CREATE TABLE IF NOT EXISTS order_allocations (
  order_item_id BIGINT NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
  branch_id TEXT NOT NULL REFERENCES branches(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (order_item_id, branch_id)
);

DROP TABLE IF EXISTS whatsapp_order_notifications;
DROP TABLE IF EXISTS whatsapp_inbound_messages;
DROP TABLE IF EXISTS whatsapp_conversations;

CREATE TABLE IF NOT EXISTS chat_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visitor_key UUID NOT NULL UNIQUE,
  account_id UUID REFERENCES accounts(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'needs_staff', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS chat_conversations_updated_at_idx
  ON chat_conversations (updated_at DESC);

CREATE TABLE IF NOT EXISTS chat_messages (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  conversation_id UUID NOT NULL REFERENCES chat_conversations(id) ON DELETE CASCADE,
  sender TEXT NOT NULL CHECK (sender IN ('customer', 'bot', 'staff')),
  body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS chat_messages_conversation_idx
  ON chat_messages (conversation_id, id);
