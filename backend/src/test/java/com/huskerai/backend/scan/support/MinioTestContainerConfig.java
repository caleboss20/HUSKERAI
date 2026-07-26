package com.huskerai.backend.scan.support;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.test.context.DynamicPropertyRegistrar;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.wait.strategy.Wait;
import org.testcontainers.utility.DockerImageName;

/**
 * Runs a real MinIO container for integration tests, wired up via property overrides rather than
 * a dedicated {@code org.testcontainers:minio} module bean - that module hasn't been released
 * against Testcontainers 2.x yet (core here is 2.0.5), so a plain {@link GenericContainer} avoids
 * a version mismatch while still exercising the real MinIO client code path end-to-end.
 */
@TestConfiguration(proxyBeanMethods = false)
public class MinioTestContainerConfig {

  private static final int MINIO_PORT = 9000;
  private static final String ACCESS_KEY = "testuser";
  private static final String SECRET_KEY = "testpassword";
  private static final String BUCKET = "husker-scans-test";

  @Bean(destroyMethod = "stop")
  public GenericContainer<?> minioContainer() {
    GenericContainer<?> container =
        new GenericContainer<>(DockerImageName.parse("minio/minio:latest"))
            .withExposedPorts(MINIO_PORT)
            .withEnv("MINIO_ROOT_USER", ACCESS_KEY)
            .withEnv("MINIO_ROOT_PASSWORD", SECRET_KEY)
            .withCommand("server", "/data")
            .waitingFor(Wait.forHttp("/minio/health/live").forPort(MINIO_PORT));
    container.start();
    return container;
  }

  @Bean
  public DynamicPropertyRegistrar minioProperties(GenericContainer<?> minioContainer) {
    return registry -> {
      String endpoint = "http://" + minioContainer.getHost() + ":" + minioContainer.getMappedPort(MINIO_PORT);
      registry.add("app.storage.endpoint", () -> endpoint);
      registry.add("app.storage.access-key", () -> ACCESS_KEY);
      registry.add("app.storage.secret-key", () -> SECRET_KEY);
      registry.add("app.storage.bucket", () -> BUCKET);
      registry.add("app.storage.public-base-url", () -> endpoint + "/" + BUCKET);
    };
  }
}
