using System;
using System.Collections.Generic;

namespace HRMS.Application.DTOs.Overtime
{
    public class OvertimePlanDto
    {
        public int Id { get; set; }
        public int DepartmentId { get; set; }
        public string DepartmentName { get; set; }
        public int Month { get; set; }
        public int Year { get; set; }
        public decimal TotalBudgetHours { get; set; }
        public string Status { get; set; }
        public string Description { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    public class CreateOvertimePlanDto
    {
        public int DepartmentId { get; set; }
        public int Month { get; set; }
        public int Year { get; set; }
        public decimal TotalBudgetHours { get; set; }
        public string Description { get; set; }
    }

    public class OvertimeAssignmentDto
    {
        public int Id { get; set; }
        public int EmployeeId { get; set; }
        public string EmployeeName { get; set; }
        public DateTime Date { get; set; }
        public decimal AssignedMaxHours { get; set; }
        public string AssignedBy { get; set; }
        public bool IsConfirmed { get; set; }
    }

    public class OvertimeGridDto
    {
        public List<string> Columns { get; set; } = new List<string>();
        public List<OvertimeGridRowDto> Rows { get; set; } = new List<OvertimeGridRowDto>();
    }

    public class OvertimeGridRowDto
    {
        public int EmployeeId { get; set; }
        public string EmployeeName { get; set; }
        public List<decimal> DailyValues { get; set; } = new List<decimal>();
    }

    public class BulkAssignDto
    {
        public int PlanId { get; set; }
        public List<AssignmentItemDto> Assignments { get; set; }
    }

    public class AssignmentItemDto
    {
        public int EmployeeId { get; set; }
        public DateTime Date { get; set; }
        public decimal Hours { get; set; }
    }
}
