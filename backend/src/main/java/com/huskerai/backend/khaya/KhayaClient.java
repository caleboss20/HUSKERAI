package com.huskerai.backend.khaya;

import com.huskerai.backend.khaya.dto.KhayaLanguageDto;
import com.huskerai.backend.khaya.dto.LanguagesResponse;
import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Slf4j
@Component
public class KhayaClient {

  private final KhayaProperties properties;
  private final RestClient restClient;
  private final ObjectMapper objectMapper;

  public KhayaClient(KhayaProperties properties, ObjectMapper objectMapper) {
    this.properties = properties;
    this.objectMapper = objectMapper;
    JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory();
    requestFactory.setReadTimeout(Duration.ofSeconds(properties.timeoutSeconds()));
    this.restClient = RestClient.builder().requestFactory(requestFactory).build();
  }

  public List<KhayaLanguageDto> listAsrLanguages() {
    ensureConfigured();
    byte[] body =
        restClient
            .get()
            .uri(URI.create(properties.languagesUrl()))
            .header("Ocp-Apim-Subscription-Key", properties.apiKey())
            .header(HttpHeaders.CACHE_CONTROL, "no-cache")
            .retrieve()
            .onStatus(HttpStatusCode::isError, (req, res) -> raiseUpstream(res.getStatusCode().value(), res.getBody()))
            .body(byte[].class);

    return parseLanguages(body);
  }

  public String transcribe(byte[] audio, String contentType, String language) {
    ensureConfigured();
    String asrLang = KhayaLanguageCodes.normalizeAsr(language);
    MediaType mediaType =
        contentType == null || contentType.isBlank()
            ? MediaType.APPLICATION_OCTET_STREAM
            : MediaType.parseMediaType(contentType);

    try {
      return transcribeAt(properties.asrTranscribeUrl(), audio, mediaType, asrLang);
    } catch (KhayaException primary) {
      // Portal documents ASR v3; official SDK still hits v1 — fall back if v3 is unavailable.
      log.warn("ASR v3 failed ({}), retrying v1", primary.getMessage());
      return transcribeAt(
          properties.baseUrl() + "/asr/v1/transcribe", audio, mediaType, asrLang);
    }
  }

  private String transcribeAt(
      String endpoint, byte[] audio, MediaType mediaType, String asrLang) {
    String url =
        endpoint + "?language=" + URLEncoder.encode(asrLang, StandardCharsets.UTF_8);

    byte[] body =
        restClient
            .post()
            .uri(URI.create(url))
            .header("Ocp-Apim-Subscription-Key", properties.apiKey())
            .header(HttpHeaders.CACHE_CONTROL, "no-cache")
            .contentType(mediaType)
            .body(audio)
            .retrieve()
            .onStatus(
                HttpStatusCode::isError,
                (req, res) -> raiseUpstream(res.getStatusCode().value(), res.getBody()))
            .body(byte[].class);

    return extractText(body, "transcript");
  }

  public String translate(String text, String languagePair) {
    ensureConfigured();
    if (text == null || text.isBlank()) {
      return "";
    }

    Map<String, String> payload = new LinkedHashMap<>();
    payload.put("in", text);
    payload.put("lang", languagePair);

    byte[] body =
        restClient
            .post()
            .uri(URI.create(properties.translateUrl()))
            .header("Ocp-Apim-Subscription-Key", properties.apiKey())
            .header(HttpHeaders.CACHE_CONTROL, "no-cache")
            .contentType(MediaType.APPLICATION_JSON)
            .body(payload)
            .retrieve()
            .onStatus(HttpStatusCode::isError, (req, res) -> raiseUpstream(res.getStatusCode().value(), res.getBody()))
            .body(byte[].class);

    return extractText(body, "translatedText");
  }

  public byte[] synthesize(String text, String language, String speaker) {
    ensureConfigured();
    if (text == null || text.isBlank()) {
      return new byte[0];
    }

    String ttsLang = KhayaLanguageCodes.toTts(language);
    Map<String, String> payload = new LinkedHashMap<>();
    payload.put("text", text);
    payload.put("language", ttsLang);
    if (speaker != null && !speaker.isBlank()) {
      payload.put("speaker", speaker);
    }

    return restClient
        .post()
        .uri(URI.create(properties.ttsUrl()))
        .header("Ocp-Apim-Subscription-Key", properties.apiKey())
        .header(HttpHeaders.CACHE_CONTROL, "no-cache")
        .contentType(MediaType.APPLICATION_JSON)
        .body(payload)
        .retrieve()
        .onStatus(HttpStatusCode::isError, (req, res) -> raiseUpstream(res.getStatusCode().value(), res.getBody()))
        .body(byte[].class);
  }

