package com.huskerai.backend.common;

/** Uniform success-envelope for every REST response body. */
public record ApiResponse<T>(boolean success, T data, String message) {

  public static <T> ApiResponse<T> ok(T data) {
    return new ApiResponse<>(true, data, null);
  }

  public static <T> ApiResponse<T> ok(T data, String message) {
    return new ApiResponse<>(true, data, message);
  }

  public static ApiResponse<Void> message(String message) {
    return new ApiResponse<>(true, null, message);
  }
}
