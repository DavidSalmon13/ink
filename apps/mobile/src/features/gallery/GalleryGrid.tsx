import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { useTheme } from '@/theme';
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
 * The work gallery grid (work-gallery AC5–AC8): a responsive grid of square photo thumbnails — 3 columns on
 * iPhone (the `SketchLibrary.html` `.grid` / `.thumb.sq` analog, `md`-token gaps), 5 on iPad at the `tattoos-tab`
 * breakpoint. Items arrive newest-first from `useGallery`; each cell resolves its own photo and opens the
 * full-screen `PhotoLightbox` on tap, which overlays the grid so its scroll position is preserved on dismiss
 * (AC7). Loading, error-with-retry and empty states follow the quotes/tattoos ladder (AC8). No prices anywhere
 * (epic invariant).
 */
export function GalleryGrid() {
  const t = useTheme();
  const gallery = useGallery();
  const [openPhoto, setOpenPhoto] = useState<string | null>(null);

  const { width } = useWindowDimensions();
  const columns = width >= WIDE_MIN_WIDTH ? GRID_COLUMNS_WIDE : GRID_COLUMNS;
  const [gridWidth, setGridWidth] = useState(0);
  const cellWidth =
    gridWidth > 0 ? (gridWidth - t.spacing.md * (columns - 1)) / columns : undefined;

  // The states ladder: loading / error(retry) / empty, matching the quotes & tattoos lists (AC8).
  if (gallery.data === undefined) {
    return gallery.isError ? (
      <ErrorState title="לא הצלחנו לטעון את הגלריה" onRetry={() => void gallery.refetch()} />
    ) : (
      <LoadingState />
    );
  }
  if (gallery.data.length === 0) {
    return <EmptyState title="עדיין אין עבודות בגלריה" />;
  }

  return (
    <>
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
      {openPhoto ? <PhotoLightbox attachmentId={openPhoto} onClose={() => setOpenPhoto(null)} /> : null}
    </>
  );
}
