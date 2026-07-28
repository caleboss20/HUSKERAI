package com.huskerai.backend.khaya;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.khaya")
public record KhayaProperties(
    String apiKey,
    String baseUrl,
    int timeoutSeconds,
    String defaultAsrLanguage,
    String defaultTtsSpeaker) {

  public KhayaProperties {
    if (baseUrl == null || baseUrl.isBlank()) {
      baseUrl = "https://translation-api.ghananlp.org";
    }
    if (timeoutSeconds <= 0) {
      timeoutSeconds = 60;
    }
    if (defaultAsrLanguage == null || defaultAsrLanguage.isBlank()) {
      defaultAsrLanguage = "tw";
    }
    if (defaultTtsSpeaker == null || defaultTtsSpeaker.isBlank()) {
      defaultTtsSpeaker = "female";
    }
  }

  public boolean isConfigured() {
    return apiKey != null && !apiKey.isBlank();
  }

  public String languagesUrl() {
    return baseUrl + "/asr/v3/languages";
  }

  public String asrTranscribeUrl() {
    return baseUrl + "/asr/v3/transcribe";
  }

  public String translateUrl() {
    return baseUrl + "/v1/translate";
  }

  public String ttsUrl() {
    return baseUrl + "/tts/v1/tts";
  }
}
