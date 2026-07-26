package com.huskerai.backend.storage;

import io.minio.MinioClient;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@RequiredArgsConstructor
public class StorageConfig {

  private final StorageProperties storageProperties;

  @Bean
  public MinioClient minioClient() {
    return MinioClient.builder()
        .endpoint(storageProperties.endpoint())
        .credentials(storageProperties.accessKey(), storageProperties.secretKey())
        .build();
  }
}
