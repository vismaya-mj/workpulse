
package com.workpulse.workpulse.service;

import com.workpulse.workpulse.model.SqlQueryHistory;
import com.workpulse.workpulse.repository.SqlQueryHistoryRepository;

import org.springframework.stereotype.Service;
import java.util.List;

@Service
public class SqlQueryHistoryService {

    private final SqlQueryHistoryRepository repository;

    public SqlQueryHistoryService(SqlQueryHistoryRepository repository) {
        this.repository = repository;
    }

    public SqlQueryHistory saveHistory(SqlQueryHistory history) {
        return repository.save(history);
    }

    public List<SqlQueryHistory> getAllHistory() {
        return repository.findAll(
                org.springframework.data.domain.Sort
                        .by(org.springframework.data.domain.Sort.Direction.DESC, "executedAt")
        );
    }

    public void deleteHistory(Long id) {
        repository.deleteById(id);
    }

    public void clearHistory() {
        repository.deleteAll();
    }
}
