# Meal data model and calculations

## Relationships

```mermaid
erDiagram
    ACCOUNT_PROFILE ||--o{ MEAL : owns
    MEAL ||--|{ MEAL_REVISION : versions
    MEAL_REVISION ||--|{ MEAL_INGREDIENT : freezes
    FOOD_PROVIDER ||--o{ FOOD : identifies
    FOOD_PROVIDER ||--o{ FOOD_DATASET : supplies
    FOOD_DATASET ||--o{ FOOD_SOURCE_RECORD : describes
    FOOD ||--o{ FOOD_SOURCE_RECORD : versions
    FOOD_SOURCE_RECORD ||--o{ FOOD_NUTRIENT : contains
    NUTRIENT_COMPONENT ||--o{ FOOD_NUTRIENT : defines
    FOOD_SOURCE_RECORD ||--o{ PORTION_DEFINITION : supplies
    FOOD_SOURCE_RECORD ||--o{ FOOD_BARCODE : resolves
    FOOD ||--o| CUSTOM_FOOD : private_extension
    MEAL_INGREDIENT ||--|{ INGREDIENT_NUTRIENT_SNAPSHOT : freezes
    MEAL_REVISION ||--|{ MEAL_NUTRIENT_SNAPSHOT : totals
    MEAL_REVISION ||--|| MEAL_DERIVATION : records
    SYMPTOM ||--o{ MEAL_SYMPTOM : classifies
    MEAL_REVISION ||--o{ MEAL_SYMPTOM : selects
    ACCOUNT_PROFILE ||--o| NUTRITION_DISPLAY_PREFERENCE : configures
    NUTRITION_DISPLAY_PREFERENCE ||--o{ NUTRITION_DISPLAY_COMPONENT : orders
    MEAL ||--o{ MEAL_AUDIT_EVENT : records
    MEAL ||--o{ MEAL_IDEMPOTENCY_KEY : deduplicates
    ACCOUNT_PROFILE ||--o{ FOOD_SEARCH_SESSION : pages
```

The authoritative field definitions are [models.py](../../server/meals/models.py); the PostgreSQL invariants are installed by the [meal migrations](../../server/meals/migrations/).

## Catalogue and source history

`FoodProvider` stores arbitrary provider slugs, adapter keys, capabilities and lookup policy. Providers are data rather than database enums. `Food` is the stable local identity for one provider/food ID and points to a current `FoodSourceRecord`. A null owner denotes a shared catalogue food; user-owned foods are private.

Each sealed source record retains the dataset, basis of 100 g or 100 ml, raw payload/hash, component catalogue hash, mapping version, preparation metadata and quality flags. `FoodDataset` freezes provider/version and licence attribution. Retrieval time is separate from source release/version; an unknown release is not inferred from the import date.

`FoodNutrient` stores normalized Decimal values alongside source value/unit/path and method metadata. The nutrient dictionary gives each component a stable code, definition and unit. Available carbohydrate and carbohydrate by difference remain separate. Explicit missing, estimated and other source states are retained; absence does not imply zero.

`PortionDefinition` belongs to a source revision and describes a food-specific mass/volume equivalent. `FoodBarcode` retains string GTINs and package metadata, with no assumption that one GTIN always yields one global candidate. `CustomFood` extends a private Food; edits append source records, while deletion hides it from new selection.

## Meal history

`Meal` is the stable account-owned aggregate. Its current revision number points to a sealed `MealRevision`; revision rows retain title, logging instant/timezone, type, notes, symptom answer and change metadata. Each revision has ordered ingredients and nutrient snapshots, aggregate nutrient snapshots and a `MealDerivation` containing algorithm/hash, decimal policy and input snapshot IDs.

Ingredient snapshots retain the selected source, original portion definition, submitted amount, optional override, final resolved amount, cooking metadata and calculated nutrients. Provider source rows can change independently. Notes-only edits and explicit `reuse_snapshot` entries preserve frozen values even after a custom source changes or is soft deleted.

Simple symptom selections use stable vocabulary codes and frozen labels. `unanswered`, `none` and `reported` remain distinct; severity and onset are not inputs. Display preferences store ordered nutrient choices, macro/GI/breakdown toggles and an energy display unit. They control rendering rather than rewriting previous calculations.

Audit events record revision changes. A successful creation also stores a 24-hour idempotency response. Search sessions hold an account-owned, ten-minute materialized result set, so subsequent pages use the same source revisions.

## Portion resolution

Measured mass accepts g/kg; measured volume accepts ml/dl/l. Defined portions multiply the selected immutable provider definition by the supplied quantity. A `measured_override` is the final total amount for that ingredient and replaces the multiplied default. For example, quantity 2 with a 180 g default and a 200 g override resolves to **200 g**, while the snapshot still retains the 180 g definition and quantity 2.

Mass-to-volume conversion requires an explicit sourced density. The calculation does not assume water density or invent a missing serving mass. A definition must belong to the selected source revision. Provider defaults and density-based conversions retain estimate/provenance information. The cooking-method field does not apply a hidden nutrient or yield correction. The mobile preparation picker instead confirms a corresponding prepared-food source record and submits that source for recalculation, retaining the entered weight as consumed.

## Nutrition

[calculations.py](../../server/meals/calculations.py) is pure: it makes no provider calls or meal writes. Values use Decimal arithmetic, up to eight fractional digits, ROUND_HALF_UP and explicit range checks. Wire values are decimal strings. An ingredient value is `per_100_value × resolved_basis_quantity / 100`.

A nutrient total is complete only when every ingredient has a value. Otherwise `value` is null and `known_subtotal`, known/total counts, completeness and missing ingredient IDs explain what is available. Zero is a known value; missing is not. Estimates propagate to calculated output.

Macro percentages are `macro_grams / (CHOAVL + PROT + FAT grams) × 100`. All three complete values and a nonzero denominator are required. These are weight percentages of the macros, not percentages of energy or whole-meal mass. Energy retains kJ canonically; kcal display uses division by 4.184. GI outputs carry unavailable status, a null value and a reason.

## Database boundaries

Every authenticated request sets the account UUID in a transaction-local PostgreSQL setting. RLS restricts owned records and private custom foods. Composite tenant/revision foreign keys reject cross-account child links; public catalogue records remain visible to all authenticated accounts.

Deferred checks require complete sealed source/meal revisions at commit. Triggers reject mutations of sealed history and late child insertion. The runtime role has narrow insert/read rights and construction-only updates to `sealed_at`; trusted migrations/import/maintenance use separate privileges. Ordinary edits append history. Soft deletion hides an aggregate and blocks creation replay against it; it does not purge health data or provide an erasure implementation.
