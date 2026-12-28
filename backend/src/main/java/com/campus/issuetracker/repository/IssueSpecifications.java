package com.campus.issuetracker.repository;

import com.campus.issuetracker.domain.Issue;
import com.campus.issuetracker.domain.IssueStatus;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.springframework.data.jpa.domain.Specification;

/** Type-safe dynamic filtering for the issue list, including literal (non-wildcard) search. */
public final class IssueSpecifications {

    private static final char ESCAPE = '\\';

    private IssueSpecifications() {
    }

    public static Specification<Issue> filter(IssueStatus status, String search) {
        return (Root<Issue> root, CriteriaQuery<?> query, CriteriaBuilder cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (search != null && !search.isBlank()) {
                String escaped = search.trim().toLowerCase(Locale.ROOT)
                        .replace("\\", "\\\\")
                        .replace("%", "\\%")
                        .replace("_", "\\_");
                String pattern = "%" + escaped + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("title")), pattern, ESCAPE),
                        cb.like(cb.lower(root.get("description")), pattern, ESCAPE)));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }
}
