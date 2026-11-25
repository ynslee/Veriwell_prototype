import * as FileSystem from "expo-file-system/legacy";

export async function discardPreparedImage(uri: string): Promise<void> {
  if (FileSystem.cacheDirectory && uri.startsWith(FileSystem.cacheDirectory)) {
    await FileSystem.deleteAsync(uri, { idempotent: true });
  }
}
