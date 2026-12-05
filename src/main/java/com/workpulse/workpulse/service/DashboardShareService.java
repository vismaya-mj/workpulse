
package com.workpulse.workpulse.service;


import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.workpulse.workpulse.entity.DashboardShare;
import com.workpulse.workpulse.repository.DashboardShareRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.Map;

@Service
public class DashboardShareService {

    private final DashboardShareRepository repository;
    private final ObjectMapper objectMapper;
    private final SecureRandom secureRandom = new SecureRandom();

    public DashboardShareService(
            DashboardShareRepository repository,
            ObjectMapper objectMapper) {
        this.repository = repository;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public DashboardShare createShare(
            String dashboardName,
            Map<String, Object> dashboardData,
            int expiryDays) {

        if (dashboardName == null || dashboardName.isBlank()) {
            throw new IllegalArgumentException("Dashboard name is required.");
        }

        if (dashboardData == null || dashboardData.isEmpty()) {
            throw new IllegalArgumentException("Dashboard data is required.");
        }

        if (expiryDays != 1 && expiryDays != 7 && expiryDays != 30) {
            throw new IllegalArgumentException(
                    "Expiry must be 1, 7, or 30 days.");
        }

        try {
            DashboardShare share = new DashboardShare();

            byte[] tokenBytes = new byte[32];
            secureRandom.nextBytes(tokenBytes);

            share.setToken(
                    Base64.getUrlEncoder()
                            .withoutPadding()
                            .encodeToString(tokenBytes)
            );

            share.setDashboardName(dashboardName);
            share.setDashboardData(
                    objectMapper.writeValueAsString(dashboardData)
            );
            share.setExpiresAt(LocalDateTime.now().plusDays(expiryDays));

            return repository.save(share);

        } catch (JsonProcessingException exception) {
            throw new IllegalArgumentException(
                    "Unable to serialize dashboard data.", exception);
        }
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getSharedDashboard(String token) {

        DashboardShare share = repository.findByToken(token)
                .orElseThrow(() ->
                        new IllegalArgumentException("Share link not found."));

        if (share.isRevoked()) {
            throw new IllegalArgumentException("This share link has been revoked.");
        }

        if (!share.getExpiresAt().isAfter(LocalDateTime.now())) {
            throw new IllegalArgumentException("This share link has expired.");
        }

        try {
            return objectMapper.readValue(
                    share.getDashboardData(),
                    objectMapper.getTypeFactory()
                            .constructMapType(Map.class, String.class, Object.class)
            );
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException(
                    "Unable to read shared dashboard data.", exception);
        }
    }

    @Transactional
    public void revokeShare(String token) {

        DashboardShare share = repository.findByToken(token)
                .orElseThrow(() ->
                        new IllegalArgumentException("Share link not found."));

        share.setRevoked(true);
        repository.save(share);
    }
}
