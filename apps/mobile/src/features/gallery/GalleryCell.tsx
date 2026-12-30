import { Image, Pressable, View, type ViewStyle } from 'react-native';

import { useTattooPhotoUrl } from '@/features/tattoos/useTattooPhoto';
import { useTheme } from '@/theme';

export interface GalleryCellProps {
  /** The tattoo photo's attachment, resolved to a presigned URL for display. */
  attachmentId: string;
  /** Opens the full-screen viewer for this photo (wired by the lightbox slice). Absent ⇒ non-interactive. */
  onPress?: () => void;
}

/**
 * One square thumbnail in the work gallery (work-gallery AC5, AC6): the `SketchLibrary.html` `.thumb.sq` cell —
 * `aspect-ratio: 1/1`, full cell width, `surfaceAlt` fill, small radius. The photo renders once its presigned
 * download URL resolves (reusing the `useTattooPhotoUrl` pattern from the tattoos feature); until then — or on a
 * failed URL — the neutral `surfaceAlt` box stands in. Prices never appear (epic invariant); the cell carries a
 * photo and nothing else.
 */
export function GalleryCell({ attachmentId, onPress }: GalleryCellProps) {
  const t = useTheme();
  const photo = useTattooPhotoUrl(attachmentId);

  const box: ViewStyle = {
    width: '100%',
    aspectRatio: 1,
    borderRadius: t.radii.sm,
    overflow: 'hidden',
    backgroundColor: t.colors.surfaceAlt,
  };

  const image = photo.data ? (
    <Image
      source={{ uri: photo.data }}
      style={{ width: '100%', height: '100%' }}
      accessibilityIgnoresInvertColors
      accessibilityLabel="תמונת עבודה"
    />
  ) : null;

  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel="פתיחת תמונה" onPress={onPress} style={box}>
      {image}
    </Pressable>
  ) : (
    <View style={box}>{image}</View>
  );
}
