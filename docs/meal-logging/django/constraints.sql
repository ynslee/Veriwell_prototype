-- Mandatory PostgreSQL overlay AFTER proposed Django tables exist.
-- CREATE EXTENSION must precede creation of the ORM food_name_trgm_idx.
-- Wrap in migrations.RunSQL with explicit reverse DDL during implementation.
-- Use migration administrator; no blanket runtime grants are included here.

-- Closed domain CHECKs mirror Django choices (choices alone are not DB checks).
ALTER TABLE meal_revisions ADD CONSTRAINT meal_type_valid
  CHECK (meal_type IN ('breakfast','lunch','dinner','snack','other'));
ALTER TABLE meal_revisions ADD CONSTRAINT meal_action_valid
  CHECK (action IN ('created','edited','deleted'));
ALTER TABLE meal_revisions ADD CONSTRAINT symptom_answer_valid
  CHECK (symptoms_answer IN ('unanswered','none','reported'));
ALTER TABLE meals ADD CONSTRAINT meal_head_positive CHECK (current_revision >= 1);
ALTER TABLE meal_ingredients ADD CONSTRAINT meal_origin_valid
  CHECK (origin IN ('manual_search','barcode','llm_suggestion','custom'));
ALTER TABLE meal_ingredients ADD CONSTRAINT meal_cooking_valid
  CHECK (cooking_method IN ('raw','boiled','steamed','fried','baked','grilled','other','unknown'));
ALTER TABLE meal_ingredients ADD CONSTRAINT meal_origin_metadata
  CHECK ((origin = 'barcode') = (scanned_gtin IS NOT NULL)
     AND (origin = 'llm_suggestion') = (suggestion_id IS NOT NULL));
ALTER TABLE meal_images ADD CONSTRAINT image_status_valid
  CHECK (status IN ('pending','validating','ready','rejected','expired','deleted','purged'));
ALTER TABLE meal_images ADD CONSTRAINT image_type_valid
  CHECK (content_type IN ('image/jpeg','image/png'));
ALTER TABLE meal_images ADD CONSTRAINT image_ready_metadata
  CHECK (status <> 'ready' OR (ready_key IS NOT NULL AND ready_sha256 IS NOT NULL
    AND ready_version_id IS NOT NULL AND ready_content_type IS NOT NULL AND ready_content_type = 'image/jpeg' AND width IS NOT NULL AND height IS NOT NULL
    AND width BETWEEN 1 AND 12000 AND height BETWEEN 1 AND 12000
    AND width::bigint * height::bigint <= 40000000 AND actual_bytes IS NOT NULL));
ALTER TABLE meal_analyses ADD CONSTRAINT analysis_status_valid
  CHECK (status IN ('queued','running','succeeded','failed','cancelled'));
ALTER TABLE meal_analyses ADD CONSTRAINT analysis_confidence_valid
  CHECK (name_confidence IS NULL OR name_confidence BETWEEN 0 AND 1);
ALTER TABLE analysis_suggestions ADD CONSTRAINT suggestion_confidence_valid
  CHECK (confidence IS NULL OR confidence BETWEEN 0 AND 1);
ALTER TABLE nutrition_display_preferences ADD CONSTRAINT display_energy_unit_valid
  CHECK (energy_unit IN ('kJ','kcal'));
ALTER TABLE portion_definitions ADD CONSTRAINT portion_kind_valid
  CHECK (kind IN ('household','size','package','serving'));
ALTER TABLE portion_definitions ADD CONSTRAINT portion_gram_positive
  CHECK (grams IS NULL OR grams > 0);
ALTER TABLE portion_definitions ADD CONSTRAINT portion_ml_positive
  CHECK (millilitres IS NULL OR millilitres > 0);
ALTER TABLE portion_definitions ADD CONSTRAINT portion_equivalence_required
  CHECK (grams IS NOT NULL OR millilitres IS NOT NULL);
ALTER TABLE food_nutrients ADD CONSTRAINT food_nutrient_known_value_required
  CHECK ((status IN ('known','estimated')) = (value IS NOT NULL));
ALTER TABLE ingredient_nutrient_snapshots ADD CONSTRAINT snapshot_nutrient_state
  CHECK ((status IN ('known','estimated') AND value IS NOT NULL AND value >= 0
          AND per_100_value IS NOT NULL AND per_100_value >= 0)
      OR (status IN ('missing','not_applicable','below_quantification')
          AND value IS NULL AND per_100_value IS NULL));
ALTER TABLE meal_nutrient_snapshots ADD CONSTRAINT meal_total_state
  CHECK (total_entries >= 1 AND known_subtotal >= 0 AND known_entries <= total_entries
    AND ((completeness = 'complete' AND known_entries = total_entries
          AND value IS NOT NULL AND value = known_subtotal)
      OR (completeness = 'partial' AND known_entries > 0 AND known_entries < total_entries
          AND value IS NULL)
      OR (completeness = 'unavailable' AND known_entries = 0 AND value IS NULL)));
