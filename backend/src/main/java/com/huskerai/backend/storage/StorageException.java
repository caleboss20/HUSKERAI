package com.huskerai.backend.storage;

/** Unchecked wrapper for storage backend failures - handled generically as a 500 by GlobalExceptionHandler. */
public class StorageException extends RuntimeException {

  public StorageException(String message, Throwable cause) {
    super(message, cause);
  }
}
