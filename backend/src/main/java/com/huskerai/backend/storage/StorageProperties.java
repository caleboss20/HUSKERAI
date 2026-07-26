package com.huskerai.backend.storage;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.storage")
public record StorageProperties(
    String endpoint, String accessKey, String secretKey, String bucket, String publicBaseUrl) {}
