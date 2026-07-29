package com.huskerai.backend.scan.support;

import com.huskerai.backend.common.GradeCount;
import com.huskerai.backend.common.HuskGrade;
import com.huskerai.backend.scan.InferenceClient;
import com.huskerai.backend.scan.InferenceResult;
import java.util.List;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

@TestConfiguration(proxyBeanMethods = false)
public class TestInferenceConfig {

  @Bean
  @Primary
  public InferenceClient inferenceClient() {
    return new FixedInferenceClient(
        new InferenceResult(
            HuskGrade.A, 0.92, 14, 18.5, 25.0, "test-fixed-v1", List.of(new GradeCount(HuskGrade.A, 14))));
  }
}
