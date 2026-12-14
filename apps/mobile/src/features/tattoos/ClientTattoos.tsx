import * as Crypto from 'expo-crypto';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

import type { Tattoo } from '@/api/tattoos';
import { Text, useTheme } from '@/theme';
import { Button, EmptyState, ErrorState, LoadingState, Modal, useToast } from '@/ui';

import { pickTattooPhoto } from './pickTattooPhoto';
import { TattooFormModal } from './TattooFormModal';
import { TattooRow } from './TattooRow';
import { useClientTattoos, useDeleteTattoo } from './useClientTattoos';
import {
  PHOTO_PERMISSION_MESSAGE,
  useAttachTattooPhoto,
  useRemoveTattooPhoto,
} from './useTattooPhoto';

export interface ClientTattoosProps {
  clientId: string;
}

/**
 * The client card's "קעקועים" tab (tattoos-tab AC1): the client's visible tattoos newest-first, with the shared
 * loading / error(retry) / empty states (AC3), an add-historical-tattoo affordance (AC4), and delete-with-confirm
 * for manual tattoos (AC8). The list, empty state, add button and delete dialog have no mockup, so they are built
 * from `src/ui` components and theme tokens only (recorded deviation). Photo upload/replace/remove is wired by the
 * photo-upload slice; here the row's "העלאת תמונה" affordance renders but its handler is attached later.
 */
/** iPad widths and up lay the tattoos out as the `.tgrid` grid; below this they stack (matches the 768 breakpoint
 * the calculator / calendar / clients screens use). */
const WIDE_MIN_WIDTH = 768;
/** Columns in the iPad `.tgrid` tattoo grid (ClientCard.ipad.html). */
const GRID_COLUMNS = 3;

export function ClientTattoos({ clientId }: ClientTattoosProps) {
  const t = useTheme();
  const toast = useToast();
  const tattoos = useClientTattoos(clientId);
  const remove = useDeleteTattoo();
  const attachPhoto = useAttachTattooPhoto();
  const removePhoto = useRemoveTattooPhoto();
  const [pending, setPending] = useState<Tattoo | null>(null);
  const [photoMenu, setPhotoMenu] = useState<Tattoo | null>(null);
  const [adding, setAdding] = useState(false);

  // iPad lays the list out as a 3-column `.tgrid`; iPhone keeps the single-column stack (AC1, AC9).
  const { width } = useWindowDimensions();
  const grid = width >= WIDE_MIN_WIDTH;
  const [gridWidth, setGridWidth] = useState(0);
  const cellWidth =
    gridWidth > 0 ? (gridWidth - t.spacing.md * (GRID_COLUMNS - 1)) / GRID_COLUMNS : undefined;

  const confirmDelete = async () => {
    if (!pending) return;
    try {
      await remove.mutateAsync({ id: pending.id, clientId });
      setPending(null);
    } catch {
      // Delete failed (the hook toasted); keep the dialog open so Aya can retry.
    }
  };

  // Pick an image and attach it — used both for a photo-less tattoo and to replace an existing photo (AC6).
  const uploadPhoto = async (tattoo: Tattoo) => {
    const outcome = await pickTattooPhoto();
    if (outcome.status === 'denied') {
      toast.show(PHOTO_PERMISSION_MESSAGE, { kind: 'error' });
      return;
    }
    if (outcome.status !== 'picked') return;
    const { mimeType, sizeBytes, width, height, body } = outcome.photo;
    attachPhoto.mutate({
      tattooId: tattoo.id,
      clientId,
      attachmentId: Crypto.randomUUID(),
      meta: { mimeType, sizeBytes, width, height },
      body,
    });
  };

  // The photo options for a tattoo that already has one (no mockup): replace it, or remove it (AC6).
  const replacePhoto = (tattoo: Tattoo) => {
    setPhotoMenu(null);
    void uploadPhoto(tattoo);
  };
  const removeExistingPhoto = (tattoo: Tattoo) => {
    setPhotoMenu(null);
    removePhoto.mutate({ tattooId: tattoo.id, clientId });
  };

  if (tattoos.data === undefined) {
    return tattoos.isError ? (
      <ErrorState title="לא הצלחנו לטעון את הקעקועים" onRetry={() => void tattoos.refetch()} />
    ) : (
      <LoadingState />
    );
  }

  return (
    <View style={{ gap: t.spacing.sm }}>
      {tattoos.data.length === 0 ? (
        <EmptyState title="עדיין אין קעקועים" />
      ) : grid ? (
        <View
          onLayout={(e) => setGridWidth(e.nativeEvent.layout.width)}
          style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.md }}
        >
          {tattoos.data.map((tattoo) => (
            <View key={tattoo.id} style={{ width: cellWidth }}>
              <TattooRow
                tattoo={tattoo}
                layout="grid"
                onUploadPhoto={(tt) => void uploadPhoto(tt)}
                onEditPhoto={setPhotoMenu}
                onDelete={setPending}
              />
            </View>
          ))}
        </View>
      ) : (
        tattoos.data.map((tattoo) => (
          <TattooRow
            key={tattoo.id}
            tattoo={tattoo}
            onUploadPhoto={(tt) => void uploadPhoto(tt)}
            onEditPhoto={setPhotoMenu}
            onDelete={setPending}
          />
        ))
      )}
      <Button
        variant="secondary"
        block
        icon="plus"
        label="הוספת קעקוע"
        onPress={() => setAdding(true)}
      />
      {pending ? (
        <Modal
          visible
          title="מחיקת קעקוע"
          onClose={() => setPending(null)}
          footer={[
            <Button key="cancel" variant="secondary" block label="ביטול" onPress={() => setPending(null)} />,
            <Button
              key="delete"
              variant="destructive"
              block
              label="מחיקה"
              loading={remove.isPending}
              onPress={() => void confirmDelete()}
            />,
          ]}
        >
          <Text>{`הקעקוע "${pending.description}" יוסר מהרשימה.`}</Text>
        </Modal>
      ) : null}
      {photoMenu ? (
        <Modal
          visible
          title="תמונת הקעקוע"
          onClose={() => setPhotoMenu(null)}
          footer={[
            <Button
              key="replace"
              variant="secondary"
              block
              label="החלפת תמונה"
              onPress={() => replacePhoto(photoMenu)}
            />,
            <Button
              key="remove"
              variant="destructive"
              block
              label="הסרת תמונה"
              loading={removePhoto.isPending}
              onPress={() => removeExistingPhoto(photoMenu)}
            />,
          ]}
        >
          <Text>{`אפשר להחליף את התמונה של "${photoMenu.description}" או להסיר אותה.`}</Text>
        </Modal>
      ) : null}
      {adding ? <TattooFormModal clientId={clientId} onClose={() => setAdding(false)} /> : null}
    </View>
  );
}
