using HRMS.Application.DTOs.Overtime;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace HRMS.Application.Interfaces
{
    public interface IOvertimeService
    {
        Task<IEnumerable<OvertimePlanDto>> GetPlansAsync(int? departmentId, int? month, int? year);
        Task<OvertimePlanDto> CreatePlanAsync(CreateOvertimePlanDto dto, int userId);
        Task<bool> PublishPlanAsync(int planId);
        Task<bool> DeletePlanAsync(int planId);
        Task<OvertimeGridDto> GetAssignmentGridAsync(int departmentId, int month, int year);
        Task<bool> BulkAssignAsync(BulkAssignDto dto, int assignedById);
        
        Task<IEnumerable<OvertimeAssignmentDto>> GetMyScheduleAsync(int employeeId, DateTime fromDate, DateTime toDate);
        Task<bool> ConfirmAssignmentAsync(int assignmentId, int employeeId);
    }
}
