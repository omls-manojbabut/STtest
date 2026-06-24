import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AgGridReact } from 'ag-grid-react';
import { AllCommunityModule, ModuleRegistry } from 'ag-grid-community';
import { fetchImportLogRows } from '../services/API';

ModuleRegistry.registerModules([AllCommunityModule]);

const statusClass = (status) => {
  const normalized = status?.toLowerCase();
  if (normalized === 'success' || normalized === 'imported') return 'success';
  if (normalized === 'skipped') return 'warning';
  if (normalized === 'failed' || normalized === 'no records imported' || normalized === 'rejected') return 'danger';
  if (normalized === 'duplicate') return 'info';
  return 'secondary';
};

const ResultCell = (params) => {
  const val = params.value || params.data?.status;
  if (!val) return null;
  return <span className={`badge bg-${statusClass(val)}`}>{val}</span>;
};

const ReceiptCell = (params) =>
  params.data?.receiptNumber || params.data?.uniqueReference || params.data?.authorityNumber || null;

const WorkflowCell = (params) =>
  params.data?.workflowActivity || params.data?.assignedWorkflow || null;

const defaultColDef = {
  resizable: true,
  sortable: true,
  suppressHeaderMenuButton: true,
  suppressHeaderFilterButton: true,
  autoHeaderHeight: true,
  wrapHeaderText: true,
  filterParams: { maxNumConditions: 1, filterOptions: ['contains'] },
  suppressFloatingFilterButton: true,
};

const columnDefs = [
  { field: 'rowNumber', headerName: 'Row', width: 72, sortable: true },
  { field: 'receiptNumber', headerName: 'Receipt Number', width: 140, cellRenderer: ReceiptCell },
  { field: 'caseNumber', headerName: 'Case Number', width: 130 },
  { field: 'safetyReportId', headerName: 'Safety Report ID', width: 145 },
  { field: 'workflowActivity', headerName: 'Workflow Activity', width: 155, cellRenderer: WorkflowCell },
  {
    field: 'fileStatus', headerName: 'File Status', width: 120,
    filter: 'agTextColumnFilter', floatingFilter: true
  },
  {
    field: 'importResult', headerName: 'Import Result', width: 130,
    cellRenderer: ResultCell
  },
  {
    field: 'columnName', headerName: 'Column Name', width: 140,
    filter: 'agTextColumnFilter', floatingFilter: true
  },
  { field: 'currentValue', headerName: 'Current Value', width: 150 },
  { field: 'expectedValue', headerName: 'Expected Value', width: 150 },
  { field: 'reason', headerName: 'Reason', width: 220 },
  { field: 'correctionRequired', headerName: 'Correction Required', width: 220 },
  { field: 'assignedTo', headerName: 'Assigned To', width: 130 },
  { field: 'createdCaseId', headerName: 'Created Case ID', width: 125 },
  { field: 'errorMessage', headerName: 'Error', width: 200 },
];

