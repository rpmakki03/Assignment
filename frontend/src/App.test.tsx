import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import type { Issue, PagedIssues } from './types';

const INITIAL_ISSUE: Issue = {
  id: 1,
  title: 'Broken projector',
  description: 'Room 204 projector will not power on',
  status: 'OPEN',
  priority: 'HIGH',
  createdAt: '2026-01-01T10:00:00Z',
  updatedAt: '2026-01-01T10:00:00Z',
};

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
  } as Response;
}

interface FakeServerOptions {
  initialIssues?: Issue[];
  patchFails?: boolean;
}

function installFakeServer({ initialIssues = [], patchFails = false }: FakeServerOptions = {}) {
  let issues = [...initialIssues];
  const calls: { method: string; url: string }[] = [];

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    calls.push({ method, url });

    if (url.includes('/api/issues?')) {
      const params = new URLSearchParams(url.split('?')[1]);
      const q = (params.get('q') ?? '').toLowerCase();
      const status = params.get('status');
      const filtered = issues.filter((issue) =>
        (!status || issue.status === status) &&
        (!q || issue.title.toLowerCase().includes(q) || issue.description.toLowerCase().includes(q)));
      const page = Number(params.get('page') ?? 0);
      const size = Number(params.get('size') ?? 10);
      const slice = filtered.slice(page * size, page * size + size);
      const body: PagedIssues = {
        items: slice,
        page,
        size,
        totalElements: filtered.length,
        totalPages: Math.ceil(filtered.length / size),
        last: page + 1 >= Math.ceil(filtered.length / size),
        sort: `${params.get('sortBy') ?? 'createdAt'},${params.get('sortDir') ?? 'desc'}`,
      };
      return jsonResponse(body);
    }

    if (method === 'POST' && url.endsWith('/api/issues')) {
      const payload = JSON.parse(String(init?.body)) as Partial<Issue>;
      const created: Issue = {
        id: issues.length + 1,
        title: payload.title ?? '',
        description: payload.description ?? '',
        status: payload.status ?? 'OPEN',
        priority: payload.priority ?? 'MEDIUM',
        createdAt: '2026-01-02T10:00:00Z',
        updatedAt: '2026-01-02T10:00:00Z',
      };
      issues = [...issues, created];
      return jsonResponse(created, 201);
    }

    const match = url.match(/\/api\/issues\/(\d+)$/);
    if (match) {
      const id = Number(match[1]);
      if (method === 'PATCH') {
        if (patchFails) {
          return jsonResponse({
            timestamp: '2026-01-01T00:00:00Z', status: 403, error: 'Forbidden',
            code: 'FORBIDDEN', message: 'You do not have permission to perform this action',
            path: url, fieldErrors: [],
          }, 403);
        }
        const patch = JSON.parse(String(init?.body)) as Partial<Issue>;
        issues = issues.map((issue) => issue.id === id ? { ...issue, ...patch } : issue);
        return jsonResponse(issues.find((issue) => issue.id === id));
      }
      if (method === 'DELETE') {
        issues = issues.filter((issue) => issue.id !== id);
        return { ok: true, status: 204, text: async () => '' } as Response;
      }
      const found = issues.find((issue) => issue.id === id);
      return found ? jsonResponse(found) : jsonResponse({ message: 'Not found' }, 404);
    }

    return jsonResponse({ message: 'Unexpected request' }, 404);
  });

  vi.stubGlobal('fetch', fetchMock);
  return { fetchMock, calls };
}

async function loginAs(user: ReturnType<typeof userEvent.setup>, username: string, password: string) {
  if (username !== 'student') {
    await user.clear(screen.getByLabelText('Username'));
    await user.type(screen.getByLabelText('Username'), username);
    await user.clear(screen.getByLabelText('Password'));
    await user.type(screen.getByLabelText('Password'), password);
  }
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  await screen.findByRole('heading', { name: 'Campus Issue Tracker' });
}

beforeEach(() => {
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

describe('App', () => {
  it('handles a zero-issue API response and validates + submits the create form', async () => {
    const user = userEvent.setup();
    installFakeServer({ initialIssues: [] });
    render(<App />);

    await loginAs(user, 'student', 'student123');

    expect(await screen.findByTestId('empty-state')).toHaveTextContent('No campus issues yet');
    await user.click(screen.getByRole('button', { name: 'Report an issue' }));
    await user.click(screen.getByRole('button', { name: 'Create issue' }));
    expect(screen.getByText('Title is required')).toBeInTheDocument();
    expect(screen.getByText('Description is required')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Title'), 'Cafetera printer jam');
    await user.type(screen.getByLabelText('Description'), 'Paper jam on the second floor printer');
    await user.selectOptions(screen.getByLabelText('Priority'), 'HIGH');
    await user.click(screen.getByRole('button', { name: 'Create issue' }));

    expect(await screen.findByText('Cafetera printer jam')).toBeInTheDocument();
    expect(screen.getByText(/Created "Cafetera printer jam"/)).toBeInTheDocument();
  });

  it('requires confirmation for close and rolls back the optimistic update on failure', async () => {
    const user = userEvent.setup();
    installFakeServer({ initialIssues: [INITIAL_ISSUE], patchFails: true });
    render(<App />);

    await loginAs(user, 'admin', 'admin123');
    expect(await screen.findByText('Broken projector')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Close Broken projector' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Close this issue?');
    await user.click(screen.getByRole('button', { name: 'Close issue' }));

    await waitFor(() => {
      expect(screen.getByText(/Could not close issue/)).toBeInTheDocument();
    });
    expect(screen.getByText('Open')).toBeInTheDocument();
  });

  it('shows delete only to admins and removes an issue after confirmation', async () => {
    const user = userEvent.setup();
    installFakeServer({ initialIssues: [INITIAL_ISSUE] });
    render(<App />);

    await loginAs(user, 'student', 'student123');
    expect(await screen.findByText('Broken projector')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete Broken projector' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    await loginAs(user, 'admin', 'admin123');
    expect(await screen.findByRole('button', { name: 'Delete Broken projector' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Delete Broken projector' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Delete this issue?');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByText('Broken projector')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Delete Broken projector' }));
    await user.click(screen.getByRole('button', { name: 'Delete issue' }));
    expect(await screen.findByTestId('empty-state')).toHaveTextContent('No campus issues yet');
  });

  it('shows a filtered empty state when a search matches nothing', async () => {
    const user = userEvent.setup();
    installFakeServer({ initialIssues: [INITIAL_ISSUE] });
    render(<App />);

    await loginAs(user, 'student', 'student123');
    expect(await screen.findByText('Broken projector')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Search title or description'), 'nonexistent-term');
    await user.click(screen.getByRole('button', { name: 'Search' }));

    expect(await screen.findByText('No issues match your filters')).toBeInTheDocument();
    await user.click(within(screen.getByTestId('empty-state')).getByRole('button', { name: 'Clear filters' }));
    expect(await screen.findByText('Broken projector')).toBeInTheDocument();
  });
});
