import json
from pathlib import Path

from django.db import migrations


def seed(apps, schema_editor):
    database = schema_editor.connection.alias
    for row in json.loads(Path(__file__).with_name("initial_data.json").read_text()):
        app_label, model = row["model"].split(".")
        apps.get_model(app_label, model).objects.using(database).get_or_create(
            pk=row["pk"], defaults=row["fields"]
        )


class Migration(migrations.Migration):
    dependencies = [("meals", "0001_initial")]
    # Keep reference rows until the schema itself is removed; never delete rows
    # that saved snapshots reference during an operational rollback.
    operations = [migrations.RunPython(seed, migrations.RunPython.noop)]
