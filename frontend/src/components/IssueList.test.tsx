import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IssueList } from './IssueList';
import type { Issue } from '../types';

const ISSUE: Issue = {
  id: 7,
  title: 'Broken projector',
  description: 'Room 204 projector will not power on',
  status: 'OPEN',
  priority: 'HIGH',
  createdAt: '2026-01-01T10:00:00Z',
  updatedAt: '2026-01-01T10:00:00Z',
};

function renderList(overrides: Partial<Parameters<typeof IssueList>[0]> = {}) {
  const props = {
    items: [],
    loading: false,
    error: null,
    hasActiveFilters: false,
    canDelete: false,
    busyAction: null,
    page: 0,
    totalPages: 0,
    totalElements: 0,
    onRetry: vi.fn(),
    onClearFilters: vi.fn(),
    onCreate: vi.fn(),
    onEdit: vi.fn(),
    onRequestClose: vi.fn(),
    onRequestDelete: vi.fn(),
    onPageChange: vi.fn(),
    ...overrides,
  };
  return { ...render(<IssueList {...props} />), props };
}

describe('IssueList', () => {
  it('shows a clear empty state instead of crashing when there are zero issues', () => {
    renderList();

    expect(screen.getByTestId('empty-state')).toBeInTheDocument();
    expect(screen.getByText('No campus issues yet')).toBeInTheDocument();
    expect(screen.getByText(/0 issues reported/i)).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('offers to clear filters when a search yields zero results', async () => {
    const user = userEvent.setup();
    const { props } = renderList({ hasActiveFilters: true });

    expect(screen.getByText('No issues match your filters')).toBeInTheDocument();
    expect(screen.getByText(/0 issues found/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(props.onClearFilters).toHaveBeenCalledOnce();
  });

  it('shows an error state with a retry action', async () => {
    const user = userEvent.setup();
    const { props } = renderList({ error: 'Unable to reach the API server.' });

    expect(screen.getByRole('alert')).toHaveTextContent('Unable to reach the API server.');
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(props.onRetry).toHaveBeenCalledOnce();
  });

  it('shows a loading state', () => {
    renderList({ loading: true });
    expect(screen.getByRole('status')).toHaveTextContent('Loading issues…');
  });

  it('renders issues and exposes close/edit actions plus admin-only delete', async () => {
    const user = userEvent.setup();
    const { props } = renderList({ items: [ISSUE], totalElements: 1, canDelete: true });

    expect(screen.getByText('Broken projector')).toBeInTheDocument();
    expect(screen.getByText('Open')).toBeInTheDocument();
    expect(screen.getByText('High')).toBeInTheDocument();
    expect(screen.getByText(/Showing 1 of 1 issue/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Close Broken projector' }));
    expect(props.onRequestClose).toHaveBeenCalledWith(ISSUE);

    await user.click(screen.getByRole('button', { name: 'Delete Broken projector' }));
    expect(props.onRequestDelete).toHaveBeenCalledWith(ISSUE);

    await user.click(screen.getByRole('button', { name: 'Edit Broken projector' }));
    expect(props.onEdit).toHaveBeenCalledWith(ISSUE);
  });

  it('hides delete and close for CLOSED issues when user is a student', () => {
    renderList({ items: [{ ...ISSUE, status: 'CLOSED' }], totalElements: 1, canDelete: false });

    expect(screen.queryByRole('button', { name: /Delete|Close/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit Broken projector' })).toBeInTheDocument();
  });
});
