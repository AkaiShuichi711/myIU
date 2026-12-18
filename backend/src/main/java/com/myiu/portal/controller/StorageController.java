package com.myiu.portal.controller;

import com.myiu.portal.dto.ApiResponse;
import com.myiu.portal.entity.StoredFile;
import com.myiu.portal.repository.UserRepository;
import com.myiu.portal.service.StorageService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

import java.io.InputStream;
import java.util.Optional;
import java.util.UUID;

@RestController
@RequestMapping("/api/storage")
@RequiredArgsConstructor
public class StorageController {

    private final StorageService storageService;
    private final UserRepository userRepository;

    private static final long MAX_BYTES = 10 * 1024 * 1024; // 10 MB

    /** Upload a file and return its public URL */
    @PostMapping("/upload")
    public ResponseEntity<ApiResponse<String>> upload(
            @RequestParam("file") MultipartFile file,
            @AuthenticationPrincipal UserDetails principal) throws Exception {

        if (file.isEmpty()) {
            return ResponseEntity.badRequest().body(ApiResponse.error("File is empty"));
        }
        if (file.getSize() > MAX_BYTES) {
            return ResponseEntity.badRequest().body(ApiResponse.error("File exceeds 10 MB limit"));
        }

        UUID userId = userRepository.findByEmail(principal.getUsername()).orElseThrow().getId();
        StoredFile stored = storageService.store(file, userId);
        String url = storageService.getUrl(stored.getId());
        return ResponseEntity.ok(ApiResponse.ok(url));
    }

    @GetMapping("/files/{filename:.+}")
    public ResponseEntity<StreamingResponseBody> serve(@PathVariable String filename) throws Exception {
        Optional<StorageService.StoredObject> object = storageService.open(filename);
        if (object.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        StorageService.StoredObject stored = object.get();
        boolean inlineImage = isSafeInlineImage(filename);
        MediaType contentType = inlineImage
                ? imageMediaType(filename)
                : MediaType.APPLICATION_OCTET_STREAM;
        StreamingResponseBody body = output -> {
            try (InputStream input = stored.inputStream()) {
                input.transferTo(output);
            }
        };
        return ResponseEntity.ok()
                .contentType(contentType)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        (inlineImage ? "inline" : "attachment") + "; filename=\"" + filename + "\"")
                .header("X-Content-Type-Options", "nosniff")
                .body(body);
    }

    private static boolean isSafeInlineImage(String filename) {
        String lower = filename.toLowerCase(java.util.Locale.ROOT);
        return lower.endsWith(".png") || lower.endsWith(".jpg") || lower.endsWith(".jpeg")
                || lower.endsWith(".gif") || lower.endsWith(".webp") || lower.endsWith(".avif")
                || lower.endsWith(".bmp") || lower.endsWith(".ico");
    }

    private static MediaType imageMediaType(String filename) {
        String lower = filename.toLowerCase(java.util.Locale.ROOT);
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return MediaType.IMAGE_JPEG;
        if (lower.endsWith(".gif")) return MediaType.IMAGE_GIF;
        if (lower.endsWith(".webp")) return MediaType.parseMediaType("image/webp");
        if (lower.endsWith(".avif")) return MediaType.parseMediaType("image/avif");
        if (lower.endsWith(".bmp")) return MediaType.parseMediaType("image/bmp");
        if (lower.endsWith(".ico")) return MediaType.parseMediaType("image/x-icon");
        return MediaType.IMAGE_PNG;
    }
}
