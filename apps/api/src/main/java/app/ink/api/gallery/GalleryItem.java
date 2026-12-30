package app.ink.api.gallery;

import java.time.Instant;
import java.util.UUID;

/**
 * One gallery entry (work-gallery AC2): a live, completed tattoo that has a photo. Carries just enough to render
 * the grid cell and resolve its photo — {@code tattooId}, {@code clientId}, the photo {@code attachmentId}, and
 * the effective {@code completedAt} (the linked appointment's end, or the manual {@code completed_at}). No
 * monetary field: the gallery never shows a price (epic invariant).
 */
record GalleryItem(UUID tattooId, UUID clientId, UUID attachmentId, Instant completedAt) {
}
