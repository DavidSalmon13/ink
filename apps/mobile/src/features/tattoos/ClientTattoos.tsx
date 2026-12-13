import { useState } from 'react';
import { View } from 'react-native';

import type { Tattoo } from '@/api/tattoos';
import { Text, useTheme } from '@/theme';
import { Button, EmptyState, ErrorState, LoadingState, Modal } from '@/ui';

import { TattooFormModal } from './TattooFormModal';
import { TattooRow } from './TattooRow';
import { useClientTattoos, useDeleteTattoo } from './useClientTattoos';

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
export function ClientTattoos({ clientId }: ClientTattoosProps) {
  const t = useTheme();
  const tattoos = useClientTattoos(clientId);
  const remove = useDeleteTattoo();
  const [pending, setPending] = useState<Tattoo | null>(null);
  const [adding, setAdding] = useState(false);

  const confirmDelete = async () => {
    if (!pending) return;
    try {
      await remove.mutateAsync({ id: pending.id, clientId });
      setPending(null);
    } catch {
      // Delete failed (the hook toasted); keep the dialog open so Aya can retry.
    }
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
      ) : (
        tattoos.data.map((tattoo) => (
          <TattooRow key={tattoo.id} tattoo={tattoo} onDelete={setPending} />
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
      {adding ? <TattooFormModal clientId={clientId} onClose={() => setAdding(false)} /> : null}
    </View>
  );
}