ALTER TABLE meal_ingredients ADD CONSTRAINT entry_snapshot_objects
  CHECK (jsonb_typeof(source_snapshot) = 'object' AND jsonb_typeof(portion_snapshot) = 'object'
     AND jsonb_typeof(gi_snapshot) = 'object');

-- Tenant-qualified relationships: RLS alone cannot prevent cross-tenant foreign keys.
ALTER TABLE meal_revisions ADD CONSTRAINT revision_tenant_meal_fk
  FOREIGN KEY (user_id, meal_id) REFERENCES meals(user_id, id) ON DELETE CASCADE;
ALTER TABLE meals ADD CONSTRAINT meal_head_revision_fk
  FOREIGN KEY (user_id, id, current_revision)
  REFERENCES meal_revisions(user_id, meal_id, number) DEFERRABLE INITIALLY DEFERRED;
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['meal_ingredients','meal_nutrient_snapshots','meal_derivations',
      'meal_revision_images','suggestion_reviews','meal_symptoms'] LOOP
    EXECUTE format('ALTER TABLE %I ADD CONSTRAINT %I FOREIGN KEY (user_id, revision_id)
      REFERENCES meal_revisions(user_id,id) ON DELETE CASCADE', t, t || '_tenant_revision_fk');
  END LOOP;
END $$;
ALTER TABLE ingredient_nutrient_snapshots ADD CONSTRAINT snapshot_tenant_entry_fk
  FOREIGN KEY (user_id,ingredient_id) REFERENCES meal_ingredients(user_id,id) ON DELETE CASCADE;
ALTER TABLE meal_revision_images ADD CONSTRAINT link_tenant_image_fk
  FOREIGN KEY (user_id,image_id) REFERENCES meal_images(user_id,id) ON DELETE CASCADE;
ALTER TABLE meal_analyses ADD CONSTRAINT analysis_tenant_image_fk
  FOREIGN KEY (user_id,image_id) REFERENCES meal_images(user_id,id) ON DELETE CASCADE;
ALTER TABLE analysis_suggestions ADD CONSTRAINT suggestion_tenant_analysis_fk
  FOREIGN KEY (user_id,analysis_id) REFERENCES meal_analyses(user_id,id) ON DELETE CASCADE;
ALTER TABLE suggestion_reviews ADD CONSTRAINT review_tenant_suggestion_fk
  FOREIGN KEY (user_id,suggestion_id) REFERENCES analysis_suggestions(user_id,id) ON DELETE CASCADE;
ALTER TABLE suggestion_reviews ADD CONSTRAINT review_same_revision_entry_fk
  FOREIGN KEY (user_id,revision_id,ingredient_id)
  REFERENCES meal_ingredients(user_id,revision_id,id) ON DELETE CASCADE;
ALTER TABLE meal_ingredients ADD CONSTRAINT entry_tenant_suggestion_fk
  FOREIGN KEY (user_id,suggestion_id) REFERENCES analysis_suggestions(user_id,id);
ALTER TABLE nutrition_display_components ADD CONSTRAINT display_tenant_pref_fk
  FOREIGN KEY (user_id,preference_id) REFERENCES nutrition_display_preferences(user_id,id) ON DELETE CASCADE;
ALTER TABLE meal_audit_events ADD CONSTRAINT audit_tenant_meal_fk
  FOREIGN KEY (user_id,meal_id) REFERENCES meals(user_id,id) ON DELETE CASCADE;
ALTER TABLE meal_idempotency_keys ADD CONSTRAINT key_tenant_meal_fk
  FOREIGN KEY (user_id,meal_id) REFERENCES meals(user_id,id) ON DELETE CASCADE;

-- Check digit: weight 3/1 from rightmost body digit, then mod-10.
CREATE FUNCTION meal_gtin_valid(code text) RETURNS boolean LANGUAGE sql IMMUTABLE STRICT AS $$
  SELECT code ~ '^[0-9]{14}$' AND
    (SELECT (10 - sum(substring(code,i,1)::integer * CASE WHEN i % 2 = 1 THEN 3 ELSE 1 END) % 10) % 10
       FROM generate_series(1,13) i) = substring(code,14,1)::integer
$$;
-- CASE protects casts even on malformed codes.
ALTER TABLE food_barcodes ADD CONSTRAINT food_gtin_valid
  CHECK (CASE WHEN gtin14 ~ '^[0-9]{14}$' THEN meal_gtin_valid(gtin14) ELSE false END);
ALTER TABLE meal_ingredients ADD CONSTRAINT entry_gtin_valid
  CHECK (scanned_gtin IS NULL OR CASE WHEN scanned_gtin ~ '^[0-9]{14}$'
    THEN meal_gtin_valid(scanned_gtin) ELSE false END);

-- Standard owned-table RLS, consistent with existing glucose policy and fail-closed
-- if no transaction-local tenant is set. Erasure role must set the tenant too.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['custom_foods','meals','meal_revisions','meal_ingredients',
    'ingredient_nutrient_snapshots','meal_nutrient_snapshots','meal_derivations',
    'meal_images','meal_revision_images','meal_analyses','analysis_suggestions',
    'suggestion_reviews','meal_symptoms','nutrition_display_preferences',
    'nutrition_display_components','meal_audit_events','meal_idempotency_keys'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY',t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I
      USING (user_id = NULLIF(current_setting(''veriwell.user_id'',true),'''')::uuid)
      WITH CHECK (user_id = NULLIF(current_setting(''veriwell.user_id'',true),'''')::uuid)',t);
  END LOOP;
END $$;
ALTER TABLE foods ENABLE ROW LEVEL SECURITY;
ALTER TABLE foods FORCE ROW LEVEL SECURITY;
CREATE POLICY food_visibility ON foods
  USING (user_id IS NULL OR user_id = NULLIF(current_setting('veriwell.user_id',true),'')::uuid)
  WITH CHECK (user_id IS NULL OR user_id = NULLIF(current_setting('veriwell.user_id',true),'')::uuid);
ALTER TABLE food_source_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE food_source_records FORCE ROW LEVEL SECURITY;
CREATE POLICY source_visibility ON food_source_records
  USING (EXISTS (SELECT 1 FROM foods WHERE id = food_id))
  WITH CHECK (EXISTS (SELECT 1 FROM foods WHERE id = food_id));
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['food_nutrients','portion_definitions','food_barcodes','food_gi'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY',t);
    EXECUTE format('CREATE POLICY source_visibility ON %I
      USING (EXISTS (SELECT 1 FROM food_source_records WHERE id = source_record_id))
      WITH CHECK (EXISTS (SELECT 1 FROM food_source_records WHERE id = source_record_id))',t);
  END LOOP;
END $$;

-- Public catalogue writes require importer role at GRANT time and service validation;
-- never grant a mobile user arbitrary INSERT access to shared catalogues.
-- Food/current source, dataset/provider and custom-owner consistency are deferred.
CREATE FUNCTION meal_catalog_consistency() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_TABLE_NAME = 'foods' THEN
    IF NEW.current_source_record_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM food_source_records r WHERE r.id = NEW.current_source_record_id AND r.food_id = NEW.id
    ) THEN RAISE EXCEPTION 'food current source mismatch'; END IF;
  ELSIF TG_TABLE_NAME = 'food_source_records' THEN
    IF NOT EXISTS (SELECT 1 FROM foods f JOIN food_datasets d ON d.id = NEW.dataset_id
      WHERE f.id = NEW.food_id AND f.provider_id = d.provider_id AND f.provider_food_id = NEW.provider_food_id
    ) THEN RAISE EXCEPTION 'source provider identity mismatch'; END IF;
  ELSIF TG_TABLE_NAME = 'custom_foods' THEN
    IF NOT EXISTS (SELECT 1 FROM foods f WHERE f.id = NEW.food_id AND f.user_id = NEW.user_id)
    THEN RAISE EXCEPTION 'custom food owner mismatch'; END IF;
  ELSIF TG_TABLE_NAME = 'meal_ingredients' THEN
    IF NEW.food_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM foods f WHERE f.id = NEW.food_id
      AND (f.user_id IS NULL OR f.user_id = NEW.user_id))
    THEN RAISE EXCEPTION 'ingredient food owner mismatch'; END IF;
    IF NEW.source_record_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM food_source_records r
      WHERE r.id = NEW.source_record_id AND r.food_id = NEW.food_id)
    THEN RAISE EXCEPTION 'ingredient source mismatch'; END IF;
  END IF;
  RETURN NULL;
END $$;
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['foods','food_source_records','custom_foods','meal_ingredients'] LOOP
    EXECUTE format('CREATE CONSTRAINT TRIGGER catalog_consistency AFTER INSERT OR UPDATE ON %I
      DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION meal_catalog_consistency()',t);
  END LOOP;
END $$;

-- Append-only protects history from ordinary UPDATE/DELETE. A separately provisioned
-- role named veriwell_erasure may purge after authorization; runtime cannot SET ROLE
-- to it. No caller-controlled configuration flag enables this bypass.
CREATE FUNCTION meal_reject_history_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF current_user = 'veriwell_erasure' THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
  END IF;
  RAISE EXCEPTION 'immutable meal/source history: append a revision';
END $$;
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['food_datasets','food_source_records','food_nutrients','portion_definitions',
    'food_barcodes','food_gi','meal_revisions','meal_ingredients','ingredient_nutrient_snapshots',
    'meal_nutrient_snapshots','meal_derivations','meal_revision_images','analysis_suggestions',
    'suggestion_reviews','meal_symptoms','meal_audit_events'] LOOP
    EXECUTE format('CREATE TRIGGER reject_history_mutation BEFORE UPDATE OR DELETE ON %I
      FOR EACH ROW EXECUTE FUNCTION meal_reject_history_mutation()',t);
  END LOOP;
END $$;

-- Remaining transaction-level validation belongs in the future service, not this
-- design-only schema: complete review decision coverage, same analysis/image hash,
-- all required nutrient rows and reproducing sums, symptom answer consistency,
-- image ready/ownership and all inherited provenance. Test these before enabling.
-- The terminal-analysis guards below additionally protect output payloads;
-- ordinary API writers cannot edit worker-owned tables.

-- A revision is mutable only for one final seal operation after its child rows.
CREATE OR REPLACE FUNCTION meal_reject_history_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF current_user = 'veriwell_erasure' THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
  END IF;
  IF TG_OP = 'UPDATE' AND TG_TABLE_NAME IN ('food_source_records','meal_revisions')
    AND (to_jsonb(OLD)->>'sealed_at') IS NULL AND (to_jsonb(NEW)->>'sealed_at') IS NOT NULL
    AND (to_jsonb(OLD)-'sealed_at') = (to_jsonb(NEW)-'sealed_at') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'immutable meal/source history: append a revision';
END $$;
CREATE FUNCTION meal_require_sealed_at_commit() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE is_sealed boolean;
BEGIN
  IF current_user = 'veriwell_erasure' THEN RETURN NULL; END IF;
  EXECUTE format('SELECT sealed_at IS NOT NULL FROM %I WHERE id=$1',TG_TABLE_NAME)
    INTO is_sealed USING NEW.id;
  IF is_sealed IS DISTINCT FROM true THEN RAISE EXCEPTION 'unsealed revision at commit'; END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER source_requires_seal AFTER INSERT OR UPDATE ON food_source_records
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION meal_require_sealed_at_commit();
CREATE CONSTRAINT TRIGGER revision_requires_seal AFTER INSERT OR UPDATE ON meal_revisions
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION meal_require_sealed_at_commit();
CREATE FUNCTION meal_child_requires_open_parent() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE sealed timestamptz;
BEGIN
  IF TG_TABLE_NAME IN ('food_nutrients','portion_definitions','food_barcodes','food_gi') THEN
    SELECT sealed_at INTO sealed FROM food_source_records WHERE id=NEW.source_record_id FOR UPDATE;
  ELSIF TG_TABLE_NAME = 'ingredient_nutrient_snapshots' THEN
    SELECT r.sealed_at INTO sealed FROM meal_revisions r JOIN meal_ingredients i ON i.revision_id=r.id
      WHERE i.id=NEW.ingredient_id FOR UPDATE OF r;
  ELSE
    SELECT sealed_at INTO sealed FROM meal_revisions WHERE id=NEW.revision_id FOR UPDATE;
  END IF;
  IF NOT FOUND OR sealed IS NOT NULL THEN RAISE EXCEPTION 'child insert into sealed or missing revision'; END IF;
  RETURN NEW;
END $$;
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['food_nutrients','portion_definitions','food_barcodes','food_gi',
    'meal_ingredients','ingredient_nutrient_snapshots','meal_nutrient_snapshots',
    'meal_derivations','meal_revision_images','suggestion_reviews','meal_symptoms'] LOOP
    EXECUTE format('CREATE TRIGGER parent_must_be_open BEFORE INSERT ON %I
      FOR EACH ROW EXECUTE FUNCTION meal_child_requires_open_parent()',t);
  END LOOP;
END $$;
-- Analysis outputs can only be inserted while a locked job is running. A terminal
-- job cannot be rewritten; erasure is the only exception.
CREATE FUNCTION meal_analysis_output_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE state text;
BEGIN
  SELECT status INTO state FROM meal_analyses WHERE id=NEW.analysis_id FOR UPDATE;
  IF state IS DISTINCT FROM 'running' THEN RAISE EXCEPTION 'analysis is not running'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER analysis_output_guard BEFORE INSERT ON analysis_suggestions
  FOR EACH ROW EXECUTE FUNCTION meal_analysis_output_guard();
CREATE FUNCTION meal_analysis_terminal_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF current_user = 'veriwell_erasure' THEN
    IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
  END IF;
  IF OLD.status IN ('succeeded','failed','cancelled') THEN RAISE EXCEPTION 'terminal analysis is immutable'; END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END $$;
CREATE TRIGGER terminal_analysis_guard BEFORE UPDATE OR DELETE ON meal_analyses
  FOR EACH ROW EXECUTE FUNCTION meal_analysis_terminal_guard();
