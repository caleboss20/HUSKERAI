package com.huskerai.backend.khaya;

import java.util.Locale;
import java.util.Map;

/**
 * Maps between ASR (v3 / SDK), translation pair, and TTS language codes. Khaya uses different
 * codes per product surface for the same spoken language.
 */
public final class KhayaLanguageCodes {

  private record Bundle(String asr, String translation, String tts, String displayName) {}

  private static final Map<String, Bundle> BY_ALIAS =
      Map.ofEntries(
          entry("tw", "tw", "twi", "Asante Twi"),
          entry("twi", "tw", "twi", "Asante Twi"),
          entry("aka", "tw", "twi", "Asante Twi"),
          entry("asante", "tw", "twi", "Asante Twi"),
          entry("atw", "tw", "atw", "Akuapem Twi"),
          entry("ee", "ee", "ewe", "Ewe"),
          entry("ewe", "ee", "ewe", "Ewe"),
          entry("gaa", "gaa", "gaa", "Ga"),
          entry("dag", "dag", "dag", "Dagbani"),
          entry("dga", "dga", "dga", "Dagaare"),
          entry("fat", "fat", "fat", "Fante"),
          entry("gur", "gur", "gur", "Gurene"),
          entry("nzi", "nzi", "nzi", "Nzema"),
          entry("yo", "yo", "yor", "Yoruba"),
          entry("yor", "yo", "yor", "Yoruba"),
          entry("ki", "ki", "kik", "Kikuyu"),
          entry("kik", "ki", "kik", "Kikuyu"),
          entry("kus", "kus", "kus", "Kusaal"),
          entry("luo", "luo", "luo", "Luo"),
          entry("mer", "mer", "mer", "Kimeru"),
          entry("kpo", "kpo", "pcm", "Ghanaian Pidgin"),
          entry("pid", "kpo", "pcm", "Pidgin"),
          entry("pcm", "kpo", "pcm", "Pidgin"),
          entry("ha", "ha", "hau", "Hausa"),
          entry("hau", "ha", "hau", "Hausa"),
          entry("en", "en", "en_gh", "English"),
          entry("en_gh", "en", "en_gh", "African English"));

  private KhayaLanguageCodes() {}

  private static Map.Entry<String, Bundle> entry(
      String alias, String translation, String tts, String displayName) {
    return Map.entry(alias, new Bundle(alias, translation, tts, displayName));
  }

  public static String normalizeAsr(String code) {
    Bundle bundle = resolve(code);
    return bundle != null ? bundle.asr() : code.toLowerCase(Locale.ROOT).trim();
  }

  public static String toTranslation(String asrOrAlias) {
    Bundle bundle = resolve(asrOrAlias);
    return bundle != null ? bundle.translation() : normalizeAsr(asrOrAlias);
  }

  public static String toTts(String asrOrAlias) {
    Bundle bundle = resolve(asrOrAlias);
    return bundle != null ? bundle.tts() : normalizeAsr(asrOrAlias);
  }

  public static String displayName(String asrOrAlias) {
    Bundle bundle = resolve(asrOrAlias);
    return bundle != null ? bundle.displayName() : asrOrAlias;
  }

  public static boolean isEnglish(String asrOrAlias) {
    String t = toTranslation(asrOrAlias);
    return "en".equals(t);
  }

  private static Bundle resolve(String code) {
    if (code == null || code.isBlank()) {
      return null;
    }
    return BY_ALIAS.get(code.toLowerCase(Locale.ROOT).trim());
  }
}
