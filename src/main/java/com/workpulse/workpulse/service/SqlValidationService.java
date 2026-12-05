
package com.workpulse.workpulse.service;

import net.sf.jsqlparser.schema.Column;
import net.sf.jsqlparser.expression.Expression;
import net.sf.jsqlparser.expression.ExpressionVisitorAdapter;
import net.sf.jsqlparser.parser.CCJSqlParserUtil;
import net.sf.jsqlparser.statement.Statement;
import net.sf.jsqlparser.statement.select.FromItem;
import net.sf.jsqlparser.statement.select.Join;
import net.sf.jsqlparser.statement.select.OrderByElement;
import net.sf.jsqlparser.statement.select.PlainSelect;
import net.sf.jsqlparser.statement.select.SelectItem;
import net.sf.jsqlparser.schema.Column;
import net.sf.jsqlparser.schema.Table;

import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

@Service
public class SqlValidationService {

    private final DatabaseSchemaService databaseSchemaService;

    public SqlValidationService(
            DatabaseSchemaService databaseSchemaService) {
        this.databaseSchemaService = databaseSchemaService;
    }

    private static final Pattern FORBIDDEN_OPERATIONS =
            Pattern.compile(
                    "(?i)\\b(INTO\\s+OUTFILE|INTO\\s+DUMPFILE|" +
                            "LOAD_FILE|SLEEP|BENCHMARK|GET_LOCK|" +
                            "RELEASE_LOCK|FOR\\s+UPDATE|" +
                            "LOCK\\s+IN\\s+SHARE\\s+MODE)\\b"
            );

    private static final Pattern SQL_COMMENTS =
            Pattern.compile(
                    "(?s)/\\*.*?\\*/|--[^\\r\\n]*|#[^\\r\\n]*"
            );

    private static final Pattern USER_VARIABLES =
            Pattern.compile("@[a-zA-Z0-9_]+");

    public String validateSql(String sql) {

        if (sql == null || sql.trim().isEmpty()) {
            throw new IllegalArgumentException(
                    "SQL query cannot be empty"
            );
        }

        String cleanSql = sql.trim();

        if (SQL_COMMENTS.matcher(cleanSql).find()) {
            throw new IllegalArgumentException(
                    "SQL comments are not allowed"
            );
        }

        if (FORBIDDEN_OPERATIONS.matcher(cleanSql).find()) {
            throw new IllegalArgumentException(
                    "Query contains a restricted SQL operation"
            );
        }

        if (USER_VARIABLES.matcher(cleanSql).find()) {
            throw new IllegalArgumentException(
                    "SQL user variables are not allowed"
            );
        }

        try {

            var statements =
                    CCJSqlParserUtil.parseStatements(cleanSql);

            if (statements == null ||
                    statements.getStatements().size() != 1) {
                throw new IllegalArgumentException(
                        "Only one SQL statement is allowed"
                );
            }

            Statement statement =
                    statements.getStatements().get(0);

            if (!(statement instanceof PlainSelect)) {
                throw new IllegalArgumentException(
                        "Only simple SELECT queries are supported"
                );
            }

            PlainSelect select = (PlainSelect) statement;

            Map<String, Set<String>> schema =
                    databaseSchemaService.getAllowedTableColumns();

            Map<String, String> aliases =
                    new HashMap<>();

            // Register the main table
            registerTable(
                    select.getFromItem(),
                    aliases,
                    schema
            );

            // Register JOIN tables
            if (select.getJoins() != null) {

                for (Join join : select.getJoins()) {

                    registerTable(
                            join.getRightItem(),
                            aliases,
                            schema
                    );
                }
            }

            // Validate SELECT columns
            for (SelectItem<?> item : select.getSelectItems()) {
                validateExpression(
                        item.getExpression(),
                        aliases,
                        schema
                );
            }

            // Validate WHERE
            validateExpression(
                    select.getWhere(),
                    aliases,
                    schema
            );

            // Validate HAVING
            validateExpression(
                    select.getHaving(),
                    aliases,
                    schema
            );

            // Validate JOIN conditions
            if (select.getJoins() != null) {

                for (Join join : select.getJoins()) {

                    if (join.getOnExpressions() != null) {

                        for (Expression expression :
                                join.getOnExpressions()) {

                            validateExpression(
                                    expression,
                                    aliases,
                                    schema
                            );
                        }
                    }

                    if (join.getUsingColumns() != null) {

                        for (Column column :
                                join.getUsingColumns()) {

                            validateExpression(
                                    column,
                                    aliases,
                                    schema
                            );
                        }
                    }
                }
            }

// Validate GROUP BY
            if (select.getGroupBy() != null &&
                    select.getGroupBy().getGroupByExpressions() != null) {

                for (Object groupByItem :
                        select.getGroupBy().getGroupByExpressions()) {

                    if (groupByItem instanceof Expression expression) {

                        validateExpression(
                                expression,
                                aliases,
                                schema
                        );
                    }
                }
            }

            // Validate ORDER BY
            if (select.getOrderByElements() != null) {

                for (OrderByElement orderBy :
                        select.getOrderByElements()) {

                    validateExpression(
                            orderBy.getExpression(),
                            aliases,
                            schema
                    );
                }
            }

            return cleanSql;

        } catch (IllegalArgumentException exception) {

            throw exception;

        } catch (Exception exception) {

            throw new IllegalArgumentException(
                    "Invalid SQL query: " + exception.getMessage(),
                    exception
            );
        }
    }

