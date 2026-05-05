BEGIN TRANSACTION;

-- 1. XÓA LỊCH CŨ CỦA NĂM 2026 ĐỂ TRÁNH TRÙNG LẶP
DELETE FROM WorkSchedules WHERE YEAR(WorkingDate) = 2026;

-- 2. TẠO LỊCH HÀNH CHÍNH (HC) CHO KINH DOANH, MARKETING VÀ QC
-- Các phòng ban: SALES (1,5,6), MKT (2,7,8), PRD-QA (9)
INSERT INTO WorkSchedules (EmployeeId, WorkingDate, WorkShiftId, PeriodId, Note, CreatedAt, UpdatedAt)
SELECT 
    e.Id, 
    d.[Date], 
    1, -- ID của ca Hành chính (HC)
    p.Id, 
    N'Lịch Hành chính cố định 2026',
    GETUTCDATE(),
    GETUTCDATE()
FROM Employees e
CROSS JOIN (
    -- Tạo danh sách ngày trong năm 2026 (loại trừ Chủ Nhật)
    SELECT DATEADD(DAY, n, '2026-01-01') AS [Date]
    FROM (SELECT TOP 366 ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) - 1 AS n FROM (SELECT 1 AS x UNION ALL SELECT 1) AS a CROSS JOIN (SELECT 1 AS x UNION ALL SELECT 1) AS b CROSS JOIN (SELECT 1 AS x UNION ALL SELECT 1) AS c CROSS JOIN (SELECT 1 AS x UNION ALL SELECT 1) AS d CROSS JOIN (SELECT 1 AS x UNION ALL SELECT 1) AS e CROSS JOIN (SELECT 1 AS x UNION ALL SELECT 1) AS f CROSS JOIN (SELECT 1 AS x UNION ALL SELECT 1) AS g CROSS JOIN (SELECT 1 AS x UNION ALL SELECT 1) AS h CROSS JOIN (SELECT 1 AS x UNION ALL SELECT 1) AS i) AS Numbers
    WHERE n <= 365 AND DATEADD(DAY, n, '2026-01-01') <= '2026-12-31'
    AND DATEPART(WEEKDAY, DATEADD(DAY, n, '2026-01-01')) <> 1 
) d
JOIN SchedulePeriods p ON d.[Date] >= p.StartDate AND d.[Date] <= p.EndDate
WHERE e.DepartmentId IN (1, 2, 5, 6, 7, 8, 9)
AND e.IsActive = 1;

-- 3. TẠO LỊCH XOAY CA CHO XƯỞNG SẢN XUẤT (PRD-ASS)
-- Xoay vòng Ca 1 (3), Ca 2 (5), Ca 3 (6) mỗi 2 tuần/lần
INSERT INTO WorkSchedules (EmployeeId, WorkingDate, WorkShiftId, PeriodId, Note, CreatedAt, UpdatedAt)
SELECT 
    e.Id, 
    d.[Date],
    CASE 
        WHEN ((e.Id % 3) + (DATEDIFF(WEEK, '2026-01-01', d.[Date]) / 2)) % 3 = 0 THEN 3 -- Ca 1
        WHEN ((e.Id % 3) + (DATEDIFF(WEEK, '2026-01-01', d.[Date]) / 2)) % 3 = 1 THEN 5 -- Ca 2
        ELSE 6 -- Ca 3
    END,
    p.Id,
    N'Lịch xoay ca 2 tuần/lần',
    GETUTCDATE(),
    GETUTCDATE()
FROM Employees e
CROSS JOIN (
    SELECT DATEADD(DAY, n, '2026-01-01') AS [Date]
    FROM (SELECT TOP 366 ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) - 1 AS n FROM (SELECT 1 AS x UNION ALL SELECT 1) AS a CROSS JOIN (SELECT 1 AS x UNION ALL SELECT 1) AS b CROSS JOIN (SELECT 1 AS x UNION ALL SELECT 1) AS c CROSS JOIN (SELECT 1 AS x UNION ALL SELECT 1) AS d CROSS JOIN (SELECT 1 AS x UNION ALL SELECT 1) AS e CROSS JOIN (SELECT 1 AS x UNION ALL SELECT 1) AS f CROSS JOIN (SELECT 1 AS x UNION ALL SELECT 1) AS g CROSS JOIN (SELECT 1 AS x UNION ALL SELECT 1) AS h CROSS JOIN (SELECT 1 AS x UNION ALL SELECT 1) AS i) AS Numbers
    WHERE n <= 365 AND DATEADD(DAY, n, '2026-01-01') <= '2026-12-31'
    AND DATEPART(WEEKDAY, DATEADD(DAY, n, '2026-01-01')) <> 1
) d
JOIN SchedulePeriods p ON d.[Date] >= p.StartDate AND d.[Date] <= p.EndDate
WHERE e.DepartmentId = 10 
AND e.IsActive = 1;

COMMIT TRANSACTION;
