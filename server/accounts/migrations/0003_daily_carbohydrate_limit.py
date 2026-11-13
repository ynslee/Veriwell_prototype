from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("accounts", "0002_accountprofile_public_id")]
    operations = [
        migrations.AddField(
            model_name="accountprofile",
            name="daily_carbohydrate_limit_g",
            field=models.DecimalField(blank=True, decimal_places=2, max_digits=8, null=True),
        ),
        migrations.AddConstraint(
            model_name="accountprofile",
            constraint=models.CheckConstraint(
                condition=models.Q(daily_carbohydrate_limit_g__isnull=True)
                | models.Q(daily_carbohydrate_limit_g__gt=0),
                name="account_carb_limit_positive",
            ),
        ),
    ]
