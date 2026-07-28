package com.huskerai.backend.khaya;

import com.huskerai.backend.common.exception.BadRequestException;
import com.huskerai.backend.khaya.dto.LanguagesResponse;
import com.huskerai.backend.khaya.dto.VoiceTurnResponse;
import java.util.Base64;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

@Slf4j
@Service
@RequiredArgsConstructor
public class VoiceService {

  private final KhayaClient khayaClient;
  private final KhayaProperties properties;
  private final AssistantReplyService assistantReplyService;

  public LanguagesResponse languages() {
    return khayaClient.languagesResponse();
  }

  public VoiceTurnResponse turn(MultipartFile audio, String language) {
    if (audio == null || audio.isEmpty()) {
      throw new BadRequestException("Audio file is required");
    }

    String lang =
        (language == null || language.isBlank())
            ? properties.defaultAsrLanguage()
            : language.trim();
    String asrLang = KhayaLanguageCodes.normalizeAsr(lang);
    String translationLang = KhayaLanguageCodes.toTranslation(asrLang);

    byte[] bytes;
    try {
      bytes = audio.getBytes();
    } catch (Exception e) {
      throw new BadRequestException("Unable to read uploaded audio");
    }

    String contentType =
        audio.getContentType() == null || audio.getContentType().isBlank()
            ? "audio/wav"
            : audio.getContentType();

    log.debug(
        "Voice turn: language={}, bytes={}, contentType={}", asrLang, bytes.length, contentType);

    String transcript = khayaClient.transcribe(bytes, contentType, asrLang).trim();
    if (transcript.isBlank()) {
      throw new BadRequestException("Could not hear speech. Please try again.");
    }

    String englishText;
    if (KhayaLanguageCodes.isEnglish(asrLang)) {
      englishText = transcript;
    } else {
      englishText = safeTranslate(transcript, translationLang + "-en", transcript);
    }

    // Prefer English for the domain brain; if translation failed, still try the transcript.
    String replyEnglish = assistantReplyService.reply(englishText);

    String replyLocal;
    if (KhayaLanguageCodes.isEnglish(asrLang)) {
      replyLocal = replyEnglish;
    } else {
      replyLocal = safeTranslate(replyEnglish, "en-" + translationLang, replyEnglish);
    }

    byte[] audioBytes = safeSynthesize(replyLocal, asrLang);
    String audioBase64 =
        audioBytes == null || audioBytes.length == 0
            ? null
            : Base64.getEncoder().encodeToString(audioBytes);

    return new VoiceTurnResponse(
        asrLang,
        transcript,
        englishText,
        replyEnglish,
        replyLocal,
        audioBase64,
        guessAudioContentType(audioBytes));
  }

  private String safeTranslate(String text, String pair, String fallback) {
    try {
      String out = khayaClient.translate(text, pair);
      return out == null || out.isBlank() ? fallback : out.trim();
    } catch (Exception e) {
      log.warn("Khaya translate failed for {}: {}", pair, e.getMessage());
      return fallback;
    }
  }

  private byte[] safeSynthesize(String text, String asrLang) {
    try {
      return khayaClient.synthesize(text, asrLang, properties.defaultTtsSpeaker());
    } catch (Exception e) {
      log.warn("Khaya TTS failed for {}: {}", asrLang, e.getMessage());
      return new byte[0];
    }
  }

  private static String guessAudioContentType(byte[] audio) {
    if (audio == null || audio.length < 4) {
      return "audio/mpeg";
    }
    // WAV starts with RIFF
    if (audio[0] == 'R' && audio[1] == 'I' && audio[2] == 'F' && audio[3] == 'F') {
      return "audio/wav";
    }
    // MP3 often starts with ID3 or 0xFFEx
    if (audio[0] == 'I' && audio[1] == 'D' && audio[2] == '3') {
      return "audio/mpeg";
    }
    if ((audio[0] & 0xFF) == 0xFF && (audio[1] & 0xE0) == 0xE0) {
      return "audio/mpeg";
    }
    return "audio/mpeg";
  }
}
