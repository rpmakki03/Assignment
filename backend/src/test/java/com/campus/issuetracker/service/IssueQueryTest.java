package com.campus.issuetracker.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.campus.issuetracker.domain.IssueStatus;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Sort;

class IssueQueryTest {

    @Test
    void appliesDefaultsWhenAllParametersAreAbsent() {
        IssueQuery query = IssueQuery.parse(null, null, null, null, null, null);

        assertThat(query.status()).isNull();
        assertThat(query.page()).isZero();
        assertThat(query.size()).isEqualTo(10);
        assertThat(query.sortBy()).isEqualTo("createdAt");
        assertThat(query.direction()).isEqualTo(Sort.Direction.DESC);
        assertThat(query.toPageable().getSort()).isEqualTo(Sort.by(Sort.Direction.DESC, "createdAt"));
    }

    @Test
    void parsesCaseInsensitiveStatusAndSortDirection() {
        IssueQuery query = IssueQuery.parse("in_progress", "wifi", "2", "25", "title", "ASC");

        assertThat(query.status()).isEqualTo(IssueStatus.IN_PROGRESS);
        assertThat(query.search()).isEqualTo("wifi");
        assertThat(query.page()).isEqualTo(2);
        assertThat(query.size()).isEqualTo(25);
        assertThat(query.sortBy()).isEqualTo("title");
        assertThat(query.direction()).isEqualTo(Sort.Direction.ASC);
    }

    @Test
    void rejectsInvalidStatusPageSizeAndSortFields() {
        assertThatThrownBy(() -> IssueQuery.parse("UNKNOWN", null, null, null, null, null))
                .isInstanceOf(InvalidQueryParameterException.class);
        assertThatThrownBy(() -> IssueQuery.parse(null, null, "-1", null, null, null))
                .isInstanceOf(InvalidQueryParameterException.class);
        assertThatThrownBy(() -> IssueQuery.parse(null, null, "0", "101", null, null))
                .isInstanceOf(InvalidQueryParameterException.class);
        assertThatThrownBy(() -> IssueQuery.parse(null, null, null, "0", null, null))
                .isInstanceOf(InvalidQueryParameterException.class);
        assertThatThrownBy(() -> IssueQuery.parse(null, null, null, null, "description", null))
                .isInstanceOf(InvalidQueryParameterException.class);
        assertThatThrownBy(() -> IssueQuery.parse(null, null, null, null, null, "sideways"))
                .isInstanceOf(InvalidQueryParameterException.class);
        assertThatThrownBy(() -> IssueQuery.parse(null, null, "abc", null, null, null))
                .isInstanceOf(InvalidQueryParameterException.class);
    }
}
