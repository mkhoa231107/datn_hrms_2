using HRMS.Application.DTOs.Overtime;
using HRMS.Application.Interfaces;
using HRMS.Domain.Entities;
using HRMS.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace HRMS.Infrastructure.Services
{
    public class OvertimeService : IOvertimeService
    {
        private readonly HRMSDbContext _context;
        private readonly IEmailService _emailService;

        public OvertimeService(HRMSDbContext context, IEmailService emailService)
        {
            _context = context;
            _emailService = emailService;
        }

        public async Task<IEnumerable<OvertimePlanDto>> GetPlansAsync(int? departmentId, int? month, int? year)
        {
            var query = _context.OvertimePlans
                .Include(p => p.Department)
                .AsQueryable();

            if (departmentId.HasValue)
            {
                var allDeptIds = await _context.Departments
                    .Where(d => d.Id == departmentId.Value || d.ParentDepartmentId == departmentId.Value || (d.ParentDepartmentId.HasValue && _context.Departments.Any(parent => parent.Id == departmentId.Value && parent.Id == d.ParentDepartmentId)))
                    .Select(d => d.Id)
                    .ToListAsync();
                
                // Simplified hierarchical fetch: self + direct children
                var directChildrenIds = await _context.Departments
                    .Where(d => d.ParentDepartmentId == departmentId.Value || d.Id == departmentId.Value)
                    .Select(d => d.Id)
                    .ToListAsync();

                query = query.Where(p => directChildrenIds.Contains(p.DepartmentId));
            }
            
            if (month.HasValue)
                query = query.Where(p => p.Month == month.Value);
            
            if (year.HasValue)
                query = query.Where(p => p.Year == year.Value);

            var plans = await query.OrderByDescending(p => p.Year).ThenByDescending(p => p.Month).ToListAsync();

            return plans.Select(p => new OvertimePlanDto
            {
                Id = p.Id,
                DepartmentId = p.DepartmentId,
                DepartmentName = p.Department.DepartmentName,
                Month = p.Month,
                Year = p.Year,
                TotalBudgetHours = p.TotalBudgetHours,
                Status = p.Status,
                Description = p.Description,
                CreatedAt = p.CreatedAt
            });
        }

        public async Task<OvertimePlanDto> CreatePlanAsync(CreateOvertimePlanDto dto, int userId)
        {
            // Check if plan already exists for this dept/month/year
            var existing = await _context.OvertimePlans
                .AnyAsync(p => p.DepartmentId == dto.DepartmentId && p.Month == dto.Month && p.Year == dto.Year);
            
            if (existing)
            {
                throw new InvalidOperationException($"Bộ phận này đã có kế hoạch cho tháng {dto.Month}/{dto.Year}.");
            }

            var plan = new OvertimePlan
            {
                DepartmentId = dto.DepartmentId,
                Month = dto.Month,
                Year = dto.Year,
                TotalBudgetHours = dto.TotalBudgetHours,
                Description = dto.Description,
                CreatedById = userId,
                Status = "Draft",
                CreatedAt = DateTime.UtcNow
            };

            _context.OvertimePlans.Add(plan);
            await _context.SaveChangesAsync();

            var dept = await _context.Departments.FindAsync(dto.DepartmentId);

            return new OvertimePlanDto
            {
                Id = plan.Id,
                DepartmentId = plan.DepartmentId,
                DepartmentName = dept?.DepartmentName ?? "Unknown",
                Month = plan.Month,
                Year = plan.Year,
                TotalBudgetHours = plan.TotalBudgetHours,
                Status = plan.Status,
                Description = plan.Description,
                CreatedAt = plan.CreatedAt
            };
        }

        public async Task<bool> PublishPlanAsync(int planId)
        {
            var plan = await _context.OvertimePlans.FindAsync(planId);
            if (plan == null) return false;

            plan.Status = "Approved";
            await _context.SaveChangesAsync();
            return true;
        }

        public async Task<bool> DeletePlanAsync(int planId)
        {
            var plan = await _context.OvertimePlans
                .Include(p => p.Assignments)
                .FirstOrDefaultAsync(p => p.Id == planId);
            
            if (plan == null) return false;
            if (plan.Status != "Draft") return false;

            _context.OvertimePlans.Remove(plan);
            await _context.SaveChangesAsync();
            return true;
        }

        public async Task<OvertimeGridDto> GetAssignmentGridAsync(int departmentId, int month, int year)
        {
            var employees = await _context.Employees
                .Where(e => e.DepartmentId == departmentId && e.IsActive)
                .ToListAsync();

            var daysInMonth = DateTime.DaysInMonth(year, month);
            var startDate = new DateTime(year, month, 1);
            var endDate = new DateTime(year, month, daysInMonth);

            var assignments = await _context.OvertimeAssignments
                .Where(a => a.Employee.DepartmentId == departmentId && a.Date >= startDate && a.Date <= endDate)
                .ToListAsync();

            var grid = new OvertimeGridDto();
            for (int d = 1; d <= daysInMonth; d++)
            {
                grid.Columns.Add($"{d}/{month}");
            }

            foreach (var emp in employees)
            {
                var row = new OvertimeGridRowDto
                {
                    EmployeeId = emp.Id,
                    EmployeeName = emp.FullName
                };

                for (int d = 1; d <= daysInMonth; d++)
                {
                    var date = new DateTime(year, month, d);
                    var assign = assignments.FirstOrDefault(a => a.EmployeeId == emp.Id && a.Date.Date == date.Date);
                    row.DailyValues.Add(assign?.AssignedMaxHours ?? 0);
                }
                grid.Rows.Add(row);
            }

            return grid;
        }

        public async Task<bool> BulkAssignAsync(BulkAssignDto dto, int assignedById)
        {
            var plan = await _context.OvertimePlans.FindAsync(dto.PlanId);
            if (plan == null) return false;

            foreach (var item in dto.Assignments)
            {
                var existing = await _context.OvertimeAssignments
                    .FirstOrDefaultAsync(a => a.EmployeeId == item.EmployeeId && a.Date.Date == item.Date.Date);

                if (existing != null)
                {
                    if (item.Hours > 0)
                    {
                        existing.AssignedMaxHours = item.Hours;
                        existing.AssignedById = assignedById;
                        existing.UpdatedAt = DateTime.UtcNow;
                        existing.OvertimePlanId = dto.PlanId;
                    }
                    else
                    {
                        _context.OvertimeAssignments.Remove(existing);
                    }
                }
                else if (item.Hours > 0)
                {
                    _context.OvertimeAssignments.Add(new OvertimeAssignment
                    {
                        OvertimePlanId = dto.PlanId,
                        EmployeeId = item.EmployeeId,
                        Date = item.Date.Date,
                        AssignedMaxHours = item.Hours,
                        AssignedById = assignedById,
                        CreatedAt = DateTime.UtcNow
                    });
                }
            }

            await _context.SaveChangesAsync();

            // 5. Send notifications to employees
            try
            {
                var fullPlan = await _context.OvertimePlans
                    .Include(p => p.Department)
                    .FirstOrDefaultAsync(p => p.Id == dto.PlanId);

                var employeeIds = dto.Assignments.Select(a => a.EmployeeId).Distinct().ToList();
                var employees = await _context.Employees
                    .Where(e => employeeIds.Contains(e.Id))
                    .ToListAsync();

                foreach (var emp in employees)
                {
                    var empAssignments = dto.Assignments.Where(a => a.EmployeeId == emp.Id && a.Hours > 0).ToList();
                    if (!empAssignments.Any()) continue;

                    string emailTo = !string.IsNullOrEmpty(emp.PersonalEmail) ? emp.PersonalEmail : emp.Email;
                    if (string.IsNullOrEmpty(emailTo)) continue;

                    string subject = $"[TechVN] Thông báo lịch tăng ca tháng {plan.Month}/{plan.Year}";
                    string body = $@"
                        <h3>Chào {emp.FullName},</h3>
                        <p>Bạn đã được phân công lịch tăng ca cho tháng {plan.Month}/{plan.Year} tại bộ phận {fullPlan?.Department?.DepartmentName}.</p>
                        <p><b>Chi tiết các ngày tăng ca:</b></p>
                        <ul>";
                    
                    foreach (var item in empAssignments.OrderBy(a => a.Date))
                    {
                        body += $"<li>Ngày {item.Date:dd/MM/yyyy}: <b>{item.Hours} giờ</b></li>";
                    }

                    body += $@"
                        </ul>
                        <p>Vui lòng đăng nhập vào hệ thống để xác nhận lịch làm việc.</p>
                        <br/>
                        <p>Trân trọng,</p>
                        <p><b>Ban Quản lý {fullPlan?.Department?.DepartmentName}</b></p>";

                    await _emailService.SendEmailAsync(emailTo, subject, body);
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"❌ Error sending OT notifications: {ex.Message}");
            }

            return true;
        }

        public async Task<IEnumerable<OvertimeAssignmentDto>> GetMyScheduleAsync(int employeeId, DateTime fromDate, DateTime toDate)
        {
            var assignments = await _context.OvertimeAssignments
                .Include(a => a.AssignedBy)
                .Where(a => a.EmployeeId == employeeId && a.Date >= fromDate.Date && a.Date <= toDate.Date)
                .OrderBy(a => a.Date)
                .ToListAsync();

            return assignments.Select(a => new OvertimeAssignmentDto
            {
                Id = a.Id,
                EmployeeId = a.EmployeeId,
                EmployeeName = "", // Self
                Date = a.Date,
                AssignedMaxHours = a.AssignedMaxHours,
                AssignedBy = a.AssignedBy?.FullName ?? "System",
                IsConfirmed = a.IsConfirmed
            });
        }

        public async Task<bool> ConfirmAssignmentAsync(int assignmentId, int employeeId)
        {
            var assignment = await _context.OvertimeAssignments.FindAsync(assignmentId);
            if (assignment == null || assignment.EmployeeId != employeeId) return false;

            assignment.IsConfirmed = true;
            assignment.ConfirmedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();
            return true;
        }
    }
}
