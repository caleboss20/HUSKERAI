package com.huskerai.backend.storage;

import io.minio.BucketExistsArgs;
import io.minio.MakeBucketArgs;
import io.minio.MinioClient;
import io.minio.PutObjectArgs;
import java.io.ByteArrayInputStream;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

@Slf4j
@Service
@RequiredArgsConstructor
public class MinioStorageService implements StorageService {

  private static final Map<String, String> EXTENSION_BY_CONTENT_TYPE =
      Map.of(
          "image/jpeg", ".jpg",
          "image/png", ".png",
          "image/webp", ".webp");

  private final MinioClient minioClient;
  private final StorageProperties storageProperties;
  private final AtomicBoolean bucketVerified = new AtomicBoolean(false);

  // Deliberately not @PostConstruct: checking/creating the bucket at application startup would
  // make MinIO reachability a hard requirement for the whole app to boot, even for code paths
  // that never touch storage. Instead this runs lazily, once, before the first real upload.
  private void ensureBucketExists() {
    if (bucketVerified.get()) {
      return;
    }
    try {
      boolean exists =
          minioClient.bucketExists(
              BucketExistsArgs.builder().bucket(storageProperties.bucket()).build());
      if (!exists) {
        minioClient.makeBucket(MakeBucketArgs.builder().bucket(storageProperties.bucket()).build());
        log.info("Created storage bucket '{}'", storageProperties.bucket());
      }
      bucketVerified.set(true);
    } catch (Exception e) {
      throw new StorageException(
          "Unable to initialize storage bucket '%s'".formatted(storageProperties.bucket()), e);
    }
  }

  @Override
  public String upload(byte[] content, String contentType, String keyPrefix) {
    ensureBucketExists();
    String key = "%s/%s%s".formatted(keyPrefix, UUID.randomUUID(), extensionFor(contentType));
    try (ByteArrayInputStream stream = new ByteArrayInputStream(content)) {
      minioClient.putObject(
          PutObjectArgs.builder()
              .bucket(storageProperties.bucket())
              .object(key)
              .stream(stream, content.length, -1)
              .contentType(contentType)
              .build());
    } catch (Exception e) {
      throw new StorageException("Failed to upload file to storage", e);
    }
    return key;
  }

  @Override
  public String getPublicUrl(String key) {
    return "%s/%s".formatted(storageProperties.publicBaseUrl(), key);
  }

  private String extensionFor(String contentType) {
    return EXTENSION_BY_CONTENT_TYPE.getOrDefault(contentType, "");
  }
}
