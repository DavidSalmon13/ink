# Tattoo Photo

> Epic: ../../epic.md
> Status: in-progress
> Branch: feat/completed-tattoos/tattoo-photo
> Covers: PUT /tattoos/{id}/photo, DELETE /tattoos/{id}/photo

## Overview

The second slice of the Completed Tattoos & Gallery epic: it lets Aya attach, replace and remove exactly
one photo per tattoo. The backend `tattoo-api` slice already carries the nullable `photo_attachment_id`
column and preserves it across appointment re-saves, but nothing sets it — the public `PUT /tattoos/{id}`
writes only manual tattoos, while the primary photographed case is the *appointment-linked* tattoo that is
server-owned there. This spec adds a photo sub-resource that works for both.

Upload is already solved by the done `foundation/api-conventions` spec: the client records an attachment
(`PUT /attachments/{id}`, `kind = tattoo_photo`) and PUTs the bytes to the presigned R2 URL it returns.
This spec reuses that flow untouched and adds only the link between a tattoo and its uploaded attachment:

- **`PUT /tattoos/{id}/photo`** attaches an already-uploaded `tattoo_photo` attachment, swapping (and
  soft-deleting) any photo the tattoo already had.
- **`DELETE /tattoos/{id}/photo`** removes the photo and soft-deletes its attachment.

One photo per tattoo is the invariant the automatic gallery (`work-gallery`) depends on. The operation is
idempotent and last-write-wins — fitting a single artist on a few devices; no optimistic-concurrency
version is required.

Boundaries drawn deliberately:
- **Upload stays in api-conventions.** This spec never changes the `/attachments` endpoints or
  `StorageService`; it consumes them. Displaying a photo uses the existing `GET /attachments/{id}/download-url`.
- **Screens are tattoos-tab / work-gallery.** This spec ships API + a typed mobile client only; no UI,
  no image picker.
- **Shared package, coordinated touch.** The new endpoints live in the `tattoo` package and
  `apps/mobile/src/api/tattoos.ts`, both owned by `tattoo-api`. This is a deliberate extension recorded in
  references.md, not a fork — `tattoo-api` explicitly deferred photos to this slice.

## Goals & User Stories

- As Aya, I can attach a photo to a completed tattoo — whether it came from an appointment or I entered it
  by hand — so my finished work has a picture.
- As Aya, replacing a photo swaps the image cleanly; the old one doesn't linger.
- As Aya, I can remove a photo I no longer want.
- As the developer of work-gallery, every tattoo holds at most one photo and each photo belongs to one
  tattoo, so "each photo shown exactly once" holds without deduping.

## Acceptance Criteria

1. AC1: `PUT /tattoos/{id}/photo` with body `{ "attachmentId": <uuid> }` sets the tattoo's
   `photo_attachment_id` and returns the updated `TattooView` (with `photoAttachmentId` populated and the
   computed `done` flag). It succeeds for both appointment-linked and manual tattoos. A missing or
   soft-deleted tattoo id returns 404 `not_found`.
