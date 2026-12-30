package app.ink.api.gallery;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * The work gallery (work-gallery): {@code GET /gallery} returns every live, completed tattoo that has a photo,
 * each photo exactly once, newest first (AC1–AC2). Read-only — no writes, no upload flow of its own.
 * Bearer-guarded by the global security filter like every non-public route, so it answers a JSON 401
 * {@code unauthorized} without a valid token (AC3); the logic lives in {@link GalleryService} and errors flow
 * through the shared {@code GlobalExceptionHandler}.
 */
@RestController
@RequestMapping("/gallery")
class GalleryController {

	private final GalleryService service;

	GalleryController(GalleryService service) {
		this.service = service;
	}

	@GetMapping
	List<GalleryItem> list() {
		return service.list();
	}

}
