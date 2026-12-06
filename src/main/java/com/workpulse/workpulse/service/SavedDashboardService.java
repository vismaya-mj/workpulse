
package com.workpulse.workpulse.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.workpulse.workpulse.entity.SavedDashboard;
import com.workpulse.workpulse.repository.SavedDashboardRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;

@Service
public class SavedDashboardService {

    private final SavedDashboardRepository repository;
    private final ObjectMapper objectMapper;

    public SavedDashboardService(
            SavedDashboardRepository repository,
            ObjectMapper objectMapper
    ) {
        this.repository = repository;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getDashboards(String ownerEmail) {

        return repository
                .findAllByOwnerEmailOrderByUpdatedAtDesc(ownerEmail)
                .stream()
                .map(this::toDashboardMap)
                .toList();
    }

    @Transactional
    public Map<String, Object> saveDashboard(
            String ownerEmail,
            Map<String, Object> dashboardData
    ) {

        if (ownerEmail == null || ownerEmail.isBlank()) {
            throw new IllegalArgumentException("Authenticated owner is required.");
        }

        if (dashboardData == null || dashboardData.isEmpty()) {
            throw new IllegalArgumentException("Dashboard data is required.");
        }

        Object idObject = dashboardData.get("id");
        Object nameObject = dashboardData.get("name");

        if (idObject == null || idObject.toString().isBlank()) {
            throw new IllegalArgumentException("Dashboard ID is required.");
        }

        if (nameObject == null || nameObject.toString().isBlank()) {
            throw new IllegalArgumentException("Dashboard name is required.");
        }

        String dashboardId = idObject.toString();
        String dashboardName = nameObject.toString();

        if (dashboardId.length() > 100) {
            throw new IllegalArgumentException("Dashboard ID is too long.");
        }

        if (dashboardName.length() > 255) {
            throw new IllegalArgumentException("Dashboard name is too long.");
        }

        try {
            SavedDashboard dashboard = repository
                    .findByOwnerEmailAndDashboardId(
                            ownerEmail,
                            dashboardId
                    )
                    .orElseGet(SavedDashboard::new);

            dashboard.setDashboardId(dashboardId);
            dashboard.setOwnerEmail(ownerEmail);
            dashboard.setName(dashboardName);
            dashboard.setDashboardData(
                    objectMapper.writeValueAsString(dashboardData)
            );

            return toDashboardMap(repository.save(dashboard));

        } catch (JsonProcessingException exception) {
            throw new IllegalArgumentException(
                    "Unable to serialize dashboard data.",
                    exception
            );
        }
    }

    @Transactional
    public void deleteDashboard(String ownerEmail, Long id) {

        SavedDashboard dashboard = repository
                .findByOwnerEmailAndId(ownerEmail, id)
                .orElseThrow(() ->
                        new IllegalArgumentException("Dashboard not found."));

        repository.delete(dashboard);
    }

    private Map<String, Object> toDashboardMap(
            SavedDashboard dashboard
    ) {

        try {
            return objectMapper.readValue(
                    dashboard.getDashboardData(),
                    objectMapper.getTypeFactory()
                            .constructMapType(
                                    Map.class,
                                    String.class,
                                    Object.class
                            )
            );

        } catch (JsonProcessingException exception) {
            throw new IllegalStateException(
                    "Unable to read saved dashboard data.",
                    exception
            );
        }
    }
}