
package com.workpulse.workpulse.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.util.HashMap;
import java.util.Map;

@Service
public class OllamaService {

    private final RestClient restClient;
    private final String model;
    private final DatabaseSchemaService databaseSchemaService;

    public OllamaService(
            @Value("${workpulse.ai.base-url}") String baseUrl,
            @Value("${workpulse.ai.model}") String model,
            DatabaseSchemaService databaseSchemaService) {

        this.restClient = RestClient.builder()
                .baseUrl(baseUrl)
                .build();

        this.model = model;
        this.databaseSchemaService = databaseSchemaService;
    }

    public String generateSql(String question) {

        if (question == null || question.trim().isEmpty()) {
            throw new IllegalArgumentException(
                    "Please enter a question");
        }

        // Fetch the current database schema dynamically
        String databaseSchema =
                databaseSchemaService.getDatabaseSchema();

        if (databaseSchema == null || databaseSchema.trim().isEmpty()) {
            throw new IllegalStateException(
                    "Unable to retrieve database schema");
        }

        String prompt = """
        You are the SQL assistant for WorkPulse.

        Generate a MySQL SELECT query using ONLY
        the tables and columns provided below.

        DATABASE SCHEMA:
        %s

        RULES:
        1. Generate only SELECT queries.
        2. Never generate INSERT, UPDATE, DELETE,
           DROP, ALTER, TRUNCATE or other write operations.
        3. Never use tables or columns not listed
           in the database schema.
        4. Use valid MySQL syntax.
        5. Use appropriate JOIN conditions when needed.
        6. Always use the correct table alias for every column.
        7. Never reference a column through an alias belonging
           to another table.
        8. For JOIN queries, use the alias of the table that
           actually contains the column.
        9. Add LIMIT 100 to queries unless aggregation
           already produces a small result.
        10. Return only SQL. No Markdown or explanation.

        ALIAS EXAMPLE:
        employees e
        employee_work_logs ewl

        Correct:
        COUNT(ewl.log_id)

        Incorrect:
        COUNT(e.log_id)

        IMPORTANT:
        When counting tasks or work-log records,
        always count ewl.log_id.
        Do not count e.id for task counts.

        USER QUESTION:
        %s
        """.formatted(databaseSchema, question);

        Map<String, Object> request = new HashMap<>();
        request.put("model", model);
        request.put("prompt", prompt);
        request.put("stream", false);

        Map<String, Object> options = new HashMap<>();
        options.put("temperature", 0.1);
        request.put("options", options);

        try {

            Map<?, ?> response = restClient.post()
                    .uri("/api/generate")
                    .body(request)
                    .retrieve()
                    .body(Map.class);

            if (response == null ||
                    response.get("response") == null) {

                throw new IllegalStateException(
                        "Ollama returned an empty response");
            }

            String sql =
                    response.get("response").toString().trim();

            // Remove Markdown code fences if Ollama returns them
            sql = sql.replaceAll(
                    "(?is)^```(?:sql)?\\s*", "");

            sql = sql.replaceAll(
                    "(?is)\\s*```$", "");

            return sql.trim();

        } catch (RestClientException exception) {

            throw new IllegalStateException(
                    "Unable to communicate with Ollama. "
                            + "Check whether Ollama is running.",
                    exception);
        }
    }
}
