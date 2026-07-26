CREATE TABLE scans (
    id                        UUID PRIMARY KEY,
    user_id                   UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    image_key                 VARCHAR(500) NOT NULL,
    grade                     VARCHAR(5) NOT NULL,
    confidence                DOUBLE PRECISION NOT NULL,
    husk_count                INT NOT NULL,
    moisture_estimate_percent DOUBLE PRECISION NOT NULL,
    model_version             VARCHAR(50) NOT NULL,
    fresh_weight_kg           NUMERIC(10, 2),
    created_at                TIMESTAMPTZ NOT NULL,
    updated_at                TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_scans_user_created ON scans (user_id, created_at DESC);

CREATE TABLE feed_inclusion_rules (
    id                        UUID PRIMARY KEY,
    animal_type               VARCHAR(20) NOT NULL,
    grade                     VARCHAR(5) NOT NULL,
    max_inclusion_rate_percent NUMERIC(5, 2) NOT NULL,
    processing_method         VARCHAR(30) NOT NULL,
    notes                     TEXT,
    source_citation           VARCHAR(255),
    created_at                TIMESTAMPTZ NOT NULL,
    updated_at                TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_feed_inclusion_rules_animal_grade UNIQUE (animal_type, grade)
);

CREATE TABLE market_prices (
    id             UUID PRIMARY KEY,
    ingredient     VARCHAR(30) NOT NULL,
    price_per_kg   NUMERIC(10, 2) NOT NULL,
    effective_date DATE NOT NULL,
    source         VARCHAR(255),
    created_at     TIMESTAMPTZ NOT NULL,
    updated_at     TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_market_prices_ingredient UNIQUE (ingredient)
);

-- Seed data below reflects the proposal's own cited figures (CRIG max inclusion rates; theobromine
-- reduction via 14-day fermentation, Oduro-Mensah et al. 2018). Grade C has no feed rows at all -
-- per the proposal, degraded husks are compost-only, not a feed input.
INSERT INTO feed_inclusion_rules
    (id, animal_type, grade, max_inclusion_rate_percent, processing_method, notes, source_citation, created_at, updated_at)
VALUES
    (gen_random_uuid(), 'POULTRY', 'A', 10.00, 'FERMENTATION',
     'Poultry are the most theobromine-sensitive livestock CRIG has validated CPH for. Ferment fresh husks ~14 days before inclusion.',
     'CRIG; Oduro-Mensah et al. 2018', now(), now()),
    (gen_random_uuid(), 'PIGS', 'A', 20.00, 'FERMENTATION',
     'Ferment fresh husks before inclusion to reduce theobromine content.',
     'CRIG; Oduro-Mensah et al. 2018', now(), now()),
    (gen_random_uuid(), 'SHEEP', 'A', 60.00, 'NONE',
     'Ruminants tolerate theobromine well via rumen microbial degradation - minimal processing required.',
     'CRIG', now(), now()),
    (gen_random_uuid(), 'POULTRY', 'B', 10.00, 'FERMENTATION',
     'Moderately dried husks still benefit from fermentation before feeding to poultry.',
     'CRIG; Oduro-Mensah et al. 2018', now(), now()),
    (gen_random_uuid(), 'PIGS', 'B', 20.00, 'FERMENTATION',
     'Moderately dried husks still benefit from fermentation before feeding to pigs.',
     'CRIG; Oduro-Mensah et al. 2018', now(), now()),
    (gen_random_uuid(), 'SHEEP', 'B', 60.00, 'NONE',
     'Ruminants tolerate theobromine well via rumen microbial degradation - minimal processing required.',
     'CRIG', now(), now());

-- Placeholder illustrative prices (GHS/kg) pending a verified current Ministry of Food and
-- Agriculture figure - update via the admin market-prices endpoint once real data is available.
INSERT INTO market_prices (id, ingredient, price_per_kg, effective_date, source, created_at, updated_at)
VALUES
    (gen_random_uuid(), 'MAIZE', 4.50, CURRENT_DATE, 'Placeholder - pending verified MoFA figure', now(), now()),
    (gen_random_uuid(), 'SOYA_BEAN_MEAL', 9.50, CURRENT_DATE, 'Placeholder - pending verified MoFA figure', now(), now());
