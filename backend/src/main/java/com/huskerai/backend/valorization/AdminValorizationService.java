package com.huskerai.backend.valorization;

import com.huskerai.backend.common.exception.ResourceNotFoundException;
import com.huskerai.backend.valorization.dto.AdminFeedRuleResponse;
import com.huskerai.backend.valorization.dto.MarketPriceResponse;
import com.huskerai.backend.valorization.dto.UpdateFeedRuleRequest;
import com.huskerai.backend.valorization.dto.UpdateMarketPriceRequest;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Lets an admin tune the CRIG feed-inclusion rules and MoFA reference prices without a code
 * change/redeploy, per the proposal's own framing of both as living reference data. Update-only
 * (no create/delete): both tables are keyed off fixed enum combinations
 * (animal type x grade, feed ingredient) seeded by Flyway - a genuinely new row would mean a new
 * enum value, i.e. a code change anyway, so there's nothing for create/delete to usefully do here.
 */
@Service
@RequiredArgsConstructor
public class AdminValorizationService {

  private final FeedInclusionRuleRepository feedInclusionRuleRepository;
  private final MarketPriceRepository marketPriceRepository;

  @Transactional(readOnly = true)
  public List<AdminFeedRuleResponse> listFeedRules() {
    return feedInclusionRuleRepository.findAll().stream()
        .sorted(Comparator.comparing(FeedInclusionRule::getGrade).thenComparing(FeedInclusionRule::getAnimalType))
        .map(AdminFeedRuleResponse::from)
        .toList();
  }

  @Transactional
  public AdminFeedRuleResponse updateFeedRule(UUID id, UpdateFeedRuleRequest request) {
    FeedInclusionRule rule =
        feedInclusionRuleRepository
            .findById(id)
            .orElseThrow(() -> ResourceNotFoundException.of("FeedInclusionRule", id));
    rule.setMaxInclusionRatePercent(request.maxInclusionRatePercent());
    rule.setProcessingMethod(request.processingMethod());
    rule.setNotes(request.notes());
    rule.setSourceCitation(request.sourceCitation());
    return AdminFeedRuleResponse.from(feedInclusionRuleRepository.save(rule));
  }

  @Transactional(readOnly = true)
  public List<MarketPriceResponse> listMarketPrices() {
    return marketPriceRepository.findAll().stream().map(MarketPriceResponse::from).toList();
  }

  @Transactional
  public MarketPriceResponse updateMarketPrice(UUID id, UpdateMarketPriceRequest request) {
    MarketPrice price =
        marketPriceRepository.findById(id).orElseThrow(() -> ResourceNotFoundException.of("MarketPrice", id));
    price.setPricePerKg(request.pricePerKgGhs());
    price.setEffectiveDate(LocalDate.now());
    if (request.source() != null) {
      price.setSource(request.source());
    }
    return MarketPriceResponse.from(marketPriceRepository.save(price));
  }
}
