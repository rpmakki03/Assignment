package com.campus.issuetracker.web.dto;

import com.campus.issuetracker.domain.IssuePriority;
import com.campus.issuetracker.domain.IssueStatus;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Partial update: any omitted field keeps its current value. */
public record IssueUpdateRequest(
        @Size(max = 120, message = "title must be at most 120 characters")
        @Pattern(regexp = ".*\\S.*", message = "title must not be blank")
        String title,

        @Size(max = 2000, message = "description must be at most 2000 characters")
        @Pattern(regexp = ".*\\S.*", message = "description must not be blank")
        String description,

        IssueStatus status,

        IssuePriority priority) {
}
