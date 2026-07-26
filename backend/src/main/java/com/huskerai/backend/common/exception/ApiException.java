package com.huskerai.backend.common.exception;

import org.springframework.http.HttpStatus;

/** Base type for exceptions that should be translated into a specific HTTP status by the API. */
public abstract class ApiException extends RuntimeException {

  private final HttpStatus status;

  protected ApiException(HttpStatus status, String message) {
    super(message);
    this.status = status;
  }

  public HttpStatus getStatus() {
    return status;
  }
}
