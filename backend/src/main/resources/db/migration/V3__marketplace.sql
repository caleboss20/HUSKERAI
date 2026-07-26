CREATE TABLE listings (
    id              UUID PRIMARY KEY,
    farmer_id       UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    scan_id         UUID NOT NULL REFERENCES scans (id) ON DELETE RESTRICT,
    grade           VARCHAR(5) NOT NULL,
    quantity_kg     NUMERIC(10, 2) NOT NULL,
    price_per_kg    NUMERIC(10, 2) NOT NULL,
    estimated_value NUMERIC(10, 2) NOT NULL,
    region          VARCHAR(100),
    status          VARCHAR(20) NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL,
    updated_at      TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_listings_search ON listings (status, grade, region);
CREATE INDEX idx_listings_farmer ON listings (farmer_id, created_at DESC);

CREATE TABLE orders (
    id                   UUID PRIMARY KEY,
    listing_id           UUID NOT NULL REFERENCES listings (id) ON DELETE RESTRICT,
    buyer_id             UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    seller_id            UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    quantity_kg          NUMERIC(10, 2) NOT NULL,
    agreed_price_per_kg  NUMERIC(10, 2) NOT NULL,
    status               VARCHAR(20) NOT NULL,
    message              TEXT,
    created_at           TIMESTAMPTZ NOT NULL,
    updated_at           TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_orders_buyer ON orders (buyer_id, created_at DESC);
CREATE INDEX idx_orders_seller ON orders (seller_id, created_at DESC);
