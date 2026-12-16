import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { useTheme } from '@/theme';

import { GalleryCell } from './GalleryCell';
import { useGallery } from './useGallery';

/** iPhone lays the gallery out as the `SketchLibrary.html` 3-column square grid. */
const GRID_COLUMNS = 3;
/** iPad widens it — the `tattoos-tab` iPad-grid breakpoint (768). No gallery mockup: column count recorded as a
 *  design-fidelity deviation in the spec Changelog. */
const WIDE_MIN_WIDTH = 768;
const GRID_COLUMNS_WIDE = 5;

/**
 * The work gallery grid (work-gallery AC5, AC6): a responsive grid of square photo thumbnails — 3 columns on
 * iPhone (the `SketchLibrary.html` `.grid` / `.thumb.sq` analog, `md`-token gaps), 5 on iPad at the `tattoos-tab`
 * breakpoint. Items arrive newest-first from `useGallery`; each cell resolves its own photo. No prices anywhere
 * (epic invariant). Loading / error / empty states and the full-screen viewer are added by the lightbox slice.
 */
export function GalleryGrid() {
  const t = useTheme();
  const gallery = useGallery();

  const { width } = useWindowDimensions();
  const columns = width >= WIDE_MIN_WIDTH ? GRID_COLUMNS_WIDE : GRID_COLUMNS;
  const [gridWidth, setGridWidth] = useState(0);
  const cellWidth =
    gridWidth > 0 ? (gridWidth - t.spacing.md * (columns - 1)) / columns : undefined;

  // The loading / error / empty states ladder is added by the lightbox slice (T6).
  const items = gallery.data ?? [];

  return (
    <View
      onLayout={(e) => setGridWidth(e.nativeEvent.layout.width)}
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.md }}
    >
      {items.map((item) => (
        <View key={item.tattooId} style={{ width: cellWidth }}>
          <GalleryCell attachmentId={item.attachmentId} />
        </View>
      ))}
    </View>
  );
}
