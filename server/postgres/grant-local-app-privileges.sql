REVOKE ALL PRIVILEGES ON TABLE
    auth_user,
    accounts_accountprofile,
    django_session,
    django_admin_log,
    django_content_type,
    token_blacklist_blacklistedtoken,
    token_blacklist_outstandingtoken,
    glucose_entries,
    tags,
    glucose_entry_tags
FROM veriwell_app;

GRANT SELECT, INSERT, UPDATE ON TABLE auth_user TO veriwell_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE accounts_accountprofile TO veriwell_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE django_session TO veriwell_app;
GRANT SELECT, INSERT ON TABLE django_admin_log TO veriwell_app;
GRANT SELECT ON TABLE django_content_type TO veriwell_app;
GRANT SELECT, INSERT ON TABLE token_blacklist_blacklistedtoken TO veriwell_app;
GRANT SELECT, INSERT ON TABLE token_blacklist_outstandingtoken TO veriwell_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE glucose_entries TO veriwell_app;
GRANT SELECT, INSERT, UPDATE ON TABLE tags TO veriwell_app;
GRANT SELECT, INSERT, DELETE ON TABLE glucose_entry_tags TO veriwell_app;

REVOKE ALL PRIVILEGES ON SEQUENCE
    auth_user_id_seq,
    accounts_accountprofile_id_seq,
    token_blacklist_blacklistedtoken_id_seq,
    token_blacklist_outstandingtoken_id_seq,
    glucose_entry_tags_id_seq
FROM veriwell_app;

GRANT USAGE ON SEQUENCE
    auth_user_id_seq,
    accounts_accountprofile_id_seq,
    token_blacklist_blacklistedtoken_id_seq,
    token_blacklist_outstandingtoken_id_seq,
    glucose_entry_tags_id_seq
TO veriwell_app;

-- Translation release metadata is public app content, isolated from health data.
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
    i18n_keys, i18n_releases, i18n_release_keys
TO veriwell_app;
GRANT USAGE ON SEQUENCE i18n_release_keys_id_seq TO veriwell_app;

-- Deterministic meal logging. Existing environments can apply identity/glucose
-- grants before the additive meal migrations have been installed.
DO $$
BEGIN
  IF to_regclass('meals') IS NOT NULL THEN
    GRANT SELECT ON TABLE food_providers, nutrient_components, symptoms TO veriwell_app;
    GRANT SELECT, INSERT, UPDATE ON TABLE foods, custom_foods, meals TO veriwell_app;
    GRANT SELECT, INSERT ON TABLE food_datasets, food_source_records, food_nutrients,
      portion_definitions, food_barcodes, meal_revisions, meal_ingredients,
      ingredient_nutrient_snapshots, meal_nutrient_snapshots, meal_derivations,
      meal_symptoms, meal_audit_events TO veriwell_app;
    GRANT UPDATE(sealed_at) ON TABLE food_source_records, meal_revisions TO veriwell_app;
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE nutrition_display_preferences,
      nutrition_display_components, meal_idempotency_keys, food_search_sessions TO veriwell_app;
  END IF;
END $$;

-- Image storage keys/metadata and the durable analysis queue (no results yet).
DO $$
BEGIN
  IF to_regclass('images') IS NOT NULL THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE images, image_analysis_jobs TO veriwell_app;
    IF to_regclass('image_deletion_jobs') IS NOT NULL THEN
      GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE image_deletion_jobs TO veriwell_app;
    END IF;
    IF to_regclass('image_analysis_results') IS NOT NULL THEN
      GRANT SELECT, INSERT ON TABLE image_analysis_results TO veriwell_app;
      GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE image_copy_reservations TO veriwell_app;
    END IF;
  END IF;
END $$;
