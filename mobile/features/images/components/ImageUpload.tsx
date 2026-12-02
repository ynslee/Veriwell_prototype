import { ActivityIndicator, View } from "react-native";
import { useTranslation } from "react-i18next";
import { colors } from "../../../constants/tokens";
import { Text } from "../../../components/ui/Text";
import { PrimaryButton } from "../../../components/PrimaryButton";
import { ImageApiError, type ImageApi, type LocalImage } from "../types";
import { useImageUpload } from "../hooks/useImageUpload";
import { useAppImageApi } from "../hooks/useAppImageApi";
import { useEffect, useRef } from "react";

interface AttachmentProps { uploadedImageId?: string | null; onUploaded?: (id: string) => void }

export function ImageUpload({ photo, ...attachment }: { photo: LocalImage } & AttachmentProps) {
  const connection = useAppImageApi();
  if (!connection) return null;
  return <UploadControls key={`${connection.accountId}:${photo.uri}`} photo={photo} {...connection} {...attachment} />;
}

export function UploadControls({ photo, api, accountId, uploadedImageId, onUploaded }: { photo: LocalImage; api: ImageApi; accountId: string } & AttachmentProps) {
  const { t } = useTranslation(["meals", "common"]);
  const upload = useImageUpload(photo, api, accountId);
  const reported = useRef<string | null>(null);
  useEffect(() => {
    if (upload.image && reported.current !== upload.image.id) {
      reported.current = upload.image.id;
      onUploaded?.(upload.image.id);
    }
  }, [upload.image, onUploaded]);
  const errorKey = upload.error instanceof ImageApiError && [413, 422].includes(upload.error.status ?? 0)
    ? "meals:photo.upload.invalid" : "meals:photo.upload.error";
  return <View className="gap-sm">
    <Text variant="small" tone="muted">{t("meals:photo.upload.notice")}</Text>
    {uploadedImageId || upload.image ? <Text accessibilityLiveRegion="polite" variant="small" tone="primary">{t("meals:photo.upload.success")}</Text>
      : <PrimaryButton testID={upload.error ? "meal-image-upload-retry" : "meal-image-upload"} label={t(upload.error ? "meals:photo.upload.retry" : "meals:photo.upload.action")} onPress={upload.upload} disabled={upload.pending} />}
    {upload.pending ? <View testID="meal-image-upload-loading" accessibilityLiveRegion="polite" className="gap-sm">
      <ActivityIndicator color={colors.primary} />
      <Text variant="small">{t(upload.phase === "preparing" ? "meals:photo.upload.preparing" : upload.progress >= 1 ? "meals:photo.upload.finishing" : "meals:photo.upload.progress", { percent: Math.floor(upload.progress * 100) })}</Text>
    </View> : null}
    {upload.error ? <Text accessibilityRole="alert" variant="small" tone="danger">{t(errorKey)}</Text> : null}
  </View>;
}
