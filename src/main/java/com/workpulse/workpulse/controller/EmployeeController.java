package com.workpulse.workpulse.controller;

import com.workpulse.workpulse.entity.Employee;
import com.workpulse.workpulse.repository.EmployeeRepository;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/employees")
public class EmployeeController {

    private final EmployeeRepository repository;

    public EmployeeController(EmployeeRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public List<Employee> getAllEmployees() {
        return repository.findAll();
    }

    @PostMapping
    public Employee createEmployee(
            @RequestBody Employee employee) {

        return repository.save(employee);
    }
}