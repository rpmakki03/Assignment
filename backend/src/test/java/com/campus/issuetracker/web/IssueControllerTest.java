package com.campus.issuetracker.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.campus.issuetracker.config.SecurityConfig;
import com.campus.issuetracker.domain.IssuePriority;
import com.campus.issuetracker.domain.IssueStatus;
import com.campus.issuetracker.service.IssueNotFoundException;
import com.campus.issuetracker.service.IssueQuery;
import com.campus.issuetracker.service.IssueService;
import com.campus.issuetracker.web.dto.IssueCreateRequest;
import com.campus.issuetracker.web.dto.IssueResponse;
import com.campus.issuetracker.web.dto.IssueUpdateRequest;
import com.campus.issuetracker.web.dto.PagedResponse;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.Sort;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest({IssueController.class, HealthController.class})
@Import({GlobalExceptionHandler.class, SecurityConfig.class})
class IssueControllerTest {

    private static final IssueResponse SAMPLE = new IssueResponse(
            1L, "Broken projector", "Room 204 projector is dead",
            IssueStatus.OPEN, IssuePriority.HIGH, Instant.parse("2026-01-01T10:00:00Z"),
            Instant.parse("2026-01-01T10:00:00Z"));

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private IssueService service;

    @Test
    void unauthenticatedRequestReturns401Json() throws Exception {
        mockMvc.perform(get("/api/issues"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"))
                .andExpect(jsonPath("$.path").value("/api/issues"));
    }

    @Test
    @WithMockUser(roles = "STUDENT")
    void listPassesPaginationSortingAndFiltersToService() throws Exception {
        when(service.list(any(IssueQuery.class))).thenReturn(new PagedResponse<>(
                List.of(SAMPLE), 0, 10, 1, 1, true, "createdAt,desc"));

        mockMvc.perform(get("/api/issues")
                        .param("status", "open")
                        .param("q", "projector")
                        .param("page", "0")
                        .param("size", "10")
                        .param("sortBy", "title")
                        .param("sortDir", "asc"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].id").value(1))
                .andExpect(jsonPath("$.items[0].status").value("OPEN"))
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.totalPages").value(1))
                .andExpect(jsonPath("$.last").value(true))
                .andExpect(jsonPath("$.sort").value("createdAt,desc"));

        ArgumentCaptor<IssueQuery> captor = ArgumentCaptor.forClass(IssueQuery.class);
        verify(service).list(captor.capture());
        assertThat(captor.getValue().status()).isEqualTo(IssueStatus.OPEN);
        assertThat(captor.getValue().search()).isEqualTo("projector");
        assertThat(captor.getValue().size()).isEqualTo(10);
        assertThat(captor.getValue().sortBy()).isEqualTo("title");
        assertThat(captor.getValue().direction()).isEqualTo(Sort.Direction.ASC);
    }

    @Test
    @WithMockUser(roles = "STUDENT")
    void listReturnsEmptyPageGracefully() throws Exception {
        when(service.list(any(IssueQuery.class))).thenReturn(new PagedResponse<>(
                List.of(), 0, 10, 0, 0, true, "createdAt,desc"));

        mockMvc.perform(get("/api/issues").param("q", "nothing-matches"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items").isArray())
                .andExpect(jsonPath("$.items").isEmpty())
                .andExpect(jsonPath("$.totalElements").value(0))
                .andExpect(jsonPath("$.totalPages").value(0))
                .andExpect(jsonPath("$.last").value(true));
    }

    @Test
    @WithMockUser(roles = "STUDENT")
    void listRejectsInvalidQueryParametersWith400() throws Exception {
        mockMvc.perform(get("/api/issues").param("status", "BOGUS"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_QUERY_PARAMETER"))
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("status")));

        mockMvc.perform(get("/api/issues").param("size", "101"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_QUERY_PARAMETER"));

        mockMvc.perform(get("/api/issues").param("sortBy", "unknownColumn"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_QUERY_PARAMETER"));

        mockMvc.perform(get("/api/issues").param("sortDir", "sideways"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_QUERY_PARAMETER"));
    }

    @Test
    @WithMockUser(roles = "STUDENT")
    void createReturns201WithLocationHeader() throws Exception {
        when(service.create(any(IssueCreateRequest.class))).thenReturn(SAMPLE);

        mockMvc.perform(post("/api/issues")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"Broken projector","description":"Room 204 projector is dead",
                                 "status":"OPEN","priority":"HIGH"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", "http://localhost/api/issues/1"))
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.title").value("Broken projector"));

        ArgumentCaptor<IssueCreateRequest> captor = ArgumentCaptor.forClass(IssueCreateRequest.class);
        verify(service).create(captor.capture());
        assertThat(captor.getValue().title()).isEqualTo("Broken projector");
        assertThat(captor.getValue().priority()).isEqualTo(IssuePriority.HIGH);
    }

    @Test
    @WithMockUser(roles = "STUDENT")
    void createRejectsInvalidFieldsWithFieldErrors() throws Exception {
        mockMvc.perform(post("/api/issues")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"   ","description":""}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.fieldErrors.length()").value(2))
                .andExpect(jsonPath("$.fieldErrors[0].field").value("description"))
                .andExpect(jsonPath("$.fieldErrors[1].field").value("title"));
    }

    @Test
    @WithMockUser(roles = "STUDENT")
    void createRejectsMalformedJsonAndInvalidEnum() throws Exception {
        mockMvc.perform(post("/api/issues")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{not valid json"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("MALFORMED_REQUEST"));

        mockMvc.perform(post("/api/issues")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"Valid","description":"Valid","priority":"URGENT"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("MALFORMED_REQUEST"));
    }

    @Test
    @WithMockUser(roles = "STUDENT")
    void getByIdReturns404JsonForMissingIssue() throws Exception {
        when(service.getById(99L)).thenThrow(new IssueNotFoundException(99L));

        mockMvc.perform(get("/api/issues/99"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"))
                .andExpect(jsonPath("$.message").value("Issue with id 99 was not found"));
    }

    @Test
    @WithMockUser(roles = "STUDENT")
    void patchUpdatesIssueAndValidatesBody() throws Exception {
        when(service.update(eq(1L), any(IssueUpdateRequest.class))).thenReturn(SAMPLE);

        mockMvc.perform(patch("/api/issues/1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"status":"CLOSED"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(1));

        mockMvc.perform(patch("/api/issues/1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"status":"ARCHIVED"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("MALFORMED_REQUEST"));

        mockMvc.perform(patch("/api/issues/1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"   "}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    @WithMockUser(roles = "STUDENT")
    void studentCannotDelete() throws Exception {
        mockMvc.perform(delete("/api/issues/1"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
        verify(service, never()).delete(1L);
    }

    @Test
    @WithMockUser(roles = "ADMIN")
    void adminCanDelete() throws Exception {
        mockMvc.perform(delete("/api/issues/1"))
                .andExpect(status().isNoContent());
        verify(service).delete(1L);
    }

    @Test
    void httpBasicAuthenticationUsesConfiguredRoles() throws Exception {
        when(service.list(any(IssueQuery.class))).thenReturn(new PagedResponse<>(
                List.of(), 0, 10, 0, 0, true, "createdAt,desc"));

        mockMvc.perform(get("/api/issues").with(httpBasic("student", "student123")))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/issues").with(httpBasic("student", "wrong")))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(delete("/api/issues/1").with(httpBasic("student", "student123")))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/issues/1").with(httpBasic("admin", "admin123")))
                .andExpect(status().isNoContent());
    }

    @Test
    @WithMockUser(roles = "ADMIN")
    void deleteReturns404WhenIssueDoesNotExist() throws Exception {
        doThrow(new IssueNotFoundException(404L)).when(service).delete(404L);

        mockMvc.perform(delete("/api/issues/404"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }

    @Test
    @WithMockUser(roles = "STUDENT")
    void unknownEndpointAndUnsupportedMethodReturnConsistentJson() throws Exception {
        mockMvc.perform(get("/api/does-not-exist"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));

        mockMvc.perform(post("/api/issues/1"))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.code").value("METHOD_NOT_ALLOWED"));
    }

    @Test
    void healthEndpointIsPublic() throws Exception {
        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
    }
}
