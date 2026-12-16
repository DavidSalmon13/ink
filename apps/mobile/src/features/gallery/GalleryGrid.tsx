import { useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text, useTheme } from '@/theme';
import { EmptyState, ErrorState, LoadingState } from '@/ui';

import { GalleryCell } from './GalleryCell';
import { PhotoLightbox } from './PhotoLightbox';
import { useGallery } from './useGallery';

/** iPhone lays the gallery out as the `SketchLibrary.html` 3-column square grid. */
const GRID_COLUMNS = 3;
/** iPad widens it — the `tattoos-tab` iPad-grid breakpoint (768). No gallery mockup: column count recorded as a
 *  design-fidelity deviation in the spec Changelog. */
const WIDE_MIN_WIDTH = 768;
const GRID_COLUMNS_WIDE = 5;

/**
 * The work gallery screen body (work-gallery AC5–AC9) — `app/(tabs)/gallery.tsx` renders this directly. A
 * responsive grid of square photo thumbnails inside a scrolling, safe-area-inset screen (the `SketchLibrary.html`
 * `.screen` + `.px` analog): 3 columns on iPhone (the `.grid` / `.thumb.sq` pattern, `md`-token gaps), 5 on iPad at
 * the `tattoos-tab` breakpoint. Items arrive newest-first from `useGallery`; each cell resolves its own photo and
 * opens the full-screen `PhotoLightbox` on tap. The lightbox overlays the mounted scroll view, so the grid's scroll
 * position is preserved on dismiss (AC7). Loading, error-with-retry and empty states follow the quotes/tattoos
 * ladder (AC8). No gallery mockup exists — the "גלריית עבודות" title and column counts are recorded as
 * design-fidelity deviations in the spec Changelog. No prices anywhere (epic invariant).
 */
export function GalleryGrid() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const gallery = useGallery();
  const [openPhoto, setOpenPhoto] = useState<string | null>(null);

  const { width } = useWindowDimensions();
  const wide = width >= WIDE_MIN_WIDTH;
  const inset = wide ? t.spacing.xl : t.spacing.screenPadding;
  const columns = wide ? GRID_COLUMNS_WIDE : GRID_COLUMNS;
  const [gridWidth, setGridWidth] = useState(0);
  const cellWidth =
    gridWidth > 0 ? (gridWidth - t.spacing.md * (columns - 1)) / columns : undefined;

  // The states ladder: loading / error(retry) / empty, matching the quotes & tattoos lists (AC8).
  let body;
  if (gallery.data === undefined) {
    body = gallery.isError ? (
      <ErrorState title="לא הצלחנו לטעון את הגלריה" onRetry={() => void gallery.refetch()} />
    ) : (
      <LoadingState />
    );
  } else if (gallery.data.length === 0) {
    body = <EmptyState title="עדיין אין עבודות בגלריה" />;
  } else {
    body = (
      <View
        onLayout={(e) => setGridWidth(e.nativeEvent.layout.width)}
        style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.md }}
      >
        {gallery.data.map((item) => (
          <View key={item.tattooId} style={{ width: cellWidth }}>
            <GalleryCell attachmentId={item.attachmentId} onPress={() => setOpenPhoto(item.attachmentId)} />
          </View>
        ))}
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: t.colors.bg }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingTop: t.spacing.md,
          paddingHorizontal: inset,
          paddingBottom: insets.bottom + t.spacing.xxl,
          gap: t.spacing.lg,
        }}
      >
        <Text variant="title1" accessibilityRole="header">
          גלריית עבודות
        </Text>
        {body}
      </ScrollView>
      {openPhoto ? <PhotoLightbox attachmentId={openPhoto} onClose={() => setOpenPhoto(null)} /> : null}
    </View>
  );
}
