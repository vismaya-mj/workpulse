
package com.workpulse.workpulse.controller;

import com.workpulse.workpulse.service.SavedDashboardService;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/saved-dashboards")
public class SavedDashboardController {

    private final SavedDashboardService dashboardService;

    public SavedDashboardController(
            SavedDashboardService dashboardService
    ) {
        this.dashboardService = dashboardService;
    }

    @GetMapping
    public List<Map<String, Object>> getDashboards(
            Authentication authentication
    ) {
        return dashboardService.getDashboards(
                authentication.getName()
        );
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> saveDashboard(
            @RequestBody Map<String, Object> dashboardData,
            Authentication authentication
    ) {
        return dashboardService.saveDashboard(
                authentication.getName(),
                dashboardData
        );
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteDashboard(
            @PathVariable Long id,
            Authentication authentication
    ) {
        dashboardService.deleteDashboard(
                authentication.getName(),
                id
        );
    }
}