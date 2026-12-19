export type PageId =
  | 'overview'
  | 'files'
  | 'explorer'
  | 'analytics'
  | 'quality'
  | 'export'
  | 'admin'
  | 'settings';

export type UserRole = 'admin' | 'user';

export interface UserAccount {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  passwordHash: string;
  salt: string;
  createdAt: string;
  lastLoginAt: string | null;
  loginCount: number;
}

export interface SafeUser {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  createdAt: string;
  lastLoginAt: string | null;
  loginCount: number;
}

export type LoginEventType =
  | 'login_success'
  | 'login_failed'
  | 'signup'
  | 'admin_setup'
  | 'logout';

export interface LoginEvent {
  id: string;
  userId: string | null;
  email: string;
  role: UserRole | 'unknown';
  eventType: LoginEventType;
  timestamp: string;
  userAgent: string;
  note?: string;
}

export type FileKind = 'csv' | 'excel';

export interface StoredDatasetRecord {
  id: string;
  ownerId: string;
  ownerEmail: string;
  fileName: string;
  fileKind: FileKind;
  sheetName?: string;
  fileSize: number;
  rowCount: number;
  columnCount: number;
  qualityScore: number;
  qualityStatus: QualityScoreBreakdown['status'];
  missingCells: number;
  duplicateRowCount: number;
  numericColumnCount: number;
  uploadedAt: string;
  updatedAt: string;
  isSample: boolean;
  originalDataset: Dataset;
  workingDataset: Dataset;
  cleaningLog: CleaningLogEntry[];
  typeOverrides: ColumnTypeOverrides;
}

export type ColumnDataType =
  | 'numeric'
  | 'categorical'
  | 'date'
  | 'boolean'
  | 'text'
  | 'empty';

export type DataRow = Record<string, string>;

export interface DatasetMetadata {
  id: string;
  fileName: string;
  fileKind?: FileKind;
  sheetName?: string;
  fileSize: number;
  uploadedAt: string;
  isSample: boolean;
  delimiter: string;
  rowCount: number;
  columnCount: number;
  warnings: string[];
  hadMissingHeaders: boolean;
  inconsistentRowCount: number;
}

export interface Dataset {
  metadata: DatasetMetadata;
  headers: string[];
  rows: DataRow[];
}

export interface CategoryDistributionItem {
  value: string;
  count: number;
  percentage: number;
}

export interface NumericStats {
  count: number;
  invalidCount: number;
  sum: number;
  mean: number;
  min: number;
  max: number;
  median: number;
  stdDev: number;
  q1: number;
  q3: number;
  outlierCount: number;
  currencySymbol: string | null;
}

export interface CategoricalStats {
  uniqueCount: number;
  topValue: string;
  topCount: number;
  topPercentage: number;
  distribution: CategoryDistributionItem[];
}

export interface DateStats {
  validCount: number;
  invalidCount: number;
  minDate: string;
  maxDate: string;
  formatsDetected: string[];
  inconsistentFormatCount: number;
}

export interface ColumnProfile {
  name: string;
  index: number;
  inferredType: ColumnDataType;
  displayType: ColumnDataType;
  isLikelyIdentifier: boolean;
  totalRows: number;
  nonEmptyCount: number;
  emptyCount: number;
  emptyPercentage: number;
  uniqueCount: number;
  whitespaceIssueCount: number;
  casingIssueGroups: string[][];
  sampleValues: string[];
  numericStats?: NumericStats;
  categoricalStats?: CategoricalStats;
  dateStats?: DateStats;
}

export interface QualityIssue {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  category: 'missing' | 'duplicates' | 'invalid' | 'consistency' | 'empty';
  column?: string;
  title: string;
  description: string;
  recommendation: string;
  affectedCount: number;
}

export interface QualityScoreBreakdown {
  overall: number;
  completeness: number;
  uniqueness: number;
  validity: number;
  consistency: number;
  status: 'Excellent' | 'Good' | 'Fair' | 'Needs Attention';
}

export interface InsightItem {
  id: string;
  kind: 'observation' | 'recommendation';
  category: 'summary' | 'numeric' | 'categorical' | 'quality' | 'trend' | 'anomaly';
  title: string;
  detail: string;
  column?: string;
  severity?: 'positive' | 'neutral' | 'warning';
}

export interface DatasetAnalysis {
  totalRows: number;
  totalColumns: number;
  totalCells: number;
  missingCells: number;
  missingPercentage: number;
  duplicateRowCount: number;
  duplicateRowIndices: number[];
  emptyRowCount: number;
  emptyRowIndices: number[];
  emptyColumns: string[];
  numericColumns: string[];
  categoricalColumns: string[];
  dateColumns: string[];
  textColumns: string[];
  booleanColumns: string[];
  columnsWithMissing: string[];
  whitespaceIssueCells: number;
  invalidNumericCells: number;
  inconsistentDateCells: number;
  columnProfiles: ColumnProfile[];
  qualityScore: QualityScoreBreakdown;
  issues: QualityIssue[];
  insights: InsightItem[];
  analyzedAt: string;
}

export interface CleaningLogEntry {
  id: string;
  timestamp: string;
  action: string;
  description: string;
  affectedCount: number;
}

export interface FillMissingOptions {
  column: string;
  strategy: 'custom' | 'mean' | 'median' | 'mode';
  customValue?: string;
}

export interface FilterState {
  searchQuery: string;
  columnFilters: Record<string, string>;
  sortColumn: string | null;
  sortDirection: 'asc' | 'desc';
  page: number;
  rowsPerPage: number;
}

export interface RecentDatasetEntry {
  id: string;
  fileName: string;
  fileSize: number;
  rowCount: number;
  columnCount: number;
  qualityScore: number;
  uploadedAt: string;
  isSample: boolean;
}

export interface UserPreferences {
  theme: 'light' | 'dark';
  defaultRowsPerPage: number;
  maxRecentHistory: number;
  showDecimals: number;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  description?: string;
}

export interface ColumnTypeOverrides {
  [columnName: string]: ColumnDataType;
}
