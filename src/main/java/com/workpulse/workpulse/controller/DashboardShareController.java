
package com.workpulse.workpulse.controller;

import com.workpulse.workpulse.entity.DashboardShare;
import com.workpulse.workpulse.service.DashboardShareService;
import org.springframework.web.bind.annotation.*;
import org.springframework.beans.factory.annotation.Value;
import java.util.Map;

@RestController
@RequestMapping("/api/dashboard-shares")
public class DashboardShareController {

    private final DashboardShareService shareService;
    @Value("${workpulse.frontend.url:http://localhost:5173}")
    private String frontendUrl;

    public DashboardShareController(DashboardShareService shareService) {
        this.shareService = shareService;
    }

    // Create a shareable dashboard link
    @PostMapping
    public Map<String, Object> createShare(
            @RequestBody Map<String, Object> request) {

        String dashboardName =
                (String) request.get("dashboardName");

        Object dashboardDataObject = request.get("dashboardData");

        if (!(dashboardDataObject instanceof Map<?, ?>)) {
            throw new IllegalArgumentException(
                    "Valid dashboard data is required.");
        }

        @SuppressWarnings("unchecked")
        Map<String, Object> dashboardData =
                (Map<String, Object>) dashboardDataObject;

        Object expiryObject = request.get("expiryDays");

        if (!(expiryObject instanceof Number)) {
            throw new IllegalArgumentException(
                    "Expiry days must be a number.");
        }

        int expiryDays = ((Number) expiryObject).intValue();

        DashboardShare share = shareService.createShare(
                dashboardName,
                dashboardData,
                expiryDays
        );

        return Map.of(
                "token", share.getToken(),
                "shareUrl",
                frontendUrl + "/shared-dashboard/" + share.getToken(),
                "expiresAt", share.getExpiresAt().toString()
        );
    }

    // View a shared dashboard
    @GetMapping("/{token}")
    public Map<String, Object> getSharedDashboard(
            @PathVariable String token) {

        return shareService.getSharedDashboard(token);
    }

    // Revoke a shareable link
    @DeleteMapping("/{token}")
    public Map<String, String> revokeShare(
            @PathVariable String token) {

        shareService.revokeShare(token);

        return Map.of(
                "message", "Dashboard share link revoked successfully."
        );
    }
}
