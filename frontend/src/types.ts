export type IssueStatus = 'OPEN' | 'IN_PROGRESS' | 'CLOSED';
export type IssuePriority = 'LOW' | 'MEDIUM' | 'HIGH';
export type SortField = 'id' | 'title' | 'status' | 'priority' | 'createdAt' | 'updatedAt';
export type SortDirection = 'asc' | 'desc';

export interface Issue {
  id: number;
  title: string;
  description: string;
  status: IssueStatus;
  priority: IssuePriority;
  createdAt: string;
  updatedAt: string;
}

export interface PagedIssues {
  items: Issue[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
  sort: string;
}

export interface IssueFilters {
  status: IssueStatus | '';
  q: string;
  page: number;
  size: number;
  sortBy: SortField;
  sortDir: SortDirection;
}

export interface IssueCreatePayload {
  title: string;
  description: string;
  status?: IssueStatus;
  priority?: IssuePriority;
}

export type IssueUpdatePayload = Partial<IssueCreatePayload>;

export interface Credentials {
  username: string;
  password: string;
}

export interface FieldError {
  field: string;
  message: string;
}

export interface ApiErrorBody {
  timestamp: string;
  status: number;
  error: string;
  code: string;
  message: string;
  path: string;
  fieldErrors: FieldError[];
}

export const DEFAULT_FILTERS: IssueFilters = {
  status: '',
  q: '',
  page: 0,
  size: 10,
  sortBy: 'createdAt',
  sortDir: 'desc',
};

export const STATUSES: IssueStatus[] = ['OPEN', 'IN_PROGRESS', 'CLOSED'];
export const PRIORITIES: IssuePriority[] = ['LOW', 'MEDIUM', 'HIGH'];
