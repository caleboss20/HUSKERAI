package com.huskerai.backend.khaya;

import com.huskerai.backend.common.ApiResponse;
import com.huskerai.backend.khaya.dto.LanguagesResponse;
import com.huskerai.backend.khaya.dto.VoiceTurnResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/voice")
@RequiredArgsConstructor
public class VoiceController {

  private final VoiceService voiceService;

  @GetMapping("/languages")
  public ApiResponse<LanguagesResponse> languages() {
    return ApiResponse.ok(voiceService.languages());
  }

  @PostMapping(value = "/turn", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
  public ApiResponse<VoiceTurnResponse> turn(
      @RequestParam("audio") MultipartFile audio,
      @RequestParam(value = "language", required = false, defaultValue = "tw") String language) {
    return ApiResponse.ok(voiceService.turn(audio, language));
  }
}
