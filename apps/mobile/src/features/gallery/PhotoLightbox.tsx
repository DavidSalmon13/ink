import { Image, View } from 'react-native';

import { useTattooPhotoUrl } from '@/features/tattoos/useTattooPhoto';
import { useTheme } from '@/theme';
import { Modal } from '@/ui';

export interface PhotoLightboxProps {
  /** The tattoo photo's attachment to show full-size. */
  attachmentId: string;
  /** Dismiss the viewer and return to the grid. */
  onClose: () => void;
}

/**
 * The full-screen photo viewer (work-gallery AC7). No gallery mockup exists, so it is built from the
 * design-system `Modal` — a centered card over the scrim with a "סגירה" close button and the Android back
 * gesture, recorded as a design-fidelity deviation in the spec Changelog. The photo is shown with
 * `resizeMode="contain"` so the whole image is visible (the grid cell crops; the viewer does not); a neutral
 * `surfaceAlt` box stands in while its presigned URL resolves. No price is ever shown (epic invariant).
 */
export function PhotoLightbox({ attachmentId, onClose }: PhotoLightboxProps) {
  const t = useTheme();
  const photo = useTattooPhotoUrl(attachmentId);

  return (
    <Modal visible title="תמונת עבודה" onClose={onClose}>
      <View
        style={{
          width: '100%',
          aspectRatio: 1,
          borderRadius: t.radii.md,
          overflow: 'hidden',
          backgroundColor: t.colors.surfaceAlt,
        }}
      >
        {photo.data ? (
          <Image
            source={{ uri: photo.data }}
            style={{ width: '100%', height: '100%' }}
            resizeMode="contain"
            accessibilityIgnoresInvertColors
            accessibilityLabel="תמונת עבודה"
          />
        ) : null}
      </View>
    </Modal>
  );
}
