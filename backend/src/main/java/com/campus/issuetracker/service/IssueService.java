package com.campus.issuetracker.service;

import com.campus.issuetracker.domain.Issue;
import com.campus.issuetracker.repository.IssueRepository;
import com.campus.issuetracker.repository.IssueSpecifications;
import com.campus.issuetracker.web.dto.IssueCreateRequest;
import com.campus.issuetracker.web.dto.IssueResponse;
import com.campus.issuetracker.web.dto.IssueUpdateRequest;
import com.campus.issuetracker.web.dto.PagedResponse;
import java.util.Locale;
import org.springframework.data.domain.Page;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class IssueService {

    private final IssueRepository repository;

    public IssueService(IssueRepository repository) {
        this.repository = repository;
    }

    public PagedResponse<IssueResponse> list(IssueQuery query) {
        Page<Issue> result = repository.findAll(
                IssueSpecifications.filter(query.status(), query.search()),
                query.toPageable());
        String sort = query.sortBy() + "," + query.direction().name().toLowerCase(Locale.ROOT);
        return new PagedResponse<>(
                result.getContent().stream().map(IssueResponse::from).toList(),
                result.getNumber(),
                result.getSize(),
                result.getTotalElements(),
                result.getTotalPages(),
                result.isLast(),
                sort);
    }

    public IssueResponse getById(Long id) {
        return IssueResponse.from(findById(id));
    }

    @Transactional
    public IssueResponse create(IssueCreateRequest request) {
        Issue issue = new Issue(request.title().trim(), request.description().trim(),
                request.status(), request.priority());
        return IssueResponse.from(repository.save(issue));
    }

    @Transactional
    public IssueResponse update(Long id, IssueUpdateRequest request) {
        Issue issue = findById(id);
        if (request.title() != null) {
            issue.setTitle(request.title().trim());
        }
        if (request.description() != null) {
            issue.setDescription(request.description().trim());
        }
        if (request.status() != null) {
            issue.setStatus(request.status());
        }
        if (request.priority() != null) {
            issue.setPriority(request.priority());
        }
        // Flush so @PreUpdate refreshes updated_at before the response is built.
        return IssueResponse.from(repository.saveAndFlush(issue));
    }

    @Transactional
    public void delete(Long id) {
        Issue issue = findById(id);
        repository.delete(issue);
    }

    private Issue findById(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new IssueNotFoundException(id));
    }
}
