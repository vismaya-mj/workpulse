
package com.workpulse.workpulse.controller;

import com.workpulse.workpulse.model.DataSourceRequest;
import com.workpulse.workpulse.service.DataSourceService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/datasources")
@CrossOrigin(origins = "http://localhost:5173")
public class DataSourceController {

    private final DataSourceService dataSourceService;

    public DataSourceController(DataSourceService dataSourceService) {
        this.dataSourceService = dataSourceService;
    }

    // GET: List all saved data sources
    @GetMapping
    public ResponseEntity<List<Map<String, Object>>> getAll() {
        return ResponseEntity.ok(dataSourceService.getAll());
    }

    // POST: Save a new data source
    @PostMapping
    public ResponseEntity<Map<String, Object>> save(
            @RequestBody DataSourceRequest request) {

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(dataSourceService.save(request));
    }

    // POST: Test a database connection without saving
    @PostMapping("/test")
    public ResponseEntity<Map<String, String>> testConnection(
            @RequestBody DataSourceRequest request) {

        Map<String, String> result =
                dataSourceService.testConnection(request);

        if ("failed".equals(result.get("status"))) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(result);
        }

        return ResponseEntity.ok(result);
    }

    // DELETE: Remove a saved data source
    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, String>> delete(
            @PathVariable Long id) {

        dataSourceService.delete(id);

        return ResponseEntity.ok(
                Map.of("message", "Data source deleted successfully")
        );
    }
}
