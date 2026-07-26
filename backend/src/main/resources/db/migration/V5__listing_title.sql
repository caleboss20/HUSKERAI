-- Listings need a free-text headline (the mobile app's CreateListingScreen "Title" field),
-- separate from the structured grade/productType fields.
ALTER TABLE listings ADD COLUMN title VARCHAR(150);
