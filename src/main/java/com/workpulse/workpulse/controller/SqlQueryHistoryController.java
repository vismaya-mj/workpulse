
package com.workpulse.workpulse.controller;

import com.workpulse.workpulse.model.SqlQueryHistory;
import com.workpulse.workpulse.service.SqlQueryHistoryService;

import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/sql/history")
@CrossOrigin(origins = "http://localhost:5173")
public class SqlQueryHistoryController {

    private final SqlQueryHistoryService service;

    public SqlQueryHistoryController(SqlQueryHistoryService service) {
        this.service = service;
    }

    @GetMapping
    public List<SqlQueryHistory> getAllHistory() {
        return service.getAllHistory();
    }

    @DeleteMapping("/{id}")
    public void deleteHistory(@PathVariable Long id) {
        service.deleteHistory(id);
    }

    @DeleteMapping
    public void clearHistory() {
        service.clearHistory();
    }
}
