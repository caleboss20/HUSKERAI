package com.huskerai.backend.scan.support;

import com.huskerai.backend.scan.InferenceClient;
import com.huskerai.backend.scan.InferenceResult;
import com.huskerai.backend.scan.ScanImage;
import java.util.List;

/** Deterministic {@link InferenceClient} test double - swap the result mid-test via {@link #setResult}. */
public class FixedInferenceClient implements InferenceClient {

  private volatile InferenceResult result;

  public FixedInferenceClient(InferenceResult initial) {
    this.result = initial;
  }

  public void setResult(InferenceResult result) {
    this.result = result;
  }

  @Override
  public InferenceResult analyze(List<ScanImage> images) {
    return result;
  }
}
