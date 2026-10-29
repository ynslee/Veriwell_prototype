import "i18next";
import "react-i18next";
import type { resources } from "./index";

// react-i18next inherits its key types from i18next's CustomTypeOptions.
declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "common";
    resources: typeof resources;
    strictKeyChecks: true;
    enableSelector: false;
  }
}

declare module "react-i18next" {
  interface CustomTypeOptions {
    defaultNS: "common";
    resources: typeof resources;
  }
}
