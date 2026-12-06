
package com.workpulse.workpulse.repository;

import com.workpulse.workpulse.entity.SavedDashboard;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SavedDashboardRepository
        extends JpaRepository<SavedDashboard, Long> {

    List<SavedDashboard> findAllByOwnerEmailOrderByUpdatedAtDesc(
            String ownerEmail
    );

    Optional<SavedDashboard> findByOwnerEmailAndDashboardId(
            String ownerEmail,
            String dashboardId
    );

    Optional<SavedDashboard> findByOwnerEmailAndId(
            String ownerEmail,
            Long id
    );
}