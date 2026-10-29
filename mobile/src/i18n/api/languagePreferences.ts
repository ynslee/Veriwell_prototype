import AsyncStorage from "@react-native-async-storage/async-storage";

const preferenceKey = "app.language.preference";

export const readLanguagePreference = () => AsyncStorage.getItem(preferenceKey);
export const writeLanguagePreference = (value: string) => AsyncStorage.setItem(preferenceKey, value);
export const clearLanguagePreference = () => AsyncStorage.removeItem(preferenceKey);
