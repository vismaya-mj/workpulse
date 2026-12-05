
package com.workpulse.workpulse.repository;

import com.workpulse.workpulse.entity.DataSource;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DataSourceRepository
        extends JpaRepository<DataSource, Long> {
}
