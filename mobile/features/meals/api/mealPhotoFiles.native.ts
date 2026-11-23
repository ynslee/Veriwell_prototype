import * as FileSystem from "expo-file-system/legacy";

export const nativePhotoStorage = true;
const directory = FileSystem.cacheDirectory ? `${FileSystem.cacheDirectory}meal-photos/` : null;

export async function retainMealPhoto(uri: string) {
  if (!directory) throw new Error("PHOTO_CACHE_UNAVAILABLE");
  await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
  const extension = uri.split(/[?#]/)[0].match(/\.(jpe?g|png|heic|heif|webp|avif)$/i)?.[0] ?? ".image";
  const destination = `${directory}${Date.now()}-${Math.random().toString(36).slice(2)}${extension}`;
  try { await FileSystem.copyAsync({ from: uri, to: destination }); }
  catch (error) { await FileSystem.deleteAsync(destination, { idempotent: true }).catch(() => {}); throw error; }
  return destination;
}
export async function releaseMealPhoto(uri: string) {
  // Delete only an app-owned copy, never a gallery original or arbitrary path.
  if (directory && uri.startsWith(directory) && !uri.slice(directory.length).includes("/") && !uri.includes("..")) {
    await FileSystem.deleteAsync(uri, { idempotent: true });
  }
}
