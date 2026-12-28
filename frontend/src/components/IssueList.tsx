import { PriorityBadge, StatusBadge, formatDate } from './Badges';
import type { Issue } from '../types';

interface IssueListProps {
  items: Issue[];
  loading: boolean;
  error: string | null;
  hasActiveFilters: boolean;
  canDelete: boolean;
  busyAction: string | null;
  page: number;
  totalPages: number;
  totalElements: number;
  onRetry: () => void;
  onClearFilters: () => void;
  onCreate: () => void;
  onEdit: (issue: Issue) => void;
  onRequestClose: (issue: Issue) => void;
  onRequestDelete: (issue: Issue) => void;
  onPageChange: (page: number) => void;
}

export function IssueList({
  items,
  loading,
  error,
  hasActiveFilters,
  canDelete,
  busyAction,
  page,
  totalPages,
  totalElements,
  onRetry,
  onClearFilters,
  onCreate,
  onEdit,
  onRequestClose,
  onRequestDelete,
  onPageChange,
}: IssueListProps) {
  if (loading) {
    return (
      <div role="status" className="state-panel card" aria-live="polite">
        <div className="spinner" aria-hidden="true" />
        <p>Loading issues…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="state-panel card state-error">
        <h2>Could not load issues</h2>
        <p>{error}</p>
        <button type="button" className="btn btn-primary" onClick={onRetry}>
          Retry
        </button>
      </div>
    );
  }

  // Explicit zero-item state: never render a broken empty table or crash on items[0].
  if (items.length === 0) {
    return (
      <div data-testid="empty-state" className="state-panel card">
        <h2>{hasActiveFilters ? 'No issues match your filters' : 'No campus issues yet'}</h2>
        <p>
          {hasActiveFilters
            ? '0 issues found. Try a different status or search term.'
            : '0 issues reported. Be the first to report a problem on campus.'}
        </p>
        {hasActiveFilters ? (
          <button type="button" className="btn btn-secondary" onClick={onClearFilters}>
            Clear filters
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={onCreate}>
            Report an issue
          </button>
        )}
      </div>
    );
  }

  return (
    <>
      <p className="results-count" aria-live="polite">
        Showing {items.length} of {totalElements} {totalElements === 1 ? 'issue' : 'issues'}
      </p>
      <ul className="issue-list">
        {items.map((issue) => {
          const closeBusy = busyAction === `close-${issue.id}`;
          const deleteBusy = busyAction === `delete-${issue.id}`;
          return (
            <li key={issue.id} className="issue-card card">
              <div className="issue-card-main">
                <div className="issue-card-heading">
                  <h3>{issue.title}</h3>
                  <span className="issue-id">#{issue.id}</span>
                </div>
                <p className="issue-description">{issue.description}</p>
                <div className="issue-meta">
                  <StatusBadge status={issue.status} />
                  <PriorityBadge priority={issue.priority} />
                  <span>Reported {formatDate(issue.createdAt)}</span>
                  {issue.updatedAt !== issue.createdAt && (
                    <span>Updated {formatDate(issue.updatedAt)}</span>
                  )}
                </div>
              </div>
              <div className="issue-actions">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onEdit(issue)}
                  aria-label={`Edit ${issue.title}`}
                >
                  Edit
                </button>
                {issue.status !== 'CLOSED' && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onRequestClose(issue)}
                    disabled={Boolean(busyAction)}
                    aria-label={`Close ${issue.title}`}
                  >
                    {closeBusy ? 'Closing…' : 'Close'}
                  </button>
                )}
                {canDelete && (
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => onRequestDelete(issue)}
                    disabled={Boolean(busyAction)}
                    aria-label={`Delete ${issue.title}`}
                  >
                    {deleteBusy ? 'Deleting…' : 'Delete'}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {totalPages > 1 && (
        <nav className="pagination" aria-label="Issue pages">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onPageChange(page - 1)}
            disabled={page === 0}
          >
            Previous
          </button>
          <span>Page {page + 1} of {totalPages}</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onPageChange(page + 1)}
            disabled={page + 1 >= totalPages}
          >
            Next
          </button>
        </nav>
      )}
    </>
  );
}