2. AC2: The referenced attachment must be live and have `kind = 'tattoo_photo'`. An unknown or soft-deleted
   attachment returns 404 `not_found`; a live attachment of the wrong kind returns 400 `validation_failed`
   with `details.fields.attachmentId` (the app's `validation_failed` convention — 400 with `details.fields`).
3. AC3: Attaching when the tattoo already has a *different* photo soft-deletes the previous attachment
   (replace/swap) before setting the new one. Attaching the attachment the tattoo already carries is a
   no-op that returns 200 with the unchanged record (idempotent).
4. AC4: An attachment may back at most one tattoo. Attaching an attachment that is already the live photo
   of another live tattoo returns 409 `conflict` and changes nothing — preserving the gallery's
   each-photo-once invariant.
5. AC5: `DELETE /tattoos/{id}/photo` clears `photo_attachment_id` and soft-deletes the photo attachment,
   returning 204. It is idempotent: removing when there is no photo, or repeating the call, returns 204 and
   changes nothing. A missing or soft-deleted tattoo id returns 404 `not_found`.
6. AC6: Soft-deleting a tattoo also soft-deletes its photo attachment — directly via `DELETE /tattoos/{id}`
   and via the appointment-delete cascade (`softDeleteForAppointment`) — so no deleted tattoo leaves a
   dangling live attachment. (A coordinated edit to the `tattoo-api`-owned delete paths; see references.md.)
7. AC7: A photo attached to an appointment-linked tattoo survives re-saving its appointment — the
   `tattoo-api` reconcile already preserves `photo_attachment_id`; this spec adds a regression test proving
   it for a photographed tattoo.
8. AC8: Both endpoints require a valid `Authorization: Bearer` session and return 401 `unauthorized`
   without one; every error uses the shared `{"error": {"code","message","details"?}}` envelope.
9. AC9: `apps/mobile/src/api/tattoos.ts` gains typed helpers over the existing `ApiClient`:
   `attachTattooPhoto(id, attachmentId)` (PUT, returns `Tattoo`), `removeTattooPhoto(id)` (DELETE), and
   `uploadAndAttachTattooPhoto(tattooId, attachmentId, meta, body)` that reuses
   `attachments.ts#uploadAttachment` then attaches. Displaying a photo reuses `attachments.ts#getDownloadUrl`.
10. AC10: `./gradlew build` passes, including Testcontainers integration tests (Postgres) covering
    AC1–AC8. Mobile `npm run typecheck`, `npm run lint`, and `npm test` pass. CI is green.

## Technical Approach

Add a photo sub-resource to the existing `tattoo` package; reuse `common/` and the `attachment` package
without modifying the latter.

- **Controller** (`tattoo/TattooController.java`): add `@PutMapping("/{id}/photo")` and
  `@DeleteMapping("/{id}/photo")`. A small `PhotoInput(@NotNull UUID attachmentId)` record for PUT. PUT
  returns `TattooView`; DELETE is `@ResponseStatus(NO_CONTENT)`. Bearer-guarded by the global filter like
  the rest of the controller; errors flow through `GlobalExceptionHandler`.
- **Service** (`tattoo/TattooService.java`):
  - `attachPhoto(UUID tattooId, UUID attachmentId)`: load the live tattoo (`findLiveById`, else
    `ApiException.NotFound`); if `attachmentId` equals the current `photo_attachment_id`, return `view(t)`
    (idempotent). Validate the attachment via the attachment repository/`VersionedWrites` — live + `kind =
    'tattoo_photo'` (404 / 422). Guard single-use: a native query against `tattoo` for another live row
    whose `photo_attachment_id = :attachmentId` → 409 `conflict`. Soft-delete the old attachment if present
    (`writes.softDelete(Attachment.class, oldId)`), set the new id on the entity, flush, return `view(t)`.
  - `removePhoto(UUID tattooId)`: load live tattoo (404 if gone); if it has a photo, soft-delete that
    attachment and null the field; flush. Idempotent.
  - Cascade (AC6): in the existing `delete(UUID)` and `softDeleteForAppointment(UUID)`, soft-delete each
    affected tattoo's `photo_attachment_id` when non-null. These are `tattoo-api`-owned methods in the same
    package — a coordinated edit, recorded in references.md.
  - Reuse `VersionedWrites.softDelete` for attachment soft-deletes; read the attachment's `kind`/liveness
    via `AttachmentRepository` (`attachment` package, `public class Attachment` + public getters already
    exist) or a native query, mirroring the cross-package read pattern already used in this service.
- **Concurrency:** no version param. Setting/clearing the field mutates the managed entity inside the
  transaction; JPA `@Version` and the server-set `updated_at` bump on flush, so other devices observe the
  change on next read (online-first; no delta sync).
- **Mobile** (`apps/mobile/src/api/tattoos.ts`): add `attachTattooPhoto`, `removeTattooPhoto`, and the
  convenience `uploadAndAttachTattooPhoto` that calls `attachments.ts#uploadAttachment` then
  `attachTattooPhoto`. No new display helper — `attachments.ts#getDownloadUrl` already serves photos.

## Out of Scope

- The `/attachments` endpoints, `StorageService`, presigning, MIME/size validation — owned by
  `foundation/api-conventions`, reused unchanged.
- The client-card Tattoos tab, the image picker, and the gallery grid screen (`tattoos-tab`,
  `work-gallery`).
- The gallery query "completed tattoos with a photo, each once" (`work-gallery`).
- Multiple photos per tattoo and healing-progress photos (explicitly out per the roadmap).
- Hard-deleting R2 bytes: soft-deleting an attachment leaves its bytes in the bucket; a storage
  reclamation sweep is a future concern, not this slice.
- Garbage-collecting an orphan attachment left when an upload succeeds but the attach call never arrives
  (same acceptable orphan the attachment flow already permits).

## Standards Applied

- [global/git-workflow](../../../../../../standards/global/git-workflow.md) — branch off main per spec,
  conventional commits scoped to the epic, PR via the pr skill.

## Changelog

| Date | Author | Type | Change | Ref |
|---|---|---|---|---|
| 2026-12-10 | David Schwartzman | created | Initial shaping | — |
| 2026-12-10 | David Schwartzman | corrected | AC2 wrong-kind attachment: 422 → 400 `validation_failed` (`details.fields.attachmentId`), matching the app's `validation_failed` convention | T1 |