    private void registerTable(
            FromItem fromItem,
            Map<String, String> aliases,
            Map<String, Set<String>> schema) {

        if (!(fromItem instanceof Table)) {
            throw new IllegalArgumentException(
                    "Only approved database tables are supported"
            );
        }

        Table table = (Table) fromItem;

        String tableName =
                normalize(table.getName());

        if (!schema.containsKey(tableName)) {
            throw new IllegalArgumentException(
                    "Table is not allowed: " + tableName
            );
        }

        String alias = table.getAlias() != null
                ? normalize(table.getAlias().getName())
                : tableName;

        if (aliases.containsKey(alias)) {
            throw new IllegalArgumentException(
                    "Duplicate table alias: " + alias
            );
        }

        aliases.put(alias, tableName);
    }

    private void validateExpression(
            Expression expression,
            Map<String, String> aliases,
            Map<String, Set<String>> schema) {

        if (expression == null) {
            return;
        }

        expression.accept(
                new ExpressionVisitorAdapter<Void>() {

                    @Override
                    public <S> Void visit(
                            Column column,
                            S context) {

                        validateColumn(
                                column,
                                aliases,
                                schema
                        );

                        return null;
                    }
                },
                null
        );
    }

    private void validateColumn(
            Column column,
            Map<String, String> aliases,
            Map<String, Set<String>> schema) {

        String columnName =
                normalize(column.getColumnName());

        String qualifier = column.getTable() != null
                ? normalize(column.getTable().getName())
                : "";

        if (!qualifier.isEmpty()) {

            String actualTable = aliases.get(qualifier);

            if (actualTable == null) {
                throw new IllegalArgumentException(
                        "Unknown table alias: " + qualifier
                );
            }

            if (!schema.get(actualTable).contains(columnName)) {
                throw new IllegalArgumentException(
                        "Column '" + columnName +
                                "' does not exist in table '" +
                                actualTable + "'"
                );
            }

            return;
        }

        // Resolve unqualified columns
        String matchedTable = null;

        for (Map.Entry<String, String> entry :
                aliases.entrySet()) {

            String tableName = entry.getValue();

            if (schema.get(tableName).contains(columnName)) {

                if (matchedTable != null) {
                    throw new IllegalArgumentException(
                            "Ambiguous column: " + columnName
                    );
                }

                matchedTable = tableName;
            }
        }

        if (matchedTable == null) {
            throw new IllegalArgumentException(
                    "Unknown column: " + columnName
            );
        }
    }

    private String normalize(String value) {
        return value
                .replace("`", "")
                .toLowerCase(Locale.ROOT);
    }
}
