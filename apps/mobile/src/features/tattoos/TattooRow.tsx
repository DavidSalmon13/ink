import type { ReactNode } from 'react';
import { Image, Pressable, View } from 'react-native';

import type { Tattoo } from '@/api/tattoos';
import { Num, Text, useTheme } from '@/theme';
import { Button, Card, formatDayDate, Icon, IconButton, StatusDot } from '@/ui';

import { useTattooPhotoUrl } from './useTattooPhoto';

/** The 76px thumbnail from the mockup: the photo when there is one, otherwise the dashed empty placeholder. */
const THUMB_SIZE = 76;

export interface TattooRowProps {
  tattoo: Tattoo;
  /** Pick a photo for a tattoo that has none (the "העלאת תמונה" affordance). Wired by the photo-upload slice. */
  onUploadPhoto?: (tattoo: Tattoo) => void;
  /** Replace or remove the existing photo (pressing a filled thumbnail); the parent owns the options menu. */
  onEditPhoto?: (tattoo: Tattoo) => void;
  /** Delete this (manual only) tattoo; the list owns the confirm + mutation. Absent ⇒ no trash button. */
  onDelete?: (tattoo: Tattoo) => void;
}

/**
 * One tattoo on the client card's Tattoos tab (tattoos-tab AC1), built to the `ClientCard.html` `.card.tat`
 * row: a 76px photo (or dashed empty placeholder), the `description` title, a muted `bodyPlacement · date ·
 * duration` meta line, and a status/upload row — `בוצע · מופיע בגלריה` when a photo is attached (AC2), the
 * "העלאת תמונה" affordance when not. A manual tattoo (no appointment) carries a trailing delete button (AC8).
 *
 * The meta date is shown only when `completedAt` is set — i.e. for manual tattoos. Appointment-linked tattoos
 * carry no date in the API payload (their effective date is server-side ordering only), so the date segment is
 * omitted for them; recorded as a design-fidelity deviation in the spec Changelog.
 */
export function TattooRow({ tattoo, onUploadPhoto, onEditPhoto, onDelete }: TattooRowProps) {
  const t = useTheme();
  const hasPhoto = tattoo.photoAttachmentId != null;
  const isManual = tattoo.appointmentId == null;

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

  return (
    <Card
      style={{ flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md, padding: t.spacing.md }}
    >
      <TattooThumb
        attachmentId={tattoo.photoAttachmentId}
        label={tattoo.description}
        onPress={onEditPhoto ? () => onEditPhoto(tattoo) : undefined}
      />
      <View style={{ flex: 1, gap: t.spacing.xxs }}>
        <Text variant="headline" numberOfLines={1}>
          {tattoo.description}
        </Text>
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
      {isManual && onDelete ? (
        <IconButton
          icon="trash"
          accessibilityLabel={`מחיקת קעקוע: ${tattoo.description}`}
          onPress={() => onDelete(tattoo)}
        />
      ) : null}
    </Card>
  );
}

/** The row's leading 76px square: the photo once its presigned URL resolves, else the dashed empty placeholder. */
function TattooThumb({
  attachmentId,
  label,
  onPress,
}: {
  attachmentId: string | null;
  label: string;
  onPress?: () => void;
}) {
  const t = useTheme();
  const photo = useTattooPhotoUrl(attachmentId);
  const box = {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: t.radii.sm,
    overflow: 'hidden' as const,
    backgroundColor: t.colors.surfaceAlt,
  };

  if (attachmentId != null) {
    const content = photo.data ? (
      <Image
        source={{ uri: photo.data }}
        style={{ width: THUMB_SIZE, height: THUMB_SIZE }}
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
