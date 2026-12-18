package com.cnpm.careerrecommendation;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class CareerRecommendationApplication {

    public static void main(String[] args) {
        SpringApplication.run(CareerRecommendationApplication.class, args);
    }
}
