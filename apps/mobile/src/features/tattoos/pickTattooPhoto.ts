import * as ImagePicker from 'expo-image-picker';

import type { AttachmentMimeType } from '@/api/attachments';

const ALLOWED_MIME: readonly AttachmentMimeType[] = ['image/jpeg', 'image/png', 'image/heic', 'image/webp'];

/** The picker reports a platform mime type; keep it only if the API accepts it, else fall back to JPEG. */
function toAttachmentMime(mime: string | null | undefined): AttachmentMimeType {
  return mime && (ALLOWED_MIME as readonly string[]).includes(mime)
    ? (mime as AttachmentMimeType)
    : 'image/jpeg';
}

/** A chosen image, ready for `uploadAndAttachTattooPhoto`'s `meta` + `body`. */
export interface PickedPhoto {
  mimeType: AttachmentMimeType;
  sizeBytes: number;
  width?: number;
  height?: number;
  body: Blob;
}

export type PickOutcome =
  | { status: 'picked'; photo: PickedPhoto }
  | { status: 'canceled' }
  | { status: 'denied' };

/**
 * The minimal image-picker wrapper the tattoos tab uses (tattoos-tab AC6): asks for photo-library permission,
 * opens the library, and reads the chosen image into a `Blob` with its mime type and size — the shape
 * `uploadAndAttachTattooPhoto` wants. Returns `denied` when permission is refused and `canceled` when the artist
 * backs out, so the caller can toast or stay quiet accordingly.
 */
export async function pickTattooPhoto(): Promise<PickOutcome> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) return { status: 'denied' };

  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
  if (result.canceled || !result.assets?.length) return { status: 'canceled' };

  const asset = result.assets[0];
  const response = await fetch(asset.uri);
  const body = await response.blob();
  return {
    status: 'picked',
    photo: {
      mimeType: toAttachmentMime(asset.mimeType),
      sizeBytes: asset.fileSize ?? body.size,
      width: asset.width,
      height: asset.height,
      body,
    },
  };
}
