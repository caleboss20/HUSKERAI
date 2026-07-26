package com.huskerai.backend.config;

import com.huskerai.backend.common.ApiError;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

/**
 * Ensures unauthenticated requests to protected endpoints return 401 with our standard
 * {@link ApiError} JSON body, rather than Spring Security's default 403 fallback (which is
 * reserved for authenticated-but-forbidden requests).
 *
 * <p>Note the {@code tools.jackson} import: Spring Boot 4's own auto-configured {@code
 * ObjectMapper} bean is Jackson 3 ({@code tools.jackson.core}), not the Jackson 2 {@code
 * com.fasterxml.jackson.core} most libraries (incl. springdoc, jjwt) still ship - both coexist on
 * the classpath, so the import has to be deliberate here.
 */
@Component
@RequiredArgsConstructor
public class RestAuthenticationEntryPoint implements AuthenticationEntryPoint {

  private final ObjectMapper objectMapper;

  @Override
  public void commence(
      HttpServletRequest request,
      HttpServletResponse response,
      AuthenticationException authException)
      throws IOException {
    response.setStatus(HttpStatus.UNAUTHORIZED.value());
    response.setContentType(MediaType.APPLICATION_JSON_VALUE);
    ApiError body =
        ApiError.of(
            HttpStatus.UNAUTHORIZED.value(),
            HttpStatus.UNAUTHORIZED.getReasonPhrase(),
            "Authentication required",
            request.getRequestURI());
    objectMapper.writeValue(response.getWriter(), body);
  }
}
