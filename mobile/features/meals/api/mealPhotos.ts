import * as ImagePicker from "expo-image-picker";
import { openSettings } from "expo-linking";
import type { LocalMealPhoto, MealPhotoResult } from "../editorTypes";
import { nativePhotoStorage, retainMealPhoto, releaseMealPhoto } from "./mealPhotoFiles";

export async function pickMealPhoto(source: LocalMealPhoto["source"], signal?: AbortSignal): Promise<MealPhotoResult> {
  try {
    if (signal?.aborted) return { status: "cancelled" };
    if (source === "camera" && nativePhotoStorage) {
      let permission = await ImagePicker.getCameraPermissionsAsync();
      if (!permission.granted && permission.canAskAgain) permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) return { status: permission.canAskAgain ? "denied" : "blocked" };
    }
    if (signal?.aborted) return { status: "cancelled" };
    // No permission await before the browser picker: it requires user activation.
    const result = source === "camera"
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], exif: false, base64: false })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], exif: false, base64: false, allowsMultipleSelection: false });
    if (result.canceled || signal?.aborted) return { status: "cancelled" };
    const asset = result.assets[0];
    if (!asset?.uri || !(asset.width > 0 && asset.height > 0)) return { status: "error" };
    const uri = await retainMealPhoto(asset.uri);
    if (signal?.aborted) { await releaseMealPhoto(uri); return { status: "cancelled" }; }
    return { status: "selected", photo: { uri, width: asset.width, height: asset.height, source, mimeType: asset.mimeType ?? undefined } };
  } catch { return { status: "error" }; }
}

export const discardMealPhoto = (photo: LocalMealPhoto) => releaseMealPhoto(photo.uri);
export const openMealCameraSettings = openSettings;

export async function hasInterruptedMealPhoto(): Promise<boolean> {
  if (!nativePhotoStorage) return false;
  // A process restart loses the account/draft association. Do not attach an old
  // pending picker result to a possibly different account's new meal.
  const pending = await ImagePicker.getPendingResultAsync();
  return pending !== null && ("code" in pending || !pending.canceled);
}
