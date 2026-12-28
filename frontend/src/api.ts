import type {
  ApiErrorBody,
  Credentials,
  Issue,
  IssueCreatePayload,
  IssueFilters,
  IssueUpdatePayload,
  PagedIssues,
} from './types';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fieldErrors: { field: string; message: string }[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function encodeBasicAuth({ username, password }: Credentials): string {
  return `Basic ${btoa(`${username}:${password}`)}`;
}

export class IssueApi {
  constructor(
    private readonly authHeader: string,
    private readonly baseUrl = '/api',
  ) {}

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        headers: {
          Authorization: this.authHeader,
          ...(init.body ? { 'Content-Type': 'application/json' } : {}),
          ...init.headers,
        },
      });
    } catch {
      throw new ApiError(0, 'NETWORK_ERROR', 'Unable to reach the API server. Check your connection.');
    }

    if (response.status === 204) {
      return undefined as T;
    }

    let body: unknown = null;
    const text = await response.text();
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        body = null;
      }
    }

    if (!response.ok) {
      const errorBody = body as Partial<ApiErrorBody> | null;
      throw new ApiError(
        response.status,
        errorBody?.code ?? 'REQUEST_FAILED',
        errorBody?.message ?? `Request failed with status ${response.status}`,
        errorBody?.fieldErrors ?? [],
      );
    }
    return body as T;
  }

  private static buildQuery(filters: IssueFilters): string {
    const params = new URLSearchParams({
      page: String(filters.page),
      size: String(filters.size),
      sortBy: filters.sortBy,
      sortDir: filters.sortDir,
    });
    if (filters.status) {
      params.set('status', filters.status);
    }
    if (filters.q.trim()) {
      params.set('q', filters.q.trim());
    }
    return params.toString();
  }

  list(filters: IssueFilters, signal?: AbortSignal): Promise<PagedIssues> {
    return this.request<PagedIssues>(`/issues?${IssueApi.buildQuery(filters)}`, { signal });
  }

  get(id: number): Promise<Issue> {
    return this.request<Issue>(`/issues/${id}`);
  }

  create(payload: IssueCreatePayload): Promise<Issue> {
    return this.request<Issue>('/issues', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  update(id: number, payload: IssueUpdatePayload): Promise<Issue> {
    return this.request<Issue>(`/issues/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  remove(id: number): Promise<void> {
    return this.request<void>(`/issues/${id}`, { method: 'DELETE' });
  }
}
