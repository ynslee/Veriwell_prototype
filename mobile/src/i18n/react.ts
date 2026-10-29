import i18n from "./index";
import { initReactI18next } from "react-i18next";

// React integration stays above the language service and its API adapters.
i18n.use(initReactI18next);
