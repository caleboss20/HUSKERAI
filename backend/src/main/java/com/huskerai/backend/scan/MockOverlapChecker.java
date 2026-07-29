package com.huskerai.backend.scan;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

/** Mock mode has no real overlap detection - never blocks a multi-shot capture. */
@Service
@ConditionalOnProperty(name = "app.inference.mode", havingValue = "mock", matchIfMissing = true)
public class MockOverlapChecker implements OverlapChecker {

  @Override
  public boolean isOverlapping(ScanImage image1, ScanImage image2) {
    return false;
  }
}
