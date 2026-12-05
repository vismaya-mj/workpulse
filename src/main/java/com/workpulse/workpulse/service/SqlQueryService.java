
package com.workpulse.workpulse.service;

import com.workpulse.workpulse.model.SqlQueryHistory;
import org.springframework.jdbc.core.ColumnMapRowMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;

@Service
public class SqlQueryService {

    private final JdbcTemplate jdbcTemplate;
    private final SqlValidationService sqlValidationService;
    private final SqlQueryHistoryService historyService;

    public SqlQueryService(
            JdbcTemplate jdbcTemplate,
            SqlValidationService sqlValidationService,
            SqlQueryHistoryService historyService) {

        this.jdbcTemplate = jdbcTemplate;
        this.sqlValidationService = sqlValidationService;
        this.historyService = historyService;
    }

    public List<Map<String, Object>> executeQuery(String query) {

        long startTime = System.nanoTime();

        try {
            String validatedSql = sqlValidationService.validateSql(query);

            List<Map<String, Object>> results = jdbcTemplate.query(
                    validatedSql,
                    preparedStatement -> {
                        preparedStatement.setMaxRows(100);
                        preparedStatement.setQueryTimeout(10);
                    },
                    new ColumnMapRowMapper()
            );

            long executionTime =
                    (System.nanoTime() - startTime) / 1_000_000;

            SqlQueryHistory history = new SqlQueryHistory();
            history.setQuery(query);
            history.setExecutionStatus("SUCCESS");
            history.setExecutionTimeMs(executionTime);

            historyService.saveHistory(history);

            return results;

        } catch (RuntimeException exception) {

            long executionTime =
                    (System.nanoTime() - startTime) / 1_000_000;

            SqlQueryHistory history = new SqlQueryHistory();
            history.setQuery(query == null ? "" : query);
            history.setExecutionStatus("FAILED");
            history.setExecutionTimeMs(executionTime);
            history.setErrorMessage(exception.getMessage());

            historyService.saveHistory(history);

            throw exception;
        }
    }
}
