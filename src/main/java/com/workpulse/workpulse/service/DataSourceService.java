
package com.workpulse.workpulse.service;

import com.workpulse.workpulse.entity.DataSource;
import com.workpulse.workpulse.model.DataSourceRequest;
import com.workpulse.workpulse.repository.DataSourceRepository;

import org.springframework.stereotype.Service;

import org.springframework.jdbc.datasource.DriverManagerDataSource;

import java.sql.Connection;
import java.util.List;
import java.util.Map;

@Service
public class DataSourceService {

    private final DataSourceRepository repository;
    private final PasswordEncryptionService encryptionService;

    public DataSourceService(
            DataSourceRepository repository,
            PasswordEncryptionService encryptionService) {

        this.repository = repository;
        this.encryptionService = encryptionService;
    }

    private String getDriver(String type) {
        return switch (type.toUpperCase()) {
            case "MYSQL" -> "com.mysql.cj.jdbc.Driver";
            case "POSTGRESQL" -> "org.postgresql.Driver";
            case "SQL SERVER" -> "com.microsoft.sqlserver.jdbc.SQLServerDriver";
            default -> throw new IllegalArgumentException(
                    "Unsupported database type: " + type);
        };
    }

    private String getUrl(DataSourceRequest request) {
        String host = request.getHost();
        int port = request.getPort();
        String database = request.getDatabaseName();

        return switch (request.getType().toUpperCase()) {
            case "MYSQL" ->
                    "jdbc:mysql://" + host + ":" + port + "/" + database;
            case "POSTGRESQL" ->
                    "jdbc:postgresql://" + host + ":" + port + "/" + database;
            case "SQL SERVER" ->
                    "jdbc:sqlserver://" + host + ":" + port
                            + ";databaseName=" + database
                            + ";encrypt=true;trustServerCertificate=true";
            default -> throw new IllegalArgumentException(
                    "Unsupported database type");
        };
    }

    private void validate(DataSourceRequest request) {
        if (request.getName() == null || request.getName().isBlank()
                || request.getType() == null || request.getType().isBlank()
                || request.getHost() == null || request.getHost().isBlank()
                || request.getPort() == null
                || request.getPort() < 1 || request.getPort() > 65535
                || request.getDatabaseName() == null
                || request.getDatabaseName().isBlank()
                || request.getUsername() == null
                || request.getUsername().isBlank()) {

            throw new IllegalArgumentException(
                    "Please provide all required connection details");
        }

        getDriver(request.getType());
    }

    private DriverManagerDataSource buildConnection(
            DataSourceRequest request) throws Exception {

        DriverManagerDataSource dataSource =
                new DriverManagerDataSource();

        dataSource.setDriverClassName(getDriver(request.getType()));
        dataSource.setUrl(getUrl(request));
        dataSource.setUsername(request.getUsername());
        dataSource.setPassword(request.getPassword());

        return dataSource;
    }

    public Map<String, String> testConnection(
            DataSourceRequest request) {

        try {
            validate(request);

            try (Connection connection =
                         buildConnection(request).getConnection()) {

                if (connection.isValid(5)) {
                    return Map.of(
                            "status", "success",
                            "message", "Database connection successful");
                }
            }

            return Map.of(
                    "status", "failed",
                    "message", "Database connection could not be verified");

        } catch (Exception e) {
            return Map.of(
                    "status", "failed",
                    "message", "Connection failed. Check your connection details and database availability.");
        }
    }

    public List<Map<String, Object>> getAll() {
        return repository.findAll().stream()
                .map(source -> Map.<String, Object>of(
                        "id", source.getId(),
                        "name", source.getName(),
                        "type", source.getType(),
                        "host", source.getHost(),
                        "port", source.getPort(),
                        "databaseName", source.getDatabaseName(),
                        "username", source.getUsername(),
                        "createdAt", source.getCreatedAt()
                ))
                .toList();
    }

    public Map<String, Object> save(DataSourceRequest request) {
        validate(request);

        if (request.getPassword() == null
                || request.getPassword().isBlank()) {
            throw new IllegalArgumentException("Password is required");
        }

        DataSource source = new DataSource();

        source.setName(request.getName());
        source.setType(request.getType().toUpperCase());
        source.setHost(request.getHost());
        source.setPort(request.getPort());
        source.setDatabaseName(request.getDatabaseName());
        source.setUsername(request.getUsername());
        source.setEncryptedPassword(
                encryptionService.encrypt(request.getPassword()));

        repository.save(source);

        return Map.of(
                "message", "Data source saved successfully",
                "id", source.getId()
        );
    }

    public void delete(Long id) {
        if (!repository.existsById(id)) {
            throw new IllegalArgumentException("Data source not found");
        }

        repository.deleteById(id);
    }
}
