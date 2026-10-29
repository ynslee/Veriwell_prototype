FROM node:26-slim AS translations
WORKDIR /source/mobile
COPY mobile/src/i18n/languages.ts ./src/i18n/languages.ts
COPY mobile/src/i18n/locales ./src/i18n/locales
COPY mobile/scripts/package-i18n-server.ts ./scripts/package-i18n-server.ts
RUN node scripts/package-i18n-server.ts /translation-assets

FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    I18N_TRANSLATIONS_ROOT=/opt/translations

WORKDIR /app

COPY server/requirements.lock ./
RUN python -m pip install --upgrade pip \
    && python -m pip install -r requirements.lock

RUN addgroup --system app && adduser --system --ingroup app app
COPY --chown=app:app server /app
COPY --from=translations --chown=app:app /translation-assets /opt/translations
USER app

EXPOSE 8000
