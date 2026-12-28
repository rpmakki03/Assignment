import { useEffect, useState, type FormEvent } from 'react';
import { STATUSES, type IssueFilters as Filters, type SortDirection, type SortField } from '../types';

interface IssueFiltersProps {
  filters: Filters;
  onChange: (next: Filters) => void;
  hasActiveFilters: boolean;
  onClear: () => void;
  disabled?: boolean;
}

const SORT_FIELDS: { value: SortField; label: string }[] = [
  { value: 'createdAt', label: 'Created date' },
  { value: 'updatedAt', label: 'Updated date' },
  { value: 'title', label: 'Title' },
  { value: 'status', label: 'Status' },
  { value: 'priority', label: 'Priority' },
  { value: 'id', label: 'ID' },
];

export function IssueFiltersBar({
  filters,
  onChange,
  hasActiveFilters,
  onClear,
  disabled = false,
}: IssueFiltersProps) {
  const [searchDraft, setSearchDraft] = useState(filters.q);

  useEffect(() => {
    setSearchDraft(filters.q);
  }, [filters.q]);

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    onChange({ ...filters, q: searchDraft.trim(), page: 0 });
  };

  return (
    <section className="filters card" aria-label="Filter and sort issues">
      <form className="filters-row" onSubmit={submitSearch}>
        <div className="field field-grow">
          <label htmlFor="search-input">Search title or description</label>
          <div className="search-group">
            <input
              id="search-input"
              type="search"
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              placeholder="e.g. Wi-Fi, projector…"
              disabled={disabled}
            />
            <button type="submit" className="btn btn-secondary" disabled={disabled}>
              Search
            </button>
          </div>
        </div>

        <div className="field">
          <label htmlFor="status-filter">Status</label>
          <select
            id="status-filter"
            value={filters.status}
            onChange={(event) => onChange({
              ...filters,
              status: event.target.value as Filters['status'],
              page: 0,
            })}
            disabled={disabled}
          >
            <option value="">All statuses</option>
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {status.replace('_', ' ')}
              </option>
            ))}
          </select>
        </div>
      </form>

      <div className="filters-row filters-row-secondary">
        <div className="field">
          <label htmlFor="sort-by">Sort by</label>
          <select
            id="sort-by"
            value={filters.sortBy}
            onChange={(event) => onChange({
              ...filters,
              sortBy: event.target.value as SortField,
              page: 0,
            })}
            disabled={disabled}
          >
            {SORT_FIELDS.map(({ value, label }) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="sort-dir">Direction</label>
          <select
            id="sort-dir"
            value={filters.sortDir}
            onChange={(event) => onChange({
              ...filters,
              sortDir: event.target.value as SortDirection,
              page: 0,
            })}
            disabled={disabled}
          >
            <option value="desc">Descending</option>
            <option value="asc">Ascending</option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="page-size">Per page</label>
          <select
            id="page-size"
            value={filters.size}
            onChange={(event) => onChange({
              ...filters,
              size: Number(event.target.value),
              page: 0,
            })}
            disabled={disabled}
          >
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={20}>20</option>
          </select>
        </div>

        {hasActiveFilters && (
          <button type="button" className="btn btn-link" onClick={onClear} disabled={disabled}>
            Clear filters
          </button>
        )}
      </div>
    </section>
  );
}
