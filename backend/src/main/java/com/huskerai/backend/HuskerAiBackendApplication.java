package com.huskerai.backend;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class HuskerAiBackendApplication {

	public static void main(String[] args) {
		SpringApplication.run(HuskerAiBackendApplication.class, args);
	}

}
