package com.huskerai.backend.auth;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Populates the security context from a {@code Bearer} JWT access token. The principal is built
 * entirely from token claims (no DB lookup per request) - deliberate for a stateless API.
 * Any parse/validation failure just leaves the request unauthenticated; {@link
 * RestAuthenticationEntryPoint} in the config package is what turns that into a 401 for endpoints
 * that require authentication.
 */
@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

  private static final String BEARER_PREFIX = "Bearer ";

  private final JwtService jwtService;

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
      throws ServletException, IOException {
    String header = request.getHeader(HttpHeaders.AUTHORIZATION);

    if (header != null && header.startsWith(BEARER_PREFIX)) {
      try {
        AuthenticatedUser principal = jwtService.parseAccessToken(header.substring(BEARER_PREFIX.length()));
        // role is null until WhoAreYouScreen completes - authenticated with no role-based
        // authority yet, which correctly denies any hasRole(...)-gated endpoint until then.
        List<SimpleGrantedAuthority> authorities =
            principal.role() != null
                ? List.of(new SimpleGrantedAuthority("ROLE_" + principal.role().name()))
                : List.of();
        Authentication authentication =
            new UsernamePasswordAuthenticationToken(principal, null, authorities);
        ((UsernamePasswordAuthenticationToken) authentication)
            .setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
        SecurityContextHolder.getContext().setAuthentication(authentication);
      } catch (RuntimeException ex) {
        SecurityContextHolder.clearContext();
      }
    }

    filterChain.doFilter(request, response);
  }
}
