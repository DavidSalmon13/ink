import type { ReactNode } from 'react';
import { Image, Pressable, View, type ViewStyle } from 'react-native';

import type { Tattoo } from '@/api/tattoos';
import { Num, Text, useTheme } from '@/theme';
import { Button, Card, formatDayDate, Icon, IconButton, StatusDot } from '@/ui';

import { useTattooPhotoUrl } from './useTattooPhoto';

/** The 76px thumbnail from `ClientCard.html`'s `.card.tat` row (iPhone / list layout). */
const THUMB_SIZE = 76;
/** iPad `.tgrid` cell thumbnail: full-width, 150px tall (ClientCard.ipad.html `.tgrid .thumb.photo`). */
const GRID_THUMB_HEIGHT = 150;

export interface TattooRowProps {
  tattoo: Tattoo;
  /**
   * `'row'` — the iPhone `.card.tat` row (thumbnail start, content beside it). `'grid'` — the iPad
   * `.tgrid` cell (thumbnail on top, content below). Defaults to `'row'`.
   */
  layout?: 'row' | 'grid';
  /** Pick a photo for a tattoo that has none (the "העלאת תמונה" affordance). Wired by the photo-upload slice. */
  onUploadPhoto?: (tattoo: Tattoo) => void;
  /** Replace or remove the existing photo (pressing a filled thumbnail); the parent owns the options menu. */
  onEditPhoto?: (tattoo: Tattoo) => void;
  /** Delete this (manual only) tattoo; the list owns the confirm + mutation. Absent ⇒ no trash button. */
  onDelete?: (tattoo: Tattoo) => void;
}

/**
 * One tattoo on the client card's Tattoos tab (tattoos-tab AC1). On iPhone it is the `ClientCard.html`
 * `.card.tat` row — a 76px photo (or dashed empty placeholder) at the start, the `description` title, a
 * muted `bodyPlacement · date · duration` meta line, and a status/upload row (`בוצע · מופיע בגלריה` when a
 * photo is attached (AC2), the "העלאת תמונה" affordance when not). On iPad (`layout="grid"`) it is the
 * `ClientCard.ipad.html` `.tgrid` cell: the same content laid out vertically with a full-width 150px
 * thumbnail on top. A manual tattoo (no appointment) carries a trailing delete button (AC8).
 *
 * The meta date is shown only when `completedAt` is set — i.e. for manual tattoos. Appointment-linked tattoos
 * carry no date in the API payload (their effective date is server-side ordering only), so the date segment is
 * omitted for them; recorded as a design-fidelity deviation in the spec Changelog.
 */
export function TattooRow({ tattoo, layout = 'row', onUploadPhoto, onEditPhoto, onDelete }: TattooRowProps) {
  const t = useTheme();
  const hasPhoto = tattoo.photoAttachmentId != null;
  const isManual = tattoo.appointmentId == null;
  const grid = layout === 'grid';

  // bodyPlacement · date · duration — each segment present only when its datum is (AC1, AC7).
  const segments: ReactNode[] = [];
  if (tattoo.bodyPlacement) segments.push(tattoo.bodyPlacement);
  if (tattoo.completedAt) segments.push(formatDayDate(tattoo.completedAt));
  if (tattoo.actualMinutes != null) {
    segments.push(
      <>
        <Num variant="callout" color="textMuted">
          {tattoo.actualMinutes}
        </Num>{' '}
        דק׳
      </>,
    );
  }

  const deleteButton =
    isManual && onDelete ? (
      <IconButton
        icon="trash"
        accessibilityLabel={`מחיקת קעקוע: ${tattoo.description}`}
        onPress={() => onDelete(tattoo)}
      />
    ) : null;

  return (
    <Card
      style={
        grid
          ? { flexDirection: 'column', alignItems: 'stretch', gap: t.spacing.sm, padding: t.spacing.md }
          : { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md, padding: t.spacing.md }
      }
    >
      <TattooThumb
        attachmentId={tattoo.photoAttachmentId}
        label={tattoo.description}
        grid={grid}
        onPress={onEditPhoto ? () => onEditPhoto(tattoo) : undefined}
      />
      <View style={{ flex: grid ? undefined : 1, gap: t.spacing.xxs }}>
        {/* In the grid cell the delete button rides in the title line; in the row it trails the card. */}
        {grid && deleteButton ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs }}>
            <Text variant="headline" numberOfLines={1} style={{ flex: 1 }}>
              {tattoo.description}
            </Text>
            {deleteButton}
          </View>
        ) : (
          <Text variant="headline" numberOfLines={1}>
            {tattoo.description}
          </Text>
        )}
        {segments.length > 0 ? (
          <Text variant="callout" color="textMuted" numberOfLines={1}>
            {segments.map((segment, i) => (
              <Text key={i} variant="callout" color="textMuted">
                {i > 0 ? ' · ' : ''}
                {segment}
              </Text>
            ))}
          </Text>
        ) : null}
        {hasPhoto ? (
          <StatusDot status="available" label="בוצע · מופיע בגלריה" />
        ) : (
          <Button
            small
            variant="secondary"
            icon="plus"
            label="העלאת תמונה"
            onPress={() => onUploadPhoto?.(tattoo)}
            style={{ alignSelf: 'flex-start' }}
          />
        )}
      </View>
      {!grid && deleteButton ? deleteButton : null}
    </Card>
  );
}

/**
 * The row's leading thumbnail — 76px square in the list, full-width × 150px in the iPad grid cell: the photo
 * once its presigned URL resolves, else the dashed empty placeholder (`.thumb.photo.empty`).
 */
function TattooThumb({
  attachmentId,
  label,
  grid,
  onPress,
}: {
  attachmentId: string | null;
  label: string;
  grid: boolean;
  onPress?: () => void;
}) {
  const t = useTheme();
  const photo = useTattooPhotoUrl(attachmentId);
  const box: ViewStyle = {
    width: grid ? '100%' : THUMB_SIZE,
    height: grid ? GRID_THUMB_HEIGHT : THUMB_SIZE,
    borderRadius: t.radii.sm,
    overflow: 'hidden',
    backgroundColor: t.colors.surfaceAlt,
  };

  if (attachmentId != null) {
    const content = photo.data ? (
      <Image
        source={{ uri: photo.data }}
        style={{ width: '100%', height: '100%' }}
        accessibilityIgnoresInvertColors
        accessibilityLabel={`תמונת קעקוע: ${label}`}
      />
    ) : (
      <View style={box} />
    );
    return onPress ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`החלפת תמונה: ${label}`}
        onPress={onPress}
        style={box}
      >
        {content}
      </Pressable>
    ) : (
      <View style={box}>{content}</View>
    );
  }

  // No photo: the dashed empty placeholder (`.thumb.photo.empty`). No camera glyph in the icon set — `plus`
  // stands in for "add a photo"; recorded as a design-fidelity deviation in the spec Changelog.
  return (
    <View
      style={[
        box,
        {
          backgroundColor: 'transparent',
          borderWidth: t.borderWidth.strong,
          borderStyle: 'dashed',
          borderColor: t.colors.borderStrong,
          alignItems: 'center',
          justifyContent: 'center',
        },
      ]}
    >
      <Icon name="plus" size={26} color="textMuted" />
    </View>
  );
}
