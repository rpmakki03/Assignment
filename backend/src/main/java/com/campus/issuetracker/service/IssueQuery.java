package com.campus.issuetracker.service;

import com.campus.issuetracker.domain.IssueStatus;
import java.util.Arrays;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

/** Parsed and validated parameters for GET /api/issues. */
public record IssueQuery(
        IssueStatus status,
        String search,
        int page,
        int size,
        String sortBy,
        Sort.Direction direction) {

    public static final int DEFAULT_SIZE = 10;
    public static final int MAX_SIZE = 100;

    private static final Map<String, String> SORT_FIELDS = Map.of(
            "id", "id",
            "title", "title",
            "status", "status",
            "priority", "priority",
            "createdAt", "createdAt",
            "updatedAt", "updatedAt");

    public static IssueQuery parse(String status, String search, String page,
                                   String size, String sortBy, String sortDir) {
        IssueStatus parsedStatus = null;
        if (status != null && !status.isBlank()) {
            try {
                parsedStatus = IssueStatus.valueOf(status.trim().toUpperCase(Locale.ROOT));
            } catch (IllegalArgumentException ex) {
                throw new InvalidQueryParameterException("status must be one of "
                        + Arrays.toString(IssueStatus.values()));
            }
        }

        int parsedPage = parseNonNegativeInt(page, "page", 0);
        int parsedSize = parseNonNegativeInt(size, "size", DEFAULT_SIZE);
        if (parsedSize < 1 || parsedSize > MAX_SIZE) {
            throw new InvalidQueryParameterException("size must be between 1 and " + MAX_SIZE);
        }

        String parsedSortBy = sortBy == null || sortBy.isBlank() ? "createdAt" : sortBy.trim();
        String entityField = SORT_FIELDS.get(parsedSortBy);
        if (entityField == null) {
            throw new InvalidQueryParameterException("sortBy must be one of "
                    + SORT_FIELDS.keySet().stream().sorted().collect(Collectors.toList()));
        }

        String directionText = sortDir == null || sortDir.isBlank() ? "desc" : sortDir.trim().toLowerCase(Locale.ROOT);
        Sort.Direction parsedDirection = switch (directionText) {
            case "asc" -> Sort.Direction.ASC;
            case "desc" -> Sort.Direction.DESC;
            default -> throw new InvalidQueryParameterException("sortDir must be 'asc' or 'desc'");
        };

        return new IssueQuery(parsedStatus, search, parsedPage, parsedSize, parsedSortBy, parsedDirection);
    }

    private static int parseNonNegativeInt(String value, String name, int defaultValue) {
        if (value == null || value.isBlank()) {
            return defaultValue;
        }
        try {
            int parsed = Integer.parseInt(value.trim());
            if (parsed < 0) {
                throw new InvalidQueryParameterException(name + " must be >= 0");
            }
            return parsed;
        } catch (NumberFormatException ex) {
            throw new InvalidQueryParameterException(name + " must be an integer");
        }
    }

    public Pageable toPageable() {
        return PageRequest.of(page, size, Sort.by(direction, sortBy));
    }
}
