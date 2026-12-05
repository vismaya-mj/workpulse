package com.workpulse.workpulse.service;

import com.workpulse.workpulse.model.SavedSqlQuery;
import com.workpulse.workpulse.repository.SavedSqlQueryRepository;

import org.springframework.stereotype.Service;
import java.util.List;

@Service
public class SavedSqlQueryService {

    private final SavedSqlQueryRepository repository;

    public SavedSqlQueryService(SavedSqlQueryRepository repository) {
        this.repository = repository;
    }

    public SavedSqlQuery saveQuery(SavedSqlQuery savedQuery) {
        return repository.save(savedQuery);
    }

    public List<SavedSqlQuery> getAllQueries() {
        return repository.findAll();
    }

    public void deleteQuery(Long id) {
        repository.deleteById(id);
    }
}