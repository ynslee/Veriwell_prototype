import AsyncStorage from "@react-native-async-storage/async-storage";
import i18n, { resources } from "./index";
import { restoreLanguage } from "./loadLanguage";
import { translationSchemaVersion } from "./translationBundle";

jest.mock("../../constants/appConfig", () => ({ appConfig: { translationsBaseUrl: "https://translations.example", translationTimeoutMs: 5000, translationRevalidateMs: 1800000 } }));

const originalFetch = global.fetch;
afterEach(async () => {
  global.fetch = originalFetch;
  await AsyncStorage.clear();
  for (const namespace of Object.keys(resources)) i18n.removeResourceBundle("de", namespace);
});

it("refreshes recent language data with flat meal keys after a structured-key app update", async () => {
  const previous = { ...resources, meals: { mealName: "Alter Name" } };
  const current = { ...resources, meals: { ...resources.meals, form: { ...resources.meals.form, name: { ...resources.meals.form.name, label: "Name der Mahlzeit" } } } };
  const now = Date.now();
  await AsyncStorage.setItem("app.i18n.bundle.de", JSON.stringify({ etag: '"flat"', resources: previous, fetchedAt: now, lastCheckedAt: now, schemaVersion: translationSchemaVersion }));
  let finish!: (response: Response) => void;
  const fetchMock = jest.fn(() => new Promise<Response>(resolve => { finish = resolve; }));
  global.fetch = fetchMock;

  await restoreLanguage("de");
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(i18n.getResource("de", "meals", "mealName")).toBe("Alter Name");
  finish({ status: 200, headers: { get: () => '"structured"' }, text: async () => JSON.stringify({ lang: "de", resources: current }) } as unknown as Response);
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(i18n.getResource("de", "meals", "form.name.label")).toBe("Name der Mahlzeit");
  expect(JSON.parse((await AsyncStorage.getItem("app.i18n.bundle.de"))!).etag).toBe('"structured"');
  await restoreLanguage("de");
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
