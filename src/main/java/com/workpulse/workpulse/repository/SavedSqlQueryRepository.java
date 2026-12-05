package com.workpulse.workpulse.repository;

import com.workpulse.workpulse.model.SavedSqlQuery;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SavedSqlQueryRepository
        extends JpaRepository<SavedSqlQuery, Long> {
}