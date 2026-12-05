
package com.workpulse.workpulse.repository;

import com.workpulse.workpulse.entity.Attendance;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;

public interface AttendanceRepository extends JpaRepository<Attendance, Long> {

    @Query("""
        SELECT a.attendanceDate, a.status, COUNT(a)
        FROM Attendance a
        WHERE a.attendanceDate >= :startDate
        GROUP BY a.attendanceDate, a.status
        ORDER BY a.attendanceDate
    """)
    List<Object[]> getAttendanceTrend(@Param("startDate") LocalDate startDate);
}
