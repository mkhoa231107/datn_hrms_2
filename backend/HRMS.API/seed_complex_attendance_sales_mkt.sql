BEGIN TRANSACTION;

-- 1. XÓA DỮ LIỆU CŨ CỦA PHÒNG KD & MKT TRONG THÁNG 5 ĐỂ SEED MỚI
DELETE FROM TimeAttendanceRecords 
WHERE [Date] BETWEEN '2026-05-01' AND '2026-05-31'
AND EmployeeId IN (SELECT Id FROM Employees WHERE DepartmentId IN (1, 2, 5, 6, 7, 8));

-- Tạo bảng tạm lưu danh sách nhân viên đích
SELECT Id, FullName INTO #TargetEmployees FROM Employees WHERE DepartmentId IN (1, 2, 5, 6, 7, 8) AND IsActive = 1;

-- Tạo bảng tạm lưu danh sách ngày
CREATE TABLE #DateRange ([Date] DATE);
DECLARE @StartDate DATE = '2026-05-01';
DECLARE @EndDate DATE = '2026-05-25';
WHILE @StartDate <= @EndDate
BEGIN
    INSERT INTO #DateRange VALUES (@StartDate);
    SET @StartDate = DATEADD(DAY, 1, @StartDate);
END

-- INSERT CHECK-IN
INSERT INTO TimeAttendanceRecords (EmployeeId, [Date], [Timestamp], [Type], [Location], DeviceInfo, CreatedAt)
SELECT 
    e.Id, 
    d.[Date],
    CASE 
        -- 80% đi sớm (07:45 - 07:59), 20% đi trễ (08:01 - 08:15)
        WHEN ABS(CHECKSUM(NEWID())) % 100 < 80 
        THEN DATEADD(SECOND, -1 * (ABS(CHECKSUM(NEWID())) % 900), CAST(CONCAT(FORMAT(d.[Date], 'yyyy-MM-dd'), ' 08:00:00') AS DATETIME2))
        ELSE DATEADD(SECOND, (ABS(CHECKSUM(NEWID())) % 900), CAST(CONCAT(FORMAT(d.[Date], 'yyyy-MM-dd'), ' 08:00:00') AS DATETIME2))
    END,
    'CheckIn', N'Văn phòng', 'FaceID Terminal', GETUTCDATE()
FROM #TargetEmployees e
CROSS JOIN #DateRange d
WHERE DATEPART(DW, d.[Date]) <> 1;

-- INSERT CHECK-OUT
INSERT INTO TimeAttendanceRecords (EmployeeId, [Date], [Timestamp], [Type], [Location], DeviceInfo, CreatedAt)
SELECT 
    e.Id, 
    d.[Date],
    CASE 
        -- 40% Về đúng giờ (17:00 - 17:15)
        WHEN ABS(CHECKSUM(NEWID())) % 100 < 40 
        THEN DATEADD(SECOND, (ABS(CHECKSUM(NEWID())) % 900), CAST(CONCAT(FORMAT(d.[Date], 'yyyy-MM-dd'), ' 17:00:00') AS DATETIME2))
        -- 40% Tăng ca vừa (18:30 - 19:30)
        WHEN ABS(CHECKSUM(NEWID())) % 100 < 80 
        THEN DATEADD(SECOND, (ABS(CHECKSUM(NEWID())) % 3600), CAST(CONCAT(FORMAT(d.[Date], 'yyyy-MM-dd'), ' 18:30:00') AS DATETIME2))
        -- 20% Tăng ca muộn (20:00 - 21:30)
        ELSE DATEADD(SECOND, (ABS(CHECKSUM(NEWID())) % 5400), CAST(CONCAT(FORMAT(d.[Date], 'yyyy-MM-dd'), ' 20:00:00') AS DATETIME2))
    END,
    'CheckOut', N'Văn phòng', 'FaceID Terminal', GETUTCDATE()
FROM #TargetEmployees e
CROSS JOIN #DateRange d
WHERE DATEPART(DW, d.[Date]) <> 1;

DROP TABLE #TargetEmployees;
DROP TABLE #DateRange;

COMMIT TRANSACTION;