const ImportLogRowsGrid = ({ importLogId }) => {
  const gridRef = useRef(null);
  const searchTimerRef = useRef(null);

  const [rowData, setRowData] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [params, setParams] = useState({
    page: 1,
    pageSize: 50,
    resultFilter: 'errors',
    search: '',
    sortField: 'rowNumber',
    sortOrder: 'asc',
    columnName: '',
    fileStatus: '',
  });

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchImportLogRows(importLogId, params)
      .then(data => {
        if (!cancelled) {
          setRowData(data?.data || []);
          setTotal(data?.total || 0);
        }
      })
      .catch(err => console.error('Error loading rows:', err))
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [importLogId, params]);

  const setParam = useCallback((updates) => {
    setParams(prev => ({ ...prev, ...updates, page: 1 }));
  }, []);

  const handleSortChanged = useCallback(() => {
    const sortCol = gridRef.current?.api?.getColumnState()?.find(c => c.sort);
    setParams(prev => ({
      ...prev,
      sortField: sortCol?.colId || 'rowNumber',
      sortOrder: sortCol?.sort || 'asc',
    }));
  }, []);

  const handleFilterChanged = useCallback(() => {
    const fm = gridRef.current?.api?.getFilterModel() || {};
    setParams(prev => ({
      ...prev,
      page: 1,
      columnName: fm.columnName?.filter || '',
      fileStatus: fm.fileStatus?.filter || '',
    }));
  }, []);

  const pageCount = useMemo(() => Math.max(1, Math.ceil(total / params.pageSize)), [total, params.pageSize]);

  const goToPage = useCallback((p) => {
    const bounded = Math.min(Math.max(1, p), pageCount);
    setParams(prev => ({ ...prev, page: bounded }));
  }, [pageCount]);

  const rowLabel = params.resultFilter === 'errors' ? 'rows with issues' : 'rows total';
  const showing = {
    from: total ? (params.page - 1) * params.pageSize + 1 : 0,
    to: Math.min(params.page * params.pageSize, total),
  };

  return (
    <div>
      <div className="d-flex gap-2 align-items-center mb-2 flex-wrap">
        <div className="d-flex align-items-center gap-1">
          <label className="form-label mb-0 small fw-semibold">Show:</label>
          <select
            className="form-select form-select-sm"
            style={{ width: 'auto' }}
            value={params.resultFilter}
            onChange={e => setParam({ resultFilter: e.target.value })}
          >
            <option value="errors">Errors Only</option>
            <option value="all">All Rows</option>
            <option value="Imported">Imported</option>
            <option value="Skipped">Skipped</option>
            <option value="Duplicate">Duplicate</option>
            <option value="Failed">Failed</option>
          </select>
        </div>
        <input
          type="text"
          className="form-control form-control-sm ms-2"
          placeholder="Search by receipt / case / safety report ID…"
          style={{ width: 310 }}
          onChange={e => {
            const val = e.target.value;
            clearTimeout(searchTimerRef.current);
            searchTimerRef.current = setTimeout(() => setParam({ search: val }), 400);
          }}
        />
        {loading && <span className="text-muted small ms-1">Loading…</span>}
        <span className="ms-auto small text-muted">
          {total.toLocaleString()} {rowLabel}
        </span>
      </div>

      <div className="ag-theme-quartz ag-track-table" style={{ height: 480 }}>
        <AgGridReact
          ref={gridRef}
          theme="legacy"
          rowData={rowData}
          columnDefs={columnDefs}
          defaultColDef={defaultColDef}
          rowHeight={42}
          headerHeight={54}
          floatingFiltersHeight={44}
          onSortChanged={handleSortChanged}
          onFilterChanged={handleFilterChanged}
          overlayNoRowsTemplate="<div class='ag-empty-state'>No rows match the current filter</div>"
        />
      </div>

      <div className="ag-track-pagination">
        <span className="td-pagination-total">
          Showing <strong>{showing.from}</strong> to <strong>{showing.to}</strong> of{' '}
          <strong>{total.toLocaleString()}</strong> rows
        </span>
        <div className="ag-track-pagination-actions">
          <label className="ag-page-size-control">
            <span>Show</span>
            <select
              value={params.pageSize}
              onChange={e => setParams(prev => ({ ...prev, pageSize: Number(e.target.value), page: 1 }))}
            >
              {[25, 50, 100, 200].map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <button className="ag-page-button ag-page-button--arrow" disabled={params.page <= 1} onClick={() => goToPage(1)} aria-label="First page">&laquo;</button>
          <button className="ag-page-button ag-page-button--arrow" disabled={params.page <= 1} onClick={() => goToPage(params.page - 1)} aria-label="Previous page">&lsaquo;</button>
          <span className="ag-track-page-indicator">Page {params.page} of {pageCount}</span>
          <button className="ag-page-button ag-page-button--arrow" disabled={params.page >= pageCount} onClick={() => goToPage(params.page + 1)} aria-label="Next page">&rsaquo;</button>
          <button className="ag-page-button ag-page-button--arrow" disabled={params.page >= pageCount} onClick={() => goToPage(pageCount)} aria-label="Last page">&raquo;</button>
        </div>
      </div>
    </div>
  );
};

export default ImportLogRowsGrid;
