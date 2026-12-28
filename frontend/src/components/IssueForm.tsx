import { useState, type FormEvent } from 'react';
import {
  PRIORITIES,
  STATUSES,
  type FieldError,
  type Issue,
  type IssueCreatePayload,
  type IssuePriority,
  type IssueStatus,
} from '../types';

interface IssueFormProps {
  mode: 'create' | 'edit';
  initial?: Issue;
  serverFieldErrors: FieldError[];
  serverError: string | null;
  busy: boolean;
  onSubmit: (payload: IssueCreatePayload) => Promise<void>;
  onCancel: () => void;
}

export function IssueForm({
  mode,
  initial,
  serverFieldErrors,
  serverError,
  busy,
  onSubmit,
  onCancel,
}: IssueFormProps) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [status, setStatus] = useState<IssueStatus>(initial?.status ?? 'OPEN');
  const [priority, setPriority] = useState<IssuePriority>(initial?.priority ?? 'MEDIUM');
  const [localErrors, setLocalErrors] = useState<FieldError[]>([]);

  const errorFor = (field: string) =>
    [...localErrors, ...serverFieldErrors].find((error) => error.field === field)?.message;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const errors: FieldError[] = [];
    if (!title.trim()) {
      errors.push({ field: 'title', message: 'Title is required' });
    } else if (title.trim().length > 120) {
      errors.push({ field: 'title', message: 'Title must be at most 120 characters' });
    }
    if (!description.trim()) {
      errors.push({ field: 'description', message: 'Description is required' });
    } else if (description.trim().length > 2000) {
      errors.push({ field: 'description', message: 'Description must be at most 2000 characters' });
    }
    setLocalErrors(errors);
    if (errors.length > 0) {
      return;
    }

    await onSubmit({
      title: title.trim(),
      description: description.trim(),
      status,
      priority,
    });
  };

  return (
    <div className="modal-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !busy) onCancel();
    }}>
      <div className="modal card" role="dialog" aria-modal="true" aria-labelledby="issue-form-title">
        <h2 id="issue-form-title">{mode === 'create' ? 'Report a campus issue' : `Edit issue #${initial?.id}`}</h2>
        {serverError && <p className="alert alert-error" role="alert">{serverError}</p>}
        <form onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="issue-title">Title</label>
            <input
              id="issue-title"
              value={title}
              maxLength={120}
              onChange={(event) => setTitle(event.target.value)}
              aria-invalid={Boolean(errorFor('title'))}
              disabled={busy}
            />
            {errorFor('title') && <span className="field-error">{errorFor('title')}</span>}
          </div>

          <div className="field">
            <label htmlFor="issue-description">Description</label>
            <textarea
              id="issue-description"
              value={description}
              maxLength={2000}
              rows={4}
              onChange={(event) => setDescription(event.target.value)}
              aria-invalid={Boolean(errorFor('description'))}
              disabled={busy}
            />
            {errorFor('description') && <span className="field-error">{errorFor('description')}</span>}
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="issue-status">Status</label>
              <select
                id="issue-status"
                value={status}
                onChange={(event) => setStatus(event.target.value as IssueStatus)}
                disabled={busy}
              >
                {STATUSES.map((value) => (
                  <option key={value} value={value}>{value.replace('_', ' ')}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="issue-priority">Priority</label>
              <select
                id="issue-priority"
                value={priority}
                onChange={(event) => setPriority(event.target.value as IssuePriority)}
                disabled={busy}
              >
                {PRIORITIES.map((value) => (
                  <option key={value} value={value}>{value}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Saving…' : mode === 'create' ? 'Create issue' : 'Save changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
