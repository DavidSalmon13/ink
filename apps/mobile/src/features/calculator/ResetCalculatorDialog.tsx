import { Text } from '@/theme';
import { Button, Modal } from '@/ui';

export interface ResetCalculatorDialogProps {
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * "לאפס את המחשבון?" confirm (AC8) with "ביטול" / "איפוס" (destructive). Built on the `src/ui` Modal, not
 * `Alert` (which no-ops on web), like `DeleteClientDialog`. No mockup — recorded as a deviation.
 */
export function ResetCalculatorDialog({ onConfirm, onCancel }: ResetCalculatorDialogProps) {
  return (
    <Modal
      visible
      title="לאפס את המחשבון?"
      onClose={onCancel}
      footer={[
        <Button key="cancel" variant="secondary" block label="ביטול" onPress={onCancel} />,
        <Button key="reset" variant="destructive" block label="איפוס" onPress={onConfirm} />,
      ]}
    >
      <Text>כל הקעקועים והאפשרויות יימחקו.</Text>
    </Modal>
  );
}
