package com.campus.issuetracker.repository;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.campus.issuetracker.domain.Issue;
import com.campus.issuetracker.domain.IssuePriority;
import com.campus.issuetracker.domain.IssueStatus;
import com.campus.issuetracker.service.IssueNotFoundException;
import com.campus.issuetracker.service.IssueQuery;
import com.campus.issuetracker.service.IssueService;
import com.campus.issuetracker.web.dto.IssueCreateRequest;
import com.campus.issuetracker.web.dto.IssueResponse;
import com.campus.issuetracker.web.dto.IssueUpdateRequest;
import com.campus.issuetracker.web.dto.PagedResponse;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Import;

@DataJpaTest
@Import(IssueService.class)
class IssueRepositoryTest {

    @Autowired
    private IssueService service;

    @Autowired
    private IssueRepository repository;

    @BeforeEach
    void seed() {
        repository.saveAll(List.of(
                new Issue("Wi-Fi outage in library", "No wireless signal on floor 2",
                        IssueStatus.IN_PROGRESS, IssuePriority.HIGH),
                new Issue("Wi-Fi slow in dorm", "Connection drops every evening",
                        IssueStatus.OPEN, IssuePriority.MEDIUM),
                new Issue("Broken projector", "Science hall room 204",
                        IssueStatus.OPEN, IssuePriority.LOW)));
    }

    @Test
    void filtersByStatusAndSearchesTitleOrDescription() {
        PagedResponse<IssueResponse> byStatus = service.list(
                IssueQuery.parse("OPEN", null, "0", "10", "title", "asc"));
        assertThat(byStatus.totalElements()).isEqualTo(2);
        assertThat(byStatus.items()).extracting(IssueResponse::title)
                .containsExactly("Broken projector", "Wi-Fi slow in dorm");

        PagedResponse<IssueResponse> bySearch = service.list(
                IssueQuery.parse(null, "wi-fi", "0", "10", "createdAt", "desc"));
        assertThat(bySearch.totalElements()).isEqualTo(2);

        PagedResponse<IssueResponse> byDescription = service.list(
                IssueQuery.parse(null, "science hall", "0", "10", "createdAt", "desc"));
        assertThat(byDescription.totalElements()).isEqualTo(1);
        assertThat(byDescription.items().get(0).title()).isEqualTo("Broken projector");
    }

    @Test
    void paginatesAndSortsResults() {
        PagedResponse<IssueResponse> firstPage = service.list(
                IssueQuery.parse(null, null, "0", "2", "title", "asc"));

        assertThat(firstPage.items()).hasSize(2);
        assertThat(firstPage.totalElements()).isEqualTo(3);
        assertThat(firstPage.totalPages()).isEqualTo(2);
        assertThat(firstPage.last()).isFalse();
        assertThat(firstPage.sort()).isEqualTo("title,asc");

        PagedResponse<IssueResponse> secondPage = service.list(
                IssueQuery.parse(null, null, "1", "2", "title", "asc"));
        assertThat(secondPage.items()).hasSize(1);
        assertThat(secondPage.last()).isTrue();
    }

    @Test
    void returnsEmptyPageWhenNoIssuesMatch() {
        PagedResponse<IssueResponse> result = service.list(
                IssueQuery.parse(null, "no-such-keyword", "0", "10", null, null));

        assertThat(result.items()).isEmpty();
        assertThat(result.totalElements()).isZero();
        assertThat(result.totalPages()).isZero();
        assertThat(result.last()).isTrue();
    }

    @Test
    void treatsSearchWildcardsAsLiteralCharacters() {
        IssueResponse created = service.create(new IssueCreateRequest(
                "100% broken AC", "Needs repair", null, null));

        PagedResponse<IssueResponse> literal = service.list(
                IssueQuery.parse(null, "100%", "0", "10", null, null));
        assertThat(literal.items()).extracting(IssueResponse::id).containsExactly(created.id());

        PagedResponse<IssueResponse> wildcard = service.list(
                IssueQuery.parse(null, "%", "0", "10", null, null));
        assertThat(wildcard.items()).extracting(IssueResponse::id).containsExactly(created.id());
    }

    @Test
    void createsUpdatesAndDeletesWithTimestamps() throws InterruptedException {
        IssueResponse created = service.create(new IssueCreateRequest(
                "  Leaky faucet  ", "  Drips all night  ", null, null));
        assertThat(created.title()).isEqualTo("Leaky faucet");
        assertThat(created.status()).isEqualTo(IssueStatus.OPEN);
        assertThat(created.priority()).isEqualTo(IssuePriority.MEDIUM);
        assertThat(created.createdAt()).isNotNull();
        assertThat(created.updatedAt()).isNotNull();

        Thread.sleep(5);
        IssueResponse updated = service.update(created.id(), new IssueUpdateRequest(
                null, null, IssueStatus.CLOSED, IssuePriority.HIGH));
        assertThat(updated.title()).isEqualTo("Leaky faucet");
        assertThat(updated.status()).isEqualTo(IssueStatus.CLOSED);
        assertThat(updated.priority()).isEqualTo(IssuePriority.HIGH);
        assertThat(updated.createdAt()).isEqualTo(created.createdAt());
        assertThat(updated.updatedAt()).isAfter(created.updatedAt());

        service.delete(created.id());
        assertThat(repository.findById(created.id())).isEmpty();
    }

    @Test
    void throwsNotFoundForMissingIssueOnUpdateAndDelete() {
        assertThatThrownBy(() -> service.update(9999L, new IssueUpdateRequest(
                "New title", null, null, null)))
                .isInstanceOf(IssueNotFoundException.class);
        assertThatThrownBy(() -> service.delete(9999L))
                .isInstanceOf(IssueNotFoundException.class);
        assertThatThrownBy(() -> service.getById(9999L))
                .isInstanceOf(IssueNotFoundException.class);
    }
}
