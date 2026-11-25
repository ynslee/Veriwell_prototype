"""Environment-driven settings for local development and deployment."""

import os
from datetime import timedelta
from pathlib import Path

from corsheaders.defaults import default_headers

BASE_DIR = Path(__file__).resolve().parent.parent


def env_bool(name: str, default: bool = False) -> bool:
    value = os.environ.get(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def env_list(name: str, default: str = "") -> list[str]:
    return [item.strip() for item in os.environ.get(name, default).split(",") if item.strip()]


SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "")
DEBUG = env_bool("DJANGO_DEBUG")
if not SECRET_KEY and not DEBUG:
    raise RuntimeError("DJANGO_SECRET_KEY must be set when DJANGO_DEBUG is disabled.")
if not SECRET_KEY:
    SECRET_KEY = "development-only-insecure-key-not-for-use"

ALLOWED_HOSTS = env_list("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1")

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "corsheaders",
    "rest_framework",
    "drf_spectacular",
    "rest_framework_simplejwt.token_blacklist",
    "accounts",
    "glucose",
    "meals",
    "today",
    "common",
    "translations",
    "images",
]

MIDDLEWARE = [
    "telemetry.middleware.PrivacyMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

# Browser-based Expo web development only. Native clients are not governed by CORS.
CORS_ALLOWED_ORIGINS = env_list("CORS_ALLOWED_ORIGINS")
CORS_ALLOW_CREDENTIALS = False

CORS_ALLOW_HEADERS = [
    *default_headers,
    "if-none-match",
    "if-match",
    "idempotency-key",
    "traceparent",
    "tracestate",
    "x-telemetry-opt-out",
]
CORS_EXPOSE_HEADERS = ["ETag", "X-Trace-Id"]
I18N_TRANSLATIONS_ROOT = Path(
    os.environ.get("I18N_TRANSLATIONS_ROOT", BASE_DIR / "translation-assets")
)
I18N_RELEASE_UPLOAD_TOKEN = os.environ.get("I18N_RELEASE_UPLOAD_TOKEN", "")

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": os.environ.get("POSTGRES_DB", "veriwell"),
        "USER": os.environ.get("DATABASE_USER", os.environ.get("POSTGRES_USER", "veriwell")),
        "PASSWORD": os.environ.get(
            "DATABASE_PASSWORD", os.environ.get("POSTGRES_PASSWORD", "veriwell-local-only")
        ),
        "HOST": os.environ.get("POSTGRES_HOST", "localhost"),
        "PORT": os.environ.get("POSTGRES_PORT", "5432"),
        "ATOMIC_REQUESTS": True,
        # Django recommends disabling persistent connections under ASGI.
        # Add a pooler only after sizing worker and connection limits together.
        "CONN_MAX_AGE": 0,
    }
}

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# Uploaded bytes live only in private S3-compatible object storage.
IMAGE_MAX_BYTES = int(os.environ.get("IMAGE_MAX_BYTES", 10 * 1024 * 1024))
IMAGE_MAX_PIXELS = int(os.environ.get("IMAGE_MAX_PIXELS", 25_000_000))
IMAGE_STORAGE_BUCKET = os.environ.get("IMAGE_STORAGE_BUCKET", "")
IMAGE_STORAGE_ENDPOINT_URL = os.environ.get("IMAGE_STORAGE_ENDPOINT_URL", "")
IMAGE_STORAGE_REGION = os.environ.get("IMAGE_STORAGE_REGION", "eu-north-1")

REST_FRAMEWORK = {
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": [
        "rest_framework.permissions.IsAuthenticated",
    ],
    "DEFAULT_THROTTLE_CLASSES": [
        "rest_framework.throttling.ScopedRateThrottle",
    ],
    "DEFAULT_THROTTLE_RATES": {
        "meal_read": "120/minute",
        "today_read": "120/minute",
        "meal_write": "60/minute",
        "image_upload": "20/minute",
        "registration": "5/hour",
        "login": "10/minute",
        "token_refresh": "60/minute",
        "logout": "30/minute",
        "glucose_write": "120/minute",
        "tag_write": "120/minute",
    },
    "EXCEPTION_HANDLER": "common.api_errors.api_exception_handler",
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=5),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=30),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
    "UPDATE_LAST_LOGIN": False,
}

SPECTACULAR_SETTINGS = {
    "OAS_VERSION": "3.1.0",
    "TITLE": "VeriWell API",
    "DESCRIPTION": "Versioned API for the VeriWell self-management application.",
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
    "ENUM_NAME_OVERRIDES": {
        "NutritionEnergyUnitEnum": [("kJ", "kJ"), ("kcal", "kcal")],
        "NutrientUnitEnum": [(v, v) for v in ("g", "mg", "ug", "kJ")],
        "PortionUnitEnum": [(v, v) for v in ("g", "kg", "ml", "dl", "l")],
        "ConversionKindEnum": [(v, v) for v in ("exact_unit", "provider", "app_default", "user")],
        "ServingKindEnum": [(v, v) for v in ("household", "size", "package", "serving")],
        "GlucoseUnitEnum": [("mmol/L", "mmol/L"), ("mg/dL", "mg/dL")],
    },
}

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "structured": {
            "()": "telemetry.logging.JsonFormatter",
        },
    },
    "handlers": {
        "console": {
            "class": "logging.StreamHandler",
            "formatter": "structured",
        },
        "otlp": {"class": "telemetry.logging.OtlpHandler"},
    },
    "root": {"handlers": ["console", "otlp"], "level": os.environ.get("LOG_LEVEL", "INFO")},
    "loggers": {
        name: {"handlers": [], "propagate": True}
        for name in (
            "django",
            "django.server",
            "django.request",
            "django.security",
            "uvicorn",
            "uvicorn.access",
            "uvicorn.error",
        )
    },
}

# Nutrition API credentials stay on the server. FDC is opt-in in provider metadata.
FDC_API_KEY = os.environ.get("FDC_API_KEY", "")
