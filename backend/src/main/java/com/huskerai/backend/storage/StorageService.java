package com.huskerai.backend.storage;

/**
 * Object storage abstraction over an S3-compatible backend (MinIO locally/in Compose, swappable
 * for real AWS S3 in production via config alone - see {@link StorageProperties}).
 */
public interface StorageService {

  /** Uploads content under a generated key namespaced by {@code keyPrefix} and returns that key. */
  String upload(byte[] content, String contentType, String keyPrefix);

  String getPublicUrl(String key);
}
