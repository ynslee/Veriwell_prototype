import type { t as translate } from "i18next";
import type { UseTranslationResponse } from "react-i18next";

export function checkServiceKeys(t: typeof translate) {
  t("auth:screen.loginButton");
  t("common:actions.save");
  // @ts-expect-error Unknown English resource key.
  t("auth:screen.missingButton");
  // @ts-expect-error Unknown namespace.
  t("missing:screen.title");
}

export function checkReactKeys({ t }: UseTranslationResponse<["common", "auth"], undefined>) {
  t("auth:screen.loginButton");
  // @ts-expect-error react-i18next shares the augmented resource key types.
  t("auth:screen.missingButton");
}
