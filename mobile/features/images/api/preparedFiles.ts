export async function discardPreparedImage(uri: string): Promise<void> {
  if (uri.startsWith("blob:")) URL.revokeObjectURL(uri);
}
