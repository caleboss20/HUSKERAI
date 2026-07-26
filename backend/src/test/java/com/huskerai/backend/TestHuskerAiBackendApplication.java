package com.huskerai.backend;

import org.springframework.boot.SpringApplication;

public class TestHuskerAiBackendApplication {

	public static void main(String[] args) {
		SpringApplication.from(HuskerAiBackendApplication::main).with(TestcontainersConfiguration.class).run(args);
	}

}
