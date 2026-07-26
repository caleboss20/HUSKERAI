-- Frontend/backend integration pass: role/profile collection moves post-verification, and the
-- marketplace unifies around a direction (SELLING/BUYING) x kind (RAW_HUSK/PROCESSED) Listing.

ALTER TABLE users
    ALTER COLUMN role DROP NOT NULL,
    DROP COLUMN region;

CREATE TABLE user_profiles (
    id                      UUID PRIMARY KEY,
    user_id                 UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    phone                   VARCHAR(30),
    whatsapp                VARCHAR(30),
    region                  VARCHAR(100),
    town                    VARCHAR(100),
    address                 VARCHAR(255),
    business_name           VARCHAR(150),
    ghana_card_number       VARCHAR(50),
    ghana_card_image_key    VARCHAR(500),
    product_focus           VARCHAR(20),
    weekly_volume_bags      INT,
    monthly_demand_bags     INT,
    show_contact_on_market  BOOLEAN NOT NULL DEFAULT TRUE,
    end_buyer_category      VARCHAR(30),
    completed               BOOLEAN NOT NULL DEFAULT FALSE,
    created_at              TIMESTAMPTZ NOT NULL,
    updated_at              TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_user_profiles_user_id UNIQUE (user_id)
);

ALTER TABLE listings RENAME COLUMN farmer_id TO owner_id;

ALTER TABLE listings
    ALTER COLUMN scan_id DROP NOT NULL,
    ALTER COLUMN grade DROP NOT NULL,
    ALTER COLUMN quantity_kg DROP NOT NULL,
    ALTER COLUMN estimated_value DROP NOT NULL,
    ALTER COLUMN price_per_kg TYPE NUMERIC(12, 4),
    ADD COLUMN direction VARCHAR(10) NOT NULL DEFAULT 'SELLING',
    ADD COLUMN kind VARCHAR(10) NOT NULL DEFAULT 'RAW_HUSK',
    ADD COLUMN product_type VARCHAR(100);

ALTER TABLE listings ALTER COLUMN direction DROP DEFAULT;
ALTER TABLE listings ALTER COLUMN kind DROP DEFAULT;

CREATE INDEX idx_listings_direction_kind ON listings (direction, kind, status, region);

ALTER TABLE orders
    ALTER COLUMN agreed_price_per_kg TYPE NUMERIC(12, 4);
