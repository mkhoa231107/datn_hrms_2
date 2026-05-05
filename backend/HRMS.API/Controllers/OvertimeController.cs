using HRMS.Application.DTOs.Overtime;
using HRMS.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System;
using System.Collections.Generic;
using System.Security.Claims;
using System.Threading.Tasks;

namespace HRMS.API.Controllers
{
    [Authorize]
    [ApiController]
    [Route("api/[controller]")]
    public class OvertimeController : ControllerBase
    {
        private readonly IOvertimeService _overtimeService;

        public OvertimeController(IOvertimeService overtimeService)
        {
            _overtimeService = overtimeService;
        }

        private int GetUserId() => int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)?.Value);
        private int GetEmployeeId() => int.Parse(User.FindFirst("EmployeeId")?.Value ?? "0");

        [HttpGet("plans")]
        public async Task<IActionResult> GetPlans([FromQuery] int? departmentId, [FromQuery] int? month, [FromQuery] int? year)
        {
            var plans = await _overtimeService.GetPlansAsync(departmentId, month, year);
            return Ok(plans);
        }

        [HttpPost("plans")]
        [Authorize(Roles = "Admin,DepartmentManager")]
        public async Task<IActionResult> CreatePlan([FromBody] CreateOvertimePlanDto dto)
        {
            var plan = await _overtimeService.CreatePlanAsync(dto, GetUserId());
            return Ok(plan);
        }

        [HttpPost("plans/{id}/publish")]
        [Authorize(Roles = "Admin,DepartmentManager")]
        public async Task<IActionResult> PublishPlan(int id)
        {
            var result = await _overtimeService.PublishPlanAsync(id);
            if (!result) return NotFound();
            return Ok(new { message = "Kế hoạch đã được công bố." });
        }

        [HttpDelete("plans/{id}")]
        [Authorize(Roles = "Admin,DepartmentManager")]
        public async Task<IActionResult> DeletePlan(int id)
        {
            var result = await _overtimeService.DeletePlanAsync(id);
            if (!result) return BadRequest(new { message = "Không thể xoá kế hoạch này (có thể đã công bố hoặc không tồn tại)." });
            return Ok(new { message = "Đã xoá kế hoạch thành công." });
        }

        [HttpGet("grid")]
        [Authorize(Roles = "Admin,DepartmentManager,DepartmentHead")]
        public async Task<IActionResult> GetGrid([FromQuery] int departmentId, [FromQuery] int month, [FromQuery] int year)
        {
            var grid = await _overtimeService.GetAssignmentGridAsync(departmentId, month, year);
            return Ok(grid);
        }

        [HttpPost("bulk-assign")]
        [Authorize(Roles = "Admin,DepartmentManager,DepartmentHead")]
        public async Task<IActionResult> BulkAssign([FromBody] BulkAssignDto dto)
        {
            var result = await _overtimeService.BulkAssignAsync(dto, GetEmployeeId());
            if (!result) return BadRequest();
            return Ok(new { message = "Đã lưu phân bổ thành công." });
        }

        [HttpGet("my-schedule")]
        public async Task<IActionResult> GetMySchedule([FromQuery] DateTime fromDate, [FromQuery] DateTime toDate)
        {
            var schedule = await _overtimeService.GetMyScheduleAsync(GetEmployeeId(), fromDate, toDate);
            return Ok(schedule);
        }

        [HttpPost("assignments/{id}/confirm")]
        public async Task<IActionResult> ConfirmAssignment(int id)
        {
            var result = await _overtimeService.ConfirmAssignmentAsync(id, GetEmployeeId());
            if (!result) return BadRequest();
            return Ok(new { message = "Đã xác nhận thành công." });
        }
    }
}
