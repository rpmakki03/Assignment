import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError, IssueApi, encodeBasicAuth } from './api';
import { ConfirmDialog } from './components/ConfirmDialog';
import { IssueFiltersBar } from './components/IssueFilters';
import { IssueForm } from './components/IssueForm';
import { IssueList } from './components/IssueList';
import { Login } from './components/Login';
import {
  DEFAULT_FILTERS,
  type Credentials,
  type FieldError,
  type Issue,
  type IssueCreatePayload,
  type IssueFilters,
  type PagedIssues,
} from './types';

const STORAGE_KEY = 'campus-issue-tracker-auth';

function readStoredCredentials(): Credentials | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Credentials>;
    return typeof parsed.username === 'string' && typeof parsed.password === 'string'
      ? { username: parsed.username, password: parsed.password }
      : null;
  } catch {
    return null;
  }
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : 'An unexpected error occurred';
}

export default function App() {
  const [credentials, setCredentials] = useState<Credentials | null>(readStoredCredentials);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);

  const [filters, setFilters] = useState<IssueFilters>(DEFAULT_FILTERS);
  const [data, setData] = useState<PagedIssues | null>(null);
  const [loading, setLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [formState, setFormState] = useState<{ mode: 'create' } | { mode: 'edit'; issue: Issue } | null>(null);
  const [formBusy, setFormBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formFieldErrors, setFormFieldErrors] = useState<FieldError[]>([]);

  const [confirmState, setConfirmState] = useState<{ type: 'close' | 'delete'; issue: Issue } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const api = useMemo(
    () => (credentials ? new IssueApi(encodeBasicAuth(credentials)) : null),
    [credentials],
  );
  const canDelete = credentials?.username === 'admin';
  const hasActiveFilters = filters.status !== '' || filters.q.trim() !== '';

  const loadIssues = useCallback(async (client: IssueApi, currentFilters: IssueFilters, signal: AbortSignal) => {
    setLoading(true);
    setListError(null);
    try {
      const result = await client.list(currentFilters, signal);
      if (!signal.aborted) {
        setData(result);
      }
    } catch (error) {
      if (signal.aborted) return;
      if (error instanceof ApiError && error.status === 401) {
        sessionStorage.removeItem(STORAGE_KEY);
        setCredentials(null);
        setLoginError('Your session has expired. Please sign in again.');
        return;
      }
      setListError(describeError(error));
    } finally {
      if (!signal.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!api) return;
    const controller = new AbortController();
    void loadIssues(api, filters, controller.signal);
    return () => controller.abort();
  }, [api, filters, reloadKey, loadIssues]);

  const handleLogin = async (creds: Credentials) => {
    setLoginBusy(true);
    setLoginError(null);
    try {
      const client = new IssueApi(encodeBasicAuth(creds));
      await client.list({ ...DEFAULT_FILTERS, size: 1 });
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(creds));
      setCredentials(creds);
      setNotice(null);
    } catch (error) {
      setLoginError(error instanceof ApiError && error.status === 401
        ? 'Invalid username or password.'
        : describeError(error));
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem(STORAGE_KEY);
    setCredentials(null);
    setFilters(DEFAULT_FILTERS);
    setData(null);
    setNotice(null);
  };

  const openCreate = () => {
    setFormFieldErrors([]);
    setFormError(null);
    setFormState({ mode: 'create' });
  };

  const openEdit = (issue: Issue) => {
    setFormFieldErrors([]);
    setFormError(null);
    setFormState({ mode: 'edit', issue });
  };

  const closeForm = () => {
    setFormState(null);
    setFormFieldErrors([]);
    setFormError(null);
  };

  const handleFormSubmit = async (payload: IssueCreatePayload) => {
    if (!api || !formState) return;
    setFormBusy(true);
    setFormError(null);
    setFormFieldErrors([]);
    try {
      if (formState.mode === 'create') {
        await api.create(payload);
        setNotice({ type: 'success', text: `Created "${payload.title}".` });
      } else {
        await api.update(formState.issue.id, payload);
        setNotice({ type: 'success', text: `Updated "${payload.title}".` });
      }
      closeForm();
      setReloadKey((key) => key + 1);
    } catch (error) {
      if (error instanceof ApiError) {
        setFormFieldErrors(error.fieldErrors);
        setFormError(error.fieldErrors.length > 0 ? null : error.message);
      } else {
        setFormError(describeError(error));
      }
    } finally {
      setFormBusy(false);
    }
  };

  // Optimistic close after confirmation, with rollback on failure.
  const handleConfirmClose = async () => {
    if (!api || !confirmState) return;
    const { issue } = confirmState;
    const snapshot = data;
    setConfirmBusy(true);
    setBusyAction(`close-${issue.id}`);
    setData((current) => current && {
      ...current,
      items: current.items.map((item) =>
        item.id === issue.id ? { ...item, status: 'CLOSED' } : item),
    });
    try {
      const updated = await api.update(issue.id, { status: 'CLOSED' });
      setData((current) => current && {
        ...current,
        items: current.items.map((item) => (item.id === updated.id ? updated : item)),
      });
      setNotice({ type: 'success', text: `Closed "${issue.title}".` });
      setConfirmState(null);
    } catch (error) {
      setData(snapshot);
      setNotice({ type: 'error', text: `Could not close issue: ${describeError(error)}` });
      setConfirmState(null);
    } finally {
      setConfirmBusy(false);
      setBusyAction(null);
    }
  };

  // Optimistic delete after confirmation, with rollback on failure.
  const handleConfirmDelete = async () => {
    if (!api || !confirmState) return;
    const { issue } = confirmState;
    const snapshot = data;
    setConfirmBusy(true);
    setBusyAction(`delete-${issue.id}`);
    setData((current) => current && {
      ...current,
      items: current.items.filter((item) => item.id !== issue.id),
      totalElements: Math.max(0, current.totalElements - 1),
      totalPages: Math.ceil(Math.max(0, current.totalElements - 1) / current.size),
    });
    try {
      await api.remove(issue.id);
      setNotice({ type: 'success', text: `Deleted "${issue.title}".` });
      setConfirmState(null);
      if (data && data.items.length === 1 && data.page > 0) {
        setFilters((prev) => ({ ...prev, page: prev.page - 1 }));
      }
    } catch (error) {
      setData(snapshot);
      setNotice({ type: 'error', text: `Could not delete issue: ${describeError(error)}` });
      setConfirmState(null);
    } finally {
      setConfirmBusy(false);
      setBusyAction(null);
    }
  };

  if (!credentials || !api) {
    return <Login error={loginError} busy={loginBusy} onLogin={handleLogin} />;
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <span className="eyebrow">Campus Services</span>
          <h1>Campus Issue Tracker</h1>
        </div>
        <div className="header-actions">
          <span className="user-badge">
            {credentials.username} <span className="role-tag">{canDelete ? 'ADMIN' : 'STUDENT'}</span>
          </span>
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            + Report issue
          </button>
          <button type="button" className="btn btn-secondary" onClick={handleLogout}>
            Sign out
          </button>
        </div>
      </header>

      <main className="app-main">
        {notice && (
          <div
            className={`alert ${notice.type === 'success' ? 'alert-success' : 'alert-error'}`}
            role={notice.type === 'error' ? 'alert' : 'status'}
          >
            <span>{notice.text}</span>
            <button type="button" className="alert-dismiss" aria-label="Dismiss notification" onClick={() => setNotice(null)}>
              ×
            </button>
          </div>
        )}

        <IssueFiltersBar
          filters={filters}
          onChange={setFilters}
          hasActiveFilters={hasActiveFilters}
          onClear={() => setFilters(DEFAULT_FILTERS)}
        />

        <IssueList
          items={data?.items ?? []}
          loading={loading}
          error={listError}
          hasActiveFilters={hasActiveFilters}
          canDelete={canDelete}
          busyAction={busyAction}
          page={data?.page ?? 0}
          totalPages={data?.totalPages ?? 0}
          totalElements={data?.totalElements ?? 0}
          onRetry={() => setReloadKey((key) => key + 1)}
          onClearFilters={() => setFilters(DEFAULT_FILTERS)}
          onCreate={openCreate}
          onEdit={openEdit}
          onRequestClose={(issue) => setConfirmState({ type: 'close', issue })}
          onRequestDelete={(issue) => setConfirmState({ type: 'delete', issue })}
          onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
        />
      </main>

      {formState && (
        <IssueForm
          mode={formState.mode}
          initial={formState.mode === 'edit' ? formState.issue : undefined}
          serverFieldErrors={formFieldErrors}
          serverError={formError}
          busy={formBusy}
          onSubmit={handleFormSubmit}
          onCancel={closeForm}
        />
      )}

      {confirmState && (
        <ConfirmDialog
          title={confirmState.type === 'close' ? 'Close this issue?' : 'Delete this issue?'}
          message={confirmState.type === 'close'
            ? `"${confirmState.issue.title}" will be marked as CLOSED. You can reopen it later by editing the status.`
            : `"${confirmState.issue.title}" will be permanently removed. This cannot be undone.`}
          confirmLabel={confirmState.type === 'close' ? 'Close issue' : 'Delete issue'}
          tone={confirmState.type === 'delete' ? 'danger' : 'neutral'}
          busy={confirmBusy}
          onConfirm={confirmState.type === 'close' ? handleConfirmClose : handleConfirmDelete}
          onCancel={() => setConfirmState(null)}
        />
      )}
    </div>
  );
}
