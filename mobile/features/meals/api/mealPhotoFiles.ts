/** Browser picker URIs are owned by the browser; never delete a user's source. */
export const nativePhotoStorage = false;
export async function retainMealPhoto(uri: string) { return uri; }
export async function releaseMealPhoto(uri: string) {
  if (uri.startsWith("blob:")) URL.revokeObjectURL(uri);
}
