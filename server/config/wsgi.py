"""WSGI entry point for management commands and compatible tooling."""

import os

from django.core.wsgi import get_wsgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

from telemetry.bootstrap import initialize

initialize()

application = get_wsgi_application()
