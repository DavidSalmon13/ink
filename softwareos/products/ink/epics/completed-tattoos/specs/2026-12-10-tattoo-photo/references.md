# References for Tattoo Photo

## Related Specs

- **[Related]** [../2026-12-10-tattoo-api/spec.md](../2026-12-10-tattoo-api/spec.md) — this spec adds the
  `/photo` sub-resource inside the shared `tattoo` package and extends `apps/mobile/src/api/tattoos.ts`, and
  makes a coordinated edit to that spec's `TattooService.delete` / `softDeleteForAppointment` for the photo
  cascade. Kept separate because the epic tech plan pre-planned `tattoo-photo` as its own slice and
  `tattoo-api` explicitly deferred photos ("Photos are the tattoo-photo slice").
- **[Related]** [../../../foundation/specs/2026-11-17-api-conventions/spec.md](../../../foundation/specs/2026-11-17-api-conventions/spec.md)
  — reuses the presigned-R2 `/attachments` flow (`PUT /attachments/{id}`, `GET /attachments/{id}/download-url`,
  `StorageService`, `apps/mobile/src/api/attachments.ts`) and soft-deletes attachments through
  `VersionedWrites`. Kept separate because this spec consumes those surfaces unchanged — it owns no
  `attachment` path.

## Upstream Meeting

- None.

## Similar Implementations

### Attachment flow (foundation/api-conventions)

- **Location:** `apps/api/src/main/java/app/ink/api/attachment/` (`AttachmentController.java`,
  `StorageService.java`, `Attachment.java`, `AttachmentRepository.java`) and
  `apps/mobile/src/api/attachments.ts`.
- **Relevance:** the entire upload/download/presign path this spec builds on. `kind` already accepts
  `tattoo_photo`; `uploadAttachment` and `getDownloadUrl` are the client entry points.
- **Key patterns:** `VersionedWrites.softDelete(Attachment.class, id)` for removing a photo; presigned PUT
  is the upload credential (no auth header on the bytes PUT).

### Tattoo resource (completed-tattoos/tattoo-api)

- **Location:** `apps/api/src/main/java/app/ink/api/tattoo/` and `apps/mobile/src/api/tattoos.ts`.
- **Relevance:** the package and client this spec extends. `TattooView` already returns `photoAttachmentId`;
  `TattooService.view` is reused; the reconcile in `syncForAppointment` already preserves the photo across
  appointment re-saves (AC7 regression).
- **Key patterns:** `findLiveById`, `view(Tattoo)`, cross-package reads via native `EntityManager` query,
  `writes.softDelete(...)`.
