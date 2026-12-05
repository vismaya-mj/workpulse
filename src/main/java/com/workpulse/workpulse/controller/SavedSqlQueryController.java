
package com.workpulse.workpulse.controller;


import com.workpulse.workpulse.service.SavedSqlQueryService;
import com.workpulse.workpulse.model.SavedSqlQuery;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/sql/saved")
@CrossOrigin(origins = "http://localhost:5173")
public class SavedSqlQueryController {

    private final SavedSqlQueryService service;

    public SavedSqlQueryController(SavedSqlQueryService service) {
        this.service = service;
    }

    @PostMapping
    public SavedSqlQuery saveQuery(@RequestBody SavedSqlQuery savedQuery) {
        return service.saveQuery(savedQuery);
    }

    @GetMapping
    public List<SavedSqlQuery> getAllQueries() {
        return service.getAllQueries();
    }

    @DeleteMapping("/{id}")
    public void deleteQuery(@PathVariable Long id) {
        service.deleteQuery(id);
    }
}
