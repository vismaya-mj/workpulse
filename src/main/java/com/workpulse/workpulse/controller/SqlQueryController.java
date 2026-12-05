
package com.workpulse.workpulse.controller;

import com.workpulse.workpulse.service.SqlQueryService;

import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/sql")
@CrossOrigin(origins = "http://localhost:5173")
public class SqlQueryController {

    private final SqlQueryService sqlQueryService;

    public SqlQueryController(SqlQueryService sqlQueryService) {
        this.sqlQueryService = sqlQueryService;
    }

    @PostMapping("/execute")
    public List<Map<String, Object>> executeQuery(
            @RequestBody Map<String, String> request) {

        String query = request.get("query");

        return sqlQueryService.executeQuery(query);
    }
}
