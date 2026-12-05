
package com.workpulse.workpulse.repository;

import com.workpulse.workpulse.entity.DashboardShare;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface DashboardShareRepository
        extends JpaRepository<DashboardShare, Long> {

    Optional<DashboardShare> findByToken(String token);
}
