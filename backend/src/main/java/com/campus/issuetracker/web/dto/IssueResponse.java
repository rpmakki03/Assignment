package com.campus.issuetracker.web.dto;

import com.campus.issuetracker.domain.Issue;
import com.campus.issuetracker.domain.IssuePriority;
import com.campus.issuetracker.domain.IssueStatus;
import java.time.Instant;

public record IssueResponse(
        Long id,
        String title,
        String description,
        IssueStatus status,
        IssuePriority priority,
        Instant createdAt,
        Instant updatedAt) {

    public static IssueResponse from(Issue issue) {
        return new IssueResponse(
                issue.getId(),
                issue.getTitle(),
                issue.getDescription(),
                issue.getStatus(),
                issue.getPriority(),
                issue.getCreatedAt(),
                issue.getUpdatedAt());
    }
}
