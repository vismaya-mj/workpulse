
package com.workpulse.workpulse.repository;

import com.workpulse.workpulse.model.SqlQueryHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface SqlQueryHistoryRepository
        extends JpaRepository<SqlQueryHistory, Long> {
}
