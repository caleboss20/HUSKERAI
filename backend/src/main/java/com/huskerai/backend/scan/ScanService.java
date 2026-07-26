package com.huskerai.backend.scan;

import com.huskerai.backend.common.exception.BadRequestException;
import com.huskerai.backend.common.exception.ResourceNotFoundException;
import com.huskerai.backend.scan.dto.ScanResponse;
import com.huskerai.backend.scan.dto.ScanSummaryResponse;
import com.huskerai.backend.storage.StorageService;
import com.huskerai.backend.user.UserRepository;
import com.huskerai.backend.valorization.FeedRecommendationService;
import com.huskerai.backend.valorization.ValueEstimationService;
import java.io.IOException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
@RequiredArgsConstructor
public class ScanService {

  private static final Set<String> ALLOWED_CONTENT_TYPES =
      Set.of("image/jpeg", "image/png", "image/webp");

  private final ScanRepository scanRepository;
  private final UserRepository userRepository;
  private final StorageService storageService;
  private final InferenceClient inferenceClient;
  private final FeedRecommendationService feedRecommendationService;
  private final ValueEstimationService valueEstimationService;

  @Transactional
  public ScanResponse createScan(UUID userId, MultipartFile image, BigDecimal manualFreshWeightKg) {
    validateImage(image);
    byte[] bytes = readBytes(image);

    // Run inference before touching storage: if it fails, nothing has been written anywhere.
    InferenceResult result = inferenceClient.analyze(bytes, image.getContentType());
    String key = storageService.upload(bytes, image.getContentType(), "scans/" + userId);

    // The AI's own weight estimate is the default - a manual weigh-in (if supplied) overrides it,
    // and PATCH /scans/{id} can correct it later either way.
    BigDecimal freshWeightKg =
        manualFreshWeightKg != null
            ? manualFreshWeightKg
            : BigDecimal.valueOf(result.estimatedFreshWeightKg()).setScale(2, RoundingMode.HALF_UP);

    Scan scan = new Scan();
    scan.setUser(userRepository.getReferenceById(userId));
    scan.setImageKey(key);
    scan.setGrade(result.grade());
    scan.setConfidence(result.confidence());
    scan.setHuskCount(result.huskCount());
    scan.setMoistureEstimatePercent(result.moistureEstimatePercent());
    scan.setModelVersion(result.modelVersion());
    scan.setFreshWeightKg(freshWeightKg);
    scan = scanRepository.save(scan);

    return toResponse(scan);
  }

  public ScanResponse getScan(UUID userId, UUID scanId) {
    return toResponse(requireOwnedScan(userId, scanId));
  }

  public Page<ScanSummaryResponse> listForUser(UUID userId, Pageable pageable) {
    return scanRepository
        .findByUser_IdOrderByCreatedAtDesc(userId, pageable)
        .map(
            scan ->
                ScanSummaryResponse.from(
                    scan,
                    storageService.getPublicUrl(scan.getImageKey()),
                    scan.getFreshWeightKg() != null
                        ? valueEstimationService.driedWeightKg(scan.getFreshWeightKg())
                        : null));
  }

  @Transactional
  public ScanResponse updateWeight(UUID userId, UUID scanId, BigDecimal freshWeightKg) {
    Scan scan = requireOwnedScan(userId, scanId);
    scan.setFreshWeightKg(freshWeightKg);
    return toResponse(scanRepository.save(scan));
  }

  private ScanResponse toResponse(Scan scan) {
    var feedGuidance = feedRecommendationService.guidanceFor(scan.getGrade());
    var valueEstimate =
        scan.getFreshWeightKg() != null
            ? valueEstimationService.estimate(scan.getGrade(), scan.getFreshWeightKg())
            : null;
    return ScanResponse.from(
        scan, storageService.getPublicUrl(scan.getImageKey()), feedGuidance, valueEstimate);
  }

  private Scan requireOwnedScan(UUID userId, UUID scanId) {
    Scan scan =
        scanRepository.findById(scanId).orElseThrow(() -> ResourceNotFoundException.of("Scan", scanId));
    if (!scan.getUser().getId().equals(userId)) {
      // 404, not 403 - don't reveal that a scan belonging to someone else exists.
      throw ResourceNotFoundException.of("Scan", scanId);
    }
    return scan;
  }

  private void validateImage(MultipartFile image) {
    if (image == null || image.isEmpty()) {
      throw new BadRequestException("An image file is required");
    }
    if (image.getContentType() == null || !ALLOWED_CONTENT_TYPES.contains(image.getContentType())) {
      throw new BadRequestException("Image must be JPEG, PNG, or WEBP");
    }
  }

  private byte[] readBytes(MultipartFile image) {
    try {
      return image.getBytes();
    } catch (IOException e) {
      throw new BadRequestException("Unable to read uploaded image");
    }
  }
}
