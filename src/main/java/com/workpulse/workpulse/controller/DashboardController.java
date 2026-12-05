
package com.workpulse.workpulse.controller;

import com.workpulse.workpulse.repository.EmployeeRepository;
import com.workpulse.workpulse.repository.AttendanceRepository;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
public class DashboardController {

    private final EmployeeRepository employeeRepository;
    private final AttendanceRepository attendanceRepository;

    public DashboardController(
            EmployeeRepository employeeRepository,
            AttendanceRepository attendanceRepository) {

        this.employeeRepository = employeeRepository;
        this.attendanceRepository = attendanceRepository;
    }

    @GetMapping("/api/dashboard")
    public Map<String, Object> dashboard() {

        long totalEmployees = employeeRepository.count();

        return Map.of(
                "totalEmployees", totalEmployees,
                "presentToday", 28,
                "onLeave", 2,
                "absent", 1
        );
    }

    @GetMapping("/api/dashboard/attendance-trend")
    public Map<String, Object> attendanceTrend() {

        LocalDate today = LocalDate.now();
        LocalDate startDate = today.minusDays(6);

        List<Object[]> records =
                attendanceRepository.getAttendanceTrend(startDate);

        Map<LocalDate, Map<String, Object>> dailyData =
                new LinkedHashMap<>();

        for (int i = 0; i < 7; i++) {

            LocalDate date = startDate.plusDays(i);

            Map<String, Object> day = new LinkedHashMap<>();

            day.put("date", date.toString());
            day.put("present", 0L);
            day.put("absent", 0L);
            day.put("leave", 0L);

            dailyData.put(date, day);
        }

        for (Object[] record : records) {

            LocalDate date = (LocalDate) record[0];
            String status = ((String) record[1]).toLowerCase();
            long count = ((Number) record[2]).longValue();

            Map<String, Object> day = dailyData.get(date);

            if (day != null && day.containsKey(status)) {
                day.put(status, count);
            }
        }

        List<Map<String, Object>> trend =
                new ArrayList<>(dailyData.values());

        return Map.of("attendanceTrend", trend);
    }
}
