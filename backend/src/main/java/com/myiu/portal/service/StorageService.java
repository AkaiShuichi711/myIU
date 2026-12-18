package com.myiu.portal.service;

import com.myiu.portal.entity.StoredFile;
import com.myiu.portal.repository.StoredFileRepository;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import software.amazon.awssdk.core.ResponseInputStream;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.model.S3Exception;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.*;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
@Slf4j
public class StorageService {

    @Value("${app.storage.upload-dir:./uploads}")
    private String storageDir;

    @Value("${app.storage.base-url:http://localhost:8080}")
    private String baseUrl;

    @Value("${app.storage.provider:local}")
    private String storageProvider;

    @Value("${app.storage.s3.bucket:}")
    private String s3Bucket;

    private final StoredFileRepository storedFileRepository;
    private final ObjectProvider<S3Client> s3ClientProvider;
    private static final Pattern SAFE_EXTENSION = Pattern.compile("\\.[A-Za-z0-9]{1,10}");

    /**
     * UPLOAD_DIR is read from .env via spring-dotenv, which only finds the
     * file if the app's current working directory is exactly where .env
     * lives — a debug run from an IDE, a different terminal, or any launch
     * method with a different cwd can silently miss it and fall back to
     * the relative "./uploads" default, resolved against THAT run's cwd
     * instead. The result: files uploaded in one run become invisible
     * (404 on download) after the app is next started a different way —
     * with nothing in the logs to explain why. Logging the fully resolved
     * absolute path on every boot turns that into something you can catch
     * by just glancing at the startup log, instead of discovering it hours
     * or days later as a mysterious 404.
     */
    @PostConstruct
    void logResolvedStorageDir() {
        if (isS3Enabled()) {
            s3Bucket();
            s3Client();
            log.info("File storage provider: S3-compatible object storage");
            return;
        }
        Path resolved = Paths.get(storageDir).toAbsolutePath().normalize();
        log.info("File storage directory resolved to: {} (configured value: '{}')", resolved, storageDir);
        if (!Paths.get(storageDir).isAbsolute()) {
            log.warn("app.storage.upload-dir ('{}') is a RELATIVE path — it resolves against this process's " +
                    "working directory, which changes depending on how the app is launched (mvnw vs IDE debug " +
                    "vs a different terminal). Files saved during one run can silently become unreachable after " +
                    "the app is next started a different way. Set UPLOAD_DIR in .env to an ABSOLUTE path instead.",
                    storageDir);
        }
    }

    public StoredFile store(MultipartFile file, UUID uploadedBy) throws IOException {
        String original = file.getOriginalFilename();
        String storedName = UUID.randomUUID() + safeExtension(original);
        if (isS3Enabled()) {
            PutObjectRequest.Builder request = PutObjectRequest.builder()
                    .bucket(s3Bucket())
                    .key(storedName);
            if (file.getContentType() != null) {
                request.contentType(file.getContentType());
            }
            try (InputStream input = file.getInputStream()) {
                s3Client().putObject(request.build(), RequestBody.fromInputStream(input, file.getSize()));
            }
        } else {
            Path dir = Paths.get(storageDir);
            Files.createDirectories(dir);
            try (InputStream input = file.getInputStream()) {
                Files.copy(input, dir.resolve(storedName), StandardCopyOption.REPLACE_EXISTING);
            }
        }

        StoredFile stored = StoredFile.builder()
                .originalName(original != null ? original : "file")
                .storedName(storedName)
                .contentType(file.getContentType())
                .sizeBytes(file.getSize())
                .uploadedBy(uploadedBy)
                .build();
        return storedFileRepository.save(stored);
    }

    public String getUrl(UUID fileId) {
        return storedFileRepository.findById(fileId)
                .map(f -> baseUrl + "/api/storage/files/" + f.getStoredName())
                .orElse(null);
    }

    public Optional<StoredObject> open(String storedName) throws IOException {
        if (!isSafeStoredName(storedName)) {
            return Optional.empty();
        }
        if (isS3Enabled()) {
            try {
                ResponseInputStream<GetObjectResponse> object = s3Client().getObject(GetObjectRequest.builder()
                        .bucket(s3Bucket())
                        .key(storedName)
                        .build());
                return Optional.of(new StoredObject(object));
            } catch (S3Exception e) {
                if (e.statusCode() == 404) {
                    return Optional.empty();
                }
                throw e;
            }
        }

        Path directory = Paths.get(storageDir).toAbsolutePath().normalize();
        Path file = directory.resolve(storedName).normalize();
        if (!file.startsWith(directory) || !Files.isRegularFile(file) || !Files.isReadable(file)) {
            return Optional.empty();
        }
        return Optional.of(new StoredObject(Files.newInputStream(file)));
    }

    public void delete(UUID fileId) throws IOException {
        Optional<StoredFile> storedFile = storedFileRepository.findById(fileId);
        if (storedFile.isEmpty()) {
            return;
        }

        String storedName = storedFile.get().getStoredName();
        if (isS3Enabled()) {
            s3Client().deleteObject(DeleteObjectRequest.builder()
                    .bucket(s3Bucket())
                    .key(storedName)
                    .build());
        } else {
            Files.deleteIfExists(Paths.get(storageDir).resolve(storedName));
        }
        storedFileRepository.delete(storedFile.get());
    }

    private boolean isS3Enabled() {
        if ("s3".equalsIgnoreCase(storageProvider)) {
            return true;
        }
        if (!"local".equalsIgnoreCase(storageProvider)) {
            throw new IllegalStateException("Unsupported storage provider: " + storageProvider
                    + " (supported: local, s3)");
        }
        return false;
    }

    private S3Client s3Client() {
        return s3ClientProvider.getIfAvailable(() -> {
            throw new IllegalStateException("S3-compatible storage is enabled but not configured");
        });
    }

    private String s3Bucket() {
        if (s3Bucket.isBlank()) {
            throw new IllegalStateException("S3_BUCKET must be set when STORAGE_PROVIDER=s3");
        }
        return s3Bucket;
    }

    private static String safeExtension(String originalName) {
        if (originalName == null) {
            return "";
        }
        int dot = originalName.lastIndexOf('.');
        if (dot < 0) {
            return "";
        }
        String extension = originalName.substring(dot);
        return SAFE_EXTENSION.matcher(extension).matches() ? extension : "";
    }

    private static boolean isSafeStoredName(String storedName) {
        return storedName != null
                && storedName.matches("[A-Za-z0-9][A-Za-z0-9._-]*")
                && !storedName.contains("..");
    }

    public record StoredObject(InputStream inputStream) {
    }
}
