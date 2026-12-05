
package com.workpulse.workpulse.controller;

import com.workpulse.workpulse.service.OllamaService;
import com.workpulse.workpulse.service.SqlValidationService;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/ai")
@CrossOrigin(origins = "http://localhost:5173")
public class AiSqlController {

    private final OllamaService ollamaService;
    private final SqlValidationService sqlValidationService;

    public AiSqlController(
            OllamaService ollamaService,
            SqlValidationService sqlValidationService) {

        this.ollamaService = ollamaService;
        this.sqlValidationService = sqlValidationService;
    }

    @PostMapping("/generate-sql")
    public ResponseEntity<Map<String, String>> generateSql(
            @RequestBody Map<String, String> request) {

        String question = request.get("question");

        if (question == null || question.trim().isEmpty()) {
            return ResponseEntity.badRequest().body(
                    Map.of("error", "Please enter a question")
            );
        }

        try {
            // Generate SQL using local Ollama
            String generatedSql =
                    ollamaService.generateSql(question);

            // Validate SQL before returning it
            String validatedSql =
                    sqlValidationService.validateSql(generatedSql);

            return ResponseEntity.ok(
                    Map.of(
                            "question", question,
                            "sql", validatedSql,
                            "message", "SQL generated and validated successfully"
                    )
            );

        } catch (IllegalArgumentException exception) {

            return ResponseEntity.badRequest().body(
                    Map.of("error", exception.getMessage())
            );

        } catch (Exception exception) {

            return ResponseEntity.internalServerError().body(
                    Map.of("error", "Unable to generate SQL. Please try again.")
            );
        }
    }
}
