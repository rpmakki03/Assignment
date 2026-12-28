import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, IssueApi, encodeBasicAuth } from './api';
import { DEFAULT_FILTERS, type Issue } from './types';

const SAMPLE_ISSUE: Issue = {
  id: 1,
  title: 'Broken projector',
  description: 'Room 204',
  status: 'OPEN',
  priority: 'HIGH',
  createdAt: '2026-01-01T10:00:00Z',
  updatedAt: '2026-01-01T10:00:00Z',
};

function mockFetch(response: { status: number; body?: string }) {
  const fn = vi.fn().mockResolvedValue({
    ok: response.status >= 200 && response.status < 300,
    status: response.status,
    text: vi.fn().mockResolvedValue(response.body ?? ''),
  } as unknown as Response);
  vi.stubGlobal('fetch', fn);
  return fn;
}

afterEach(() => vi.unstubAllGlobals());

describe('IssueApi', () => {
  it('encodes Basic auth credentials', () => {
    expect(encodeBasicAuth({ username: 'student', password: 'student123' }))
      .toBe(`Basic ${btoa('student:student123')}`);
  });

  it('builds pagination, sorting, status and search query parameters', async () => {
    const fetchMock = mockFetch({
      status: 200,
      body: JSON.stringify({ items: [SAMPLE_ISSUE], page: 1, size: 5, totalElements: 1, totalPages: 1, last: true, sort: 'title,asc' }),
    });
    const api = new IssueApi('Basic dGVzdA==');

    const result = await api.list({ ...DEFAULT_FILTERS, status: 'OPEN', q: 'wi-fi', page: 1, size: 5, sortBy: 'title', sortDir: 'asc' });

    expect(result.items[0].title).toBe('Broken projector');
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/issues?page=1&size=5&sortBy=title&sortDir=asc&status=OPEN&q=wi-fi');
    expect((init.headers as Record<string, string>).Authorization).toBe('Basic dGVzdA==');
  });

  it('omits empty status and search parameters', async () => {
    const fetchMock = mockFetch({
      status: 200,
      body: JSON.stringify({ items: [], page: 0, size: 10, totalElements: 0, totalPages: 0, last: true, sort: 'createdAt,desc' }),
    });
    const api = new IssueApi('Basic dGVzdA==');

    await api.list({ ...DEFAULT_FILTERS, status: '', q: '   ' });
    expect(fetchMock.mock.calls[0][0]).toBe('/api/issues?page=0&size=10&sortBy=createdAt&sortDir=desc');
  });

  it('returns undefined for 204 No Content', async () => {
    mockFetch({ status: 204 });
    await expect(new IssueApi('Basic dGVzdA==').remove(1)).resolves.toBeUndefined();
  });

  it('maps JSON error responses into ApiError with field errors', async () => {
    mockFetch({
      status: 400,
      body: JSON.stringify({
        timestamp: '2026-01-01T00:00:00Z', status: 400, error: 'Bad Request',
        code: 'VALIDATION_ERROR', message: 'Request body failed validation', path: '/api/issues',
        fieldErrors: [{ field: 'title', message: 'title is required' }],
      }),
    });

    await expect(new IssueApi('Basic dGVzdA==').create({ title: '', description: '' }))
      .rejects.toMatchObject({
        status: 400,
        code: 'VALIDATION_ERROR',
        fieldErrors: [{ field: 'title', message: 'title is required' }],
      });
  });

  it('maps network failures into a user-friendly ApiError', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(new IssueApi('Basic dGVzdA==').list(DEFAULT_FILTERS))
      .rejects.toBeInstanceOf(ApiError);
    await expect(new IssueApi('Basic dGVzdA==').list(DEFAULT_FILTERS))
      .rejects.toMatchObject({ code: 'NETWORK_ERROR', status: 0 });
  });
});