  private void ensureConfigured() {
    if (!properties.isConfigured()) {
      throw KhayaException.notConfigured();
    }
  }

  private void raiseUpstream(int status, java.io.InputStream bodyStream) {
    String body = "";
    try {
      if (bodyStream != null) {
        body = new String(bodyStream.readAllBytes(), StandardCharsets.UTF_8);
      }
    } catch (Exception ignored) {
      // keep empty body
    }
    throw KhayaException.upstream(status, body);
  }

  private List<KhayaLanguageDto> parseLanguages(byte[] body) {
    if (body == null || body.length == 0) {
      return List.of();
    }
    try {
      JsonNode root = objectMapper.readTree(body);
      List<KhayaLanguageDto> out = new ArrayList<>();
      JsonNode languages = root.path("languages");
      if (languages.isArray()) {
        for (JsonNode node : languages) {
          String code = textOrNull(node, "code");
          String name = textOrNull(node, "name");
          if (code != null && !code.isBlank()) {
            out.add(
                new KhayaLanguageDto(
                    code,
                    name == null || name.isBlank()
                        ? KhayaLanguageCodes.displayName(code)
                        : name));
          }
        }
      }
      if (!out.isEmpty()) {
        return out;
      }
    } catch (Exception e) {
      log.warn("Failed to parse Khaya languages payload", e);
    }
    // Fallback catalog so the app still works if the languages endpoint shape changes.
    return List.of(
        new KhayaLanguageDto("tw", "Asante Twi"),
        new KhayaLanguageDto("atw", "Akuapem Twi"),
        new KhayaLanguageDto("ee", "Ewe"),
        new KhayaLanguageDto("gaa", "Ga"),
        new KhayaLanguageDto("dag", "Dagbani"),
        new KhayaLanguageDto("fat", "Fante"),
        new KhayaLanguageDto("gur", "Gurene"),
        new KhayaLanguageDto("dga", "Dagaare"));
  }

  private String extractText(byte[] body, String preferredField) {
    if (body == null || body.length == 0) {
      return "";
    }
    String raw = new String(body, StandardCharsets.UTF_8).trim();
    if (raw.isEmpty()) {
      return "";
    }
    try {
      JsonNode node = objectMapper.readTree(body);
      if (node.isTextual()) {
        return node.asString();
      }
      if (node.isObject()) {
        for (String key :
            List.of(preferredField, "text", "transcription", "translated_text", "result")) {
          JsonNode value = node.get(key);
          if (value != null && value.isValueNode() && !value.isNull()) {
            return value.asString();
          }
        }
      }
    } catch (Exception ignored) {
      // Not JSON — treat as plain text.
    }
    if (raw.startsWith("\"") && raw.endsWith("\"") && raw.length() >= 2) {
      return raw.substring(1, raw.length() - 1);
    }
    return raw;
  }

  private static String textOrNull(JsonNode node, String field) {
    JsonNode value = node.get(field);
    if (value == null || value.isNull()) {
      return null;
    }
    return value.asString();
  }

  public LanguagesResponse languagesResponse() {
    List<KhayaLanguageDto> languages = listAsrLanguages();
    // Prefer Twi first for farmers.
    languages = new ArrayList<>(languages);
    languages.sort(
        (a, b) -> {
          int rankA = twiRank(a.code());
          int rankB = twiRank(b.code());
          if (rankA != rankB) {
            return Integer.compare(rankA, rankB);
          }
          return a.name().compareToIgnoreCase(b.name());
        });
    return new LanguagesResponse(languages);
  }

  private static int twiRank(String code) {
    String c = code == null ? "" : code.toLowerCase(Locale.ROOT);
    if ("tw".equals(c) || "twi".equals(c) || "aka".equals(c)) {
      return 0;
    }
    if ("atw".equals(c)) {
      return 1;
    }
    if (c.contains("twi") || c.contains("asante")) {
      return 2;
    }
    return 10;
  }
}
