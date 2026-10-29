import AsyncStorage from "@react-native-async-storage/async-storage";

const prefix = "app.i18n.bundle.";
export const readTranslationCache = (code: string) => AsyncStorage.getItem(`${prefix}${code}`);
export const writeTranslationCache = (code: string, value: string) => AsyncStorage.setItem(`${prefix}${code}`, value);
export const removeTranslationCache = (code: string) => AsyncStorage.removeItem(`${prefix}${code}`);
export async function listCachedLanguages() {
  return (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(prefix)).map((key) => key.slice(prefix.length));
}
