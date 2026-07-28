package com.huskerai.backend.config;

import java.util.Arrays;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
public class CorsConfig {

  @Bean
  public CorsConfigurationSource corsConfigurationSource(
      @Value("${app.cors.allowed-origins}") String allowedOriginsCsv) {
    CorsConfiguration configuration = new CorsConfiguration();
    List<String> configured =
        Arrays.stream(allowedOriginsCsv.split(","))
            .map(String::trim)
            .filter(s -> !s.isEmpty())
            .toList();

    for (String origin : configured) {
      configuration.addAllowedOriginPattern(origin);
    }
    // Expo Go / Metro on LAN during local demos
    configuration.addAllowedOriginPattern("http://localhost:*");
    configuration.addAllowedOriginPattern("http://127.0.0.1:*");
    configuration.addAllowedOriginPattern("http://192.168.*.*:*");
    configuration.addAllowedOriginPattern("http://10.*.*.*:*");
    configuration.addAllowedOriginPattern("exp://*");

    configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
    configuration.setAllowedHeaders(List.of("*"));
    configuration.setAllowCredentials(true);

    UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
    source.registerCorsConfiguration("/**", configuration);
    return source;
  }
}
