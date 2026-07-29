package com.huskerai.backend.scan;

import com.huskerai.backend.common.GradeCount;
import com.huskerai.backend.common.exception.BadRequestException;
import com.huskerai.backend.common.exception.ResourceNotFoundException;
import com.huskerai.backend.scan.dto.GradeBreakdownEntry;
import com.huskerai.backend.scan.dto.OverlapCheckResponse;
import com.huskerai.backend.scan.dto.ScanResponse;
import com.huskerai.backend.scan.dto.ScanSummaryResponse;
import com.huskerai.backend.storage.StorageService;
import com.huskerai.backend.user.UserRepository;
import com.huskerai.backend.valorization.FeedRecommendationService;
import com.huskerai.backend.valorization.ValueEstimationService;
import java.io.IOException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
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
  private final ScanGradeBreakdownRepository scanGradeBreakdownRepository;
  private final UserRepository userRepository;
  private final StorageService storageService;
  private final InferenceClient inferenceClient;
  private final OverlapChecker overlapChecker;
  private final FeedRecommendationService feedRecommendationService;
  private final ValueEstimationService valueEstimationService;

  /** {@code images} is 1-to-N photos of one scan - several shots of a husk pile that didn't fit
   * in one frame, pooled into one grade breakdown, or just the ordinary single photo (N=1). */
  @Transactional
  public ScanResponse createScan(
      UUID userId, List<MultipartFile> images, BigDecimal manualFreshWeightKg) {
    if (images == null || images.isEmpty()) {
      throw new BadRequestException("At least one image is required");
    }
    images.forEach(this::validateImage);
    List<ScanImage> scanImages = images.stream().map(this::toScanImage).toList();

    // Run inference before touching storage: if it fails, nothing has been written anywhere.
    InferenceResult result = inferenceClient.analyze(scanImages);
    // The first photo is stored as the scan's representative image - the AI pipeline already
    // pools every photo's husks into one result, so there's no need to keep every shot around.
    MultipartFile primaryImage = images.get(0);
    String key =
        storageService.upload(
            scanImages.get(0).bytes(), primaryImage.getContentType(), "scans/" + userId);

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

    for (GradeCount entry : result.gradeBreakdown()) {
      ScanGradeBreakdown row = new ScanGradeBreakdown();
      row.setScan(scan);
      row.setGrade(entry.grade());
      row.setHuskCount(entry.count());
      scanGradeBreakdownRepository.save(row);
    }

    return toResponse(scan);
  }

  public OverlapCheckResponse checkOverlap(MultipartFile image1, MultipartFile image2) {
    validateImage(image1);
    validateImage(image2);
    boolean overlapping = overlapChecker.isOverlapping(toScanImage(image1), toScanImage(image2));
    return new OverlapCheckResponse(overlapping);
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
    List<ScanGradeBreakdown> rows = scanGradeBreakdownRepository.findByScan_Id(scan.getId());
    int totalHusks = rows.stream().mapToInt(ScanGradeBreakdown::getHuskCount).sum();
    List<GradeBreakdownEntry> gradeBreakdown =
        rows.stream()
            .map(
                row ->
                    new GradeBreakdownEntry(
                        row.getGrade(),
                        row.getHuskCount(),
                        totalHusks > 0 ? 100.0 * row.getHuskCount() / totalHusks : 0.0))
            .toList();
    List<GradeCount> gradeCounts =
        rows.stream().map(row -> new GradeCount(row.getGrade(), row.getHuskCount())).toList();

    var feedGuidance = feedRecommendationService.guidanceFor(scan.getGrade());
    var valueEstimate =
        scan.getFreshWeightKg() != null
            ? valueEstimationService.estimate(gradeCounts, scan.getFreshWeightKg())
            : null;
    return ScanResponse.from(
        scan,
        storageService.getPublicUrl(scan.getImageKey()),
        gradeBreakdown,
        feedGuidance,
        valueEstimate);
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

  private ScanImage toScanImage(MultipartFile image) {
    return new ScanImage(readBytes(image), image.getContentType());
  }
}
