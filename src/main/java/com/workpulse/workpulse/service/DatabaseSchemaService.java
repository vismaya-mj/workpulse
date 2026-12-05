
package com.workpulse.workpulse.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Set;
import java.util.Locale;

@Service
public class DatabaseSchemaService {

    private final JdbcTemplate jdbcTemplate;

    public DatabaseSchemaService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public String getDatabaseSchema() {

        String sql = """
                SELECT
                    TABLE_NAME,
                    COLUMN_NAME,
                    DATA_TYPE
                FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_SCHEMA = DATABASE()
                ORDER BY TABLE_NAME, ORDINAL_POSITION
                """;

        List<Map<String, Object>> columns =
                jdbcTemplate.queryForList(sql);

        StringBuilder schema = new StringBuilder();

        String currentTable = "";

        for (Map<String, Object> column : columns) {

            String tableName =
                    column.get("TABLE_NAME").toString();

            String columnName =
                    column.get("COLUMN_NAME").toString();

            String dataType =
                    column.get("DATA_TYPE").toString();

            if (!tableName.equals(currentTable)) {

                currentTable = tableName;

                schema.append("\n\nTable: ")
                        .append(tableName)
                        .append("\nColumns:\n");
            }

            schema.append("- ")
                    .append(columnName)
                    .append(" (")
                    .append(dataType)
                    .append(")\n");
        }

        return schema.toString();
    }

    public Map<String, Set<String>> getAllowedTableColumns() {

        String sql = """
            SELECT TABLE_NAME, COLUMN_NAME
            FROM INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE()
              AND TABLE_NAME IN (
                  'employees',
                  'employee_work_logs'
              )
            ORDER BY TABLE_NAME, ORDINAL_POSITION
            """;

        List<Map<String, Object>> columns =
                jdbcTemplate.queryForList(sql);

        Map<String, Set<String>> schema = new HashMap<>();

        for (Map<String, Object> column : columns) {

            String tableName =
                    column.get("TABLE_NAME").toString()
                            .toLowerCase(Locale.ROOT);

            String columnName =
                    column.get("COLUMN_NAME").toString()
                            .toLowerCase(Locale.ROOT);

            schema.computeIfAbsent(
                    tableName,
                    key -> new HashSet<>()
            ).add(columnName);
        }

        return schema;
    }
}
