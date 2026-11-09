-- Run before ORM table creation, as migrations.RunSQL with reverse DROP TYPE.
-- Reuse the existing glucose.fields.PostgreSQLEnumField for closed entry domains.
-- Provider/dataset/data-type identifiers remain open text/seed rows.
CREATE TYPE meal_type AS ENUM ('breakfast','lunch','dinner','snack','other');
CREATE TYPE meal_cooking_method AS ENUM ('raw','boiled','steamed','fried','baked','grilled','other','unknown');
CREATE TYPE meal_ingredient_origin AS ENUM ('manual_search','barcode','llm_suggestion','custom');
