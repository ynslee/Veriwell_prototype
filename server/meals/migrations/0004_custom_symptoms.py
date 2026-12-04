from django.db import migrations, models
from django.db.models import Q


class Migration(migrations.Migration):
    dependencies = [("meals", "0003_mealrevision_image_ids")]

    operations = [
        migrations.AddField(
            model_name="symptom",
            name="user",
            field=models.ForeignKey(
                "accounts.AccountProfile", to_field="public_id", db_column="user_id",
                null=True, on_delete=models.CASCADE,
            ),
        ),
        migrations.AddField(
            model_name="symptom",
            name="normalized_name",
            field=models.CharField(max_length=240, null=True),
        ),
        migrations.AddConstraint(
            model_name="symptom",
            constraint=models.UniqueConstraint(
                fields=["user", "normalized_name"], name="symptoms_user_name_uniq",
            ),
        ),
        migrations.AddConstraint(
            model_name="symptom",
            constraint=models.CheckConstraint(
                condition=Q(user__isnull=True, normalized_name__isnull=True)
                | Q(user__isnull=False, normalized_name__isnull=False),
                name="symptoms_owner_name_pair",
            ),
        ),
        migrations.AlterField(
            model_name="mealsymptom",
            name="symptom",
            field=models.ForeignKey("meals.Symptom", on_delete=models.RESTRICT),
        ),
        migrations.RunSQL(
            """
            ALTER TABLE symptoms ENABLE ROW LEVEL SECURITY;
            ALTER TABLE symptoms FORCE ROW LEVEL SECURITY;
            CREATE POLICY symptom_visibility ON symptoms FOR SELECT USING (
                user_id IS NULL
                OR user_id = NULLIF(current_setting('veriwell.user_id', true), '')::uuid
            );
            CREATE POLICY symptom_insert ON symptoms FOR INSERT WITH CHECK (
                user_id = NULLIF(current_setting('veriwell.user_id', true), '')::uuid
                OR (user_id IS NULL AND current_user = (
                    SELECT pg_get_userbyid(relowner) FROM pg_class WHERE oid = 'symptoms'::regclass
                ))
            );
            CREATE POLICY symptom_owner_delete ON symptoms FOR DELETE USING (
                user_id = NULLIF(current_setting('veriwell.user_id', true), '')::uuid
            );
            CREATE POLICY meal_symptom_visibility ON meal_symptoms AS RESTRICTIVE
                FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM symptoms WHERE id = symptom_id));
            """,
            """
            DROP POLICY meal_symptom_visibility ON meal_symptoms;
            DROP POLICY symptom_owner_delete ON symptoms;
            DROP POLICY symptom_insert ON symptoms;
            DROP POLICY symptom_visibility ON symptoms;
            ALTER TABLE symptoms NO FORCE ROW LEVEL SECURITY;
            ALTER TABLE symptoms DISABLE ROW LEVEL SECURITY;
            DO $$ BEGIN
                IF EXISTS (SELECT 1 FROM symptoms WHERE user_id IS NOT NULL) THEN
                    RAISE EXCEPTION 'Cannot roll back while private symptoms exist';
                END IF;
            END $$;
            """,
        ),
    ]
