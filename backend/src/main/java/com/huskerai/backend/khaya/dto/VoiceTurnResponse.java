package com.huskerai.backend.khaya.dto;

public record VoiceTurnResponse(
    String language,
    String transcript,
    String englishText,
    String replyText,
    String replyTextLocal,
    String replyAudioBase64,
    String replyAudioContentType) {}
