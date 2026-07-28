package com.huskerai.backend.khaya;

import com.huskerai.backend.common.exception.ApiException;
import org.springframework.http.HttpStatus;

public class KhayaException extends ApiException {

  public KhayaException(HttpStatus status, String message) {
    super(status, message);
  }

  public static KhayaException notConfigured() {
    return new KhayaException(
        HttpStatus.SERVICE_UNAVAILABLE,
        "Khaya API key is not configured. Set KHAYA_API_KEY on the backend.");
  }

  public static KhayaException upstream(int status, String body) {
    HttpStatus mapped =
        status == 401
            ? HttpStatus.BAD_GATEWAY
            : status == 429
                ? HttpStatus.TOO_MANY_REQUESTS
                : HttpStatus.BAD_GATEWAY;
    String detail =
        body == null || body.isBlank()
            ? "Khaya API request failed with status " + status
            : "Khaya API error (" + status + "): " + truncate(body);
    return new KhayaException(mapped, detail);
  }

  private static String truncate(String body) {
    return body.length() > 400 ? body.substring(0, 400) + "…" : body;
  }
}
