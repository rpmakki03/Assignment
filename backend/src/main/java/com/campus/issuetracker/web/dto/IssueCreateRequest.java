package com.campus.issuetracker.web.dto;

import com.campus.issuetracker.domain.IssuePriority;
import com.campus.issuetracker.domain.IssueStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record IssueCreateRequest(
        @NotBlank(message = "title is required")
        @Size(max = 120, message = "title must be at most 120 characters")
        String title,

        @NotBlank(message = "description is required")
        @Size(max = 2000, message = "description must be at most 2000 characters")
        String description,

        IssueStatus status,

        IssuePriority priority) {
}
