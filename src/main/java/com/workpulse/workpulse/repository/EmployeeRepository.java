package com.workpulse.workpulse.repository;

import com.workpulse.workpulse.entity.Employee;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EmployeeRepository
        extends JpaRepository<Employee, Long> {
}