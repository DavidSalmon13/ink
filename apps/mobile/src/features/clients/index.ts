export {
  clientListKey,
  clientsKey,
  conflictCurrent,
  CONFLICT_MESSAGE,
  OFFLINE_SAVE_MESSAGE,
  useClients,
  useSaveClient,
  type SaveClientVars,
} from './useClients';
export { ClientsList, SEARCH_DEBOUNCE_MS, tattooCountLabel, WIDE_MIN_WIDTH, type ClientsListProps } from './ClientsList';
export { ClientFormModal, type ClientFormModalProps } from './ClientFormModal';
export { ClientPicker, type ClientPickerProps } from './ClientPicker';
export {
  CLIENT_DELETED_MESSAGE,
  clientDetailKey,
  clientSummaryKey,
  DELETE_FAILED_MESSAGE,
  isNotFound,
  OFFLINE_DELETE_MESSAGE,
  useClient,
  useClientSummary,
  useDeleteClient,
} from './card/useClientCard';
export { ClientCard, type ClientCardProps } from './card/ClientCard';
export { ContactSheet, instagramUrl, LINK_FAILED_MESSAGE, telUrl, useOpenLink, whatsAppUrl } from './card/ContactSheet';
export { DeleteClientDialog, MoreActionsSheet } from './card/DeleteClientDialog';
export { CONSENT_LABEL, ConsentRow, type ConsentRowProps } from './card/ConsentRow';
export {
  CONSENT_FAILED_MESSAGE,
  CONSENT_UPDATED_MESSAGE,
  OFFLINE_CONSENT_MESSAGE,
  useChangeConsent,
} from './card/useConsent';
