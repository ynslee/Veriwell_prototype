import { languages } from "./languages"; // TODO(phase-3): remove dev fixture
export const developmentLanguage = languages.find((language) => language.developmentFixture)!.code; // TODO(phase-3): remove dev fixture
export const developmentResources = { // TODO(phase-3): remove dev fixture
  common: { // TODO(phase-3): remove dev fixture
    actions: { cancel: "Peruuta", save: "Tallenna" }, // TODO(phase-3): remove dev fixture
    picker: { closeLabel: "Sulje valitsin" }, // TODO(phase-3): remove dev fixture
    dates: { todayLabel: "Tänään" } // TODO(phase-3): remove dev fixture
  }, // TODO(phase-3): remove dev fixture
  settings: { // TODO(phase-3): remove dev fixture
    screen: { title: "Asetukset" }, // TODO(phase-3): remove dev fixture
    language: { title: "Kieli", systemLabel: "Järjestelmän oletus", systemDetected: "Järjestelmän oletus ({{language}})" } // TODO(phase-3): remove dev fixture
  } // TODO(phase-3): remove dev fixture
}; // TODO(phase-3): remove dev fixture
