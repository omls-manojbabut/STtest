import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'react-toastify';
import { AgGridReact } from 'ag-grid-react';
import { AllCommunityModule, ModuleRegistry } from 'ag-grid-community';
import { Type } from 'react-bootstrap-table2-editor';
import { createNewCases, fetchByCaseNumberAll, updateCase } from '../services/API';
import { useGlobalData } from '../services/GlobalContext';
import { calculateDaysDifference, fetchDuplicateCases, formattedIST, getDaysOpen } from '../Utility';
import { formateDateToDDMMYYYY } from '../services/Common';
import { statusUpdateFlow, validateCaseNumber } from '../services/Helpers';
import { updateCaseFields, updateToNext } from '../services/Utills';

ModuleRegistry.registerModules([AllCommunityModule]);

const pageSize = 100;

const STATUS_FIELDS = new Set([
  'caseStatus',
  'deStatus',
  'qrStatus',
  'mrStatus',
  'triageStatus',
  'reportingStatus',
  'bookInWorkStatus',
  'bookInStatus',
  'validity',
  'reportability',
  'seriousness',
  'significance',
]);

const ASSIGNEE_FIELDS = new Set(['de', 'qr', 'mr', 'reportingAssignedTo', 'bookInAssignedTo', 'triageAssignedTo']);

const MULTI_SELECT_FILTER_FIELDS = new Set([
  'de',
  'qr',
  'mr',
  'reportingAssignedTo',
  'bookInAssignedTo',
  'triageAssignedTo',
  'caseStatus',
  'significance',
  'inital_fup',
]);

const DATE_FIELD_NAMES = new Set([
  'ird_frd',
  'frd',
  'ord',
  'createdon',
  'modifiedon',
]);

const isDateLikeColumn = (col = {}) => {
  const field = `${col.dataField || ''}`;
  const label = `${col.text || ''}`;
  const normalizedField = field.toLowerCase();
  const normalizedLabel = label.toLowerCase();

  if (normalizedField === 'tat_date') return false;

  return (
    col.editor?.type === Type.DATE
    || col.type === 'date'
    || DATE_FIELD_NAMES.has(normalizedField)
    || normalizedField.includes('date')
    || normalizedField.endsWith('assignedat')
    || normalizedField.endsWith('startedat')
    || normalizedField.endsWith('completedat')
    || normalizedField.endsWith('performeddate')
    || /\bdate\b/.test(normalizedLabel)
    || ['ird', 'frd', 'ord'].includes(normalizedLabel.trim())
  );
};

const toEditorOptions = (options = []) => {
  const seen = new Set();
  return options.reduce((acc, option) => {
    const value = typeof option === 'string' ? option : option.value ?? option.label ?? option.username ?? '';
    const normalized = `${value}`.trim();
    if (!normalized || normalized.toLowerCase() === 'unassigned' || seen.has(normalized)) return acc;
    seen.add(normalized);
    acc.push(normalized);
    return acc;
  }, []);
};

const toFilterOptions = (col = {}, rows = []) => {
  const seen = new Set();
  const add = (acc, rawValue) => {
    const value = `${rawValue ?? ''}`.trim();
    const normalized = value || 'Unassigned';
    if (seen.has(normalized)) return acc;
    seen.add(normalized);
    acc.push(normalized);
    return acc;
  };

  const configuredOptions = col.filterOptions?.length ? col.filterOptions : col.editor?.options;
  const options = (configuredOptions || []).reduce((acc, option) => {
    const value = typeof option === 'string' ? option : option.value ?? option.label ?? option.username;
    return add(acc, value);
  }, []);
  rows.forEach((row) => add(options, row?.[col.dataField]));
  return options.sort((a, b) => {
    if (a === 'Unassigned') return -1;
    if (b === 'Unassigned') return 1;
    return a.localeCompare(b);
  });
};

const toDDMMYYYY = (value) => {
  const formatted = formateDateToDDMMYYYY(value);
  return formatted || '';
};

const formatDateInput = (value) => {
  const digits = `${value || ''}`.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}-${digits.slice(2)}`;
  return `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`;
};

const isValidDateInput = (value) => {
  if (!value) return true;
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(value);
  if (!match) return false;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1) return false;
  return day <= new Date(year, month, 0).getDate();
};

const isCompleteDateInput = (value) => /^\d{2}-\d{2}-\d{4}$/.test(`${value || ''}`);

const toApiDate = (value) => {
  if (!value) return null;
  const [day, month, year] = value.split('-');
  return formattedIST(`${year}-${month}-${day}`);
};

const toFilterDate = (value) => {
  if (!isCompleteDateInput(value) || !isValidDateInput(value)) return '';
  const [day, month, year] = value.split('-');
  return `${year}-${month}-${day}`;
};

const fromFilterDate = (value) => {
  if (!value) return '';
  const dateOnly = `${value}`.split(' ')[0].split('T')[0];
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOnly);
  if (!match) return '';
  return `${match[3]}-${match[2]}-${match[1]}`;
};

const normalizeEditorValue = (value, isDateColumn) => {
  if (value === undefined || value === '') return null;
  if (isDateColumn && typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return formattedIST(value);
  }
  return typeof value === 'string' ? value.trim() : value;
};

const stopGridControlKeys = (event) => {
  if (event.key !== 'Tab') event.stopPropagation();
};

// Tracks cells (rowIndex-colId) that just committed a value. Used to prevent
// focusInlineControlInCell from re-opening the native picker when node.setData()
// triggers a spurious onCellFocused for the same cell that is still active.
const recentlyCommittedCells = new Map(); // cellKey → timestamp of last commit

const openNativePicker = (control) => {
  try {
    control?.showPicker?.();
  } catch (error) {
    try {
      control?.click?.();
    } catch (clickError) {
      // Some browsers only allow showPicker during direct user gestures.
    }
  }
};

const isColumnEditableForRow = (colDef, rowData) => {
  const sourceColumn = colDef?.context?.sourceColumn;
  if (!sourceColumn) return false;
  if (typeof sourceColumn.editable === 'function') {
    return Boolean(sourceColumn.editable(rowData?.[sourceColumn.dataField], rowData));
  }
  return Boolean(sourceColumn.editable);
};

const focusInlineControlInCell = (event) => {
  if (event.rowIndex == null || event.rowPinned || !event.column) return;

  window.setTimeout(() => {
    const api = event.api;
    // Guard: if focus already moved to a different cell (e.g. user Tabbed away, or
    // node.setData re-fired onCellFocused for a stale cell), do nothing.
    const focusedCell = api?.getFocusedCell?.();
    if (
      !focusedCell ||
      focusedCell.rowIndex !== event.rowIndex ||
      focusedCell.column?.getColId() !== event.column?.getColId()
    ) return;

    const row = api?.getDisplayedRowAtIndex?.(event.rowIndex);
    const colDef = event.column?.getColDef?.();
    if (!isColumnEditableForRow(colDef, row?.data)) return;

    const colId = event.column.getColId();
    const escapedColId = window.CSS?.escape ? window.CSS.escape(colId) : colId.replace(/"/g, '\\"');
    const cell = document.querySelector(`.ag-row[row-index="${event.rowIndex}"] .ag-cell[col-id="${escapedColId}"]`);
    const control = cell?.querySelector?.('.ag-inline-control');
    if (!control) return;

    const alreadyFocused = document.activeElement === control;
    const cellKey = `${event.rowIndex}-${event.column.getColId()}`;
    const commitTime = recentlyCommittedCells.get(cellKey);
    const justCommitted = commitTime != null && (Date.now() - commitTime) < 300;
    control.focus();
    if (control.tagName !== 'SELECT' && typeof control.select === 'function') {
      control.select();
    }
    // Open the picker only when genuinely entering this cell for the first time.
    // Skip if: (a) the select was already focused (node.setData re-triggered
    // onCellFocused), or (b) a value was just committed — onChange calls blur()+focus()
    // to close the open popup, then node.setData triggers another onCellFocused;
    // justCommitted prevents the popup from reopening in that callback.
    if (control.tagName === 'SELECT' && !alreadyFocused && !justCommitted) {
      openNativePicker(control);
    }
  }, 0);
};

const getNextEditableCell = (params, skipReadonlyCells) => {
  const api = params.api;
  const columns = api.getAllDisplayedColumns?.() || [];
  const rowCount = api.getDisplayedRowCount?.() || 0;

  // AG Grid v33 Tab does not wrap between rows — params.nextCellPosition is null at
  // the last column of every row. Without this handler, returning false/null lets the
  // browser's native Tab fire, which moves focus to ag-body-horizontal-scroll-viewport
  // (tabIndex=0 in legacy theme), triggering a crash in ColumnGroupService.getColGroupAtLevel.
  // We implement row wrapping ourselves so focus never leaves the grid cell area.
  let nextPosition = params.nextCellPosition;
  let isRowWrap = false;
  if (!nextPosition) {
    if (!columns.length || !rowCount) return false;
    const current = api.getFocusedCell?.();
    if (!current) return false;
    const nextRow = current.rowIndex + (params.backwards ? -1 : 1);
    if (nextRow < 0 || nextRow >= rowCount) return false; // Grid boundary — keep focus inside
    nextPosition = {
      rowIndex: nextRow,
      rowPinned: null,
      column: columns[params.backwards ? columns.length - 1 : 0],
    };
    isRowWrap = true;
  }

  // Row-wraps always search for first/last editable cell so a single Tab at the end of
  // any row lands directly on the first interactive cell of the next row (never on the
  // selection checkbox column or any other non-interactive column).
  if (!skipReadonlyCells && !isRowWrap) return nextPosition;

  // skipReadonlyCells: walk from nextPosition to find the next editable cell.
  const startColIdx = columns.findIndex((c) => c.getColId() === nextPosition.column?.getColId());
  let rowIndex = nextPosition.rowIndex;
  let columnIndex = startColIdx < 0 ? 0 : startColIdx;

  while (rowIndex >= 0 && rowIndex < rowCount) {
    while (columnIndex >= 0 && columnIndex < columns.length) {
      const column = columns[columnIndex];
      const row = api.getDisplayedRowAtIndex(rowIndex);
      if (isColumnEditableForRow(column.getColDef(), row?.data)) {
        return { rowIndex, rowPinned: null, column };
      }
      columnIndex += params.backwards ? -1 : 1;
    }

    rowIndex += params.backwards ? -1 : 1;
    columnIndex = params.backwards ? columns.length - 1 : 0;
  }

  return false; // No editable cell found — keep focus in the grid
};

const moveGridFocusFromControl = (event, params) => {
  if (event.key !== 'Tab') return false;
  event.preventDefault();
  event.stopPropagation();

  const api = params.api;
  const backwards = event.shiftKey;
  const currentRowIndex = params.node?.rowIndex;
  const currentColId = params.column?.getColId();
  const focusedCellAtTabTime = api?.getFocusedCell?.();

  if (currentRowIndex == null || !currentColId || !api) return true;

  const allCols = api.getAllDisplayedColumns?.() ?? [];
  const rowCount = api.getDisplayedRowCount?.() ?? 0;
  if (!allCols.length || !rowCount) return true;

  const currentColIdx = allCols.findIndex((c) => c.getColId() === currentColId);
  if (currentColIdx < 0) return true;

  const nextColIdx = backwards ? currentColIdx - 1 : currentColIdx + 1;
  let nextPosition;
  let isRowWrap = false;

  if (nextColIdx >= 0 && nextColIdx < allCols.length) {
    nextPosition = { rowIndex: currentRowIndex, rowPinned: null, column: allCols[nextColIdx] };
  } else {
    isRowWrap = true;
    const nextRow = currentRowIndex + (backwards ? -1 : 1);
    if (nextRow >= 0 && nextRow < rowCount) {
      const wrapCol = backwards ? allCols[allCols.length - 1] : allCols[0];
      nextPosition = { rowIndex: nextRow, rowPinned: null, column: wrapCol };
    } else {
      return true;
    }
  }

  const userSkip = params.context?.skipReadonlyCells ?? false;
  // Row-wraps always find the first/last editable cell (skip = true) so a single Tab
  // never lands on the selection checkbox or any other non-interactive column.
  const resolved = getNextEditableCell({ api, backwards, nextCellPosition: nextPosition }, isRowWrap ? true : userSkip);

  if (resolved && resolved !== false) {
    try {
      api.setFocusedCell(resolved.rowIndex, resolved.column.getColId());
      // Fix B: after a row boundary crossing, scroll the grid to bring the newly
      // focused column fully into view (far left on forward wrap, far right on backward).
      if (isRowWrap || resolved.rowIndex !== currentRowIndex) {
        window.setTimeout(() => {
          try { api.ensureColumnVisible(resolved.column.getColId(), backwards ? 'end' : 'start'); } catch (e) {}
        }, 0);
      }
    } catch (e) {}
  }

  return true;
};

const getComparableValue = (value) => {
  if (typeof value === 'boolean' || typeof value === 'number') return value;
  return value?.trim?.() || null;
};

const getComparableCellValue = (value, isDateColumn) => {
  if (isDateColumn) return toDDMMYYYY(value) || null;
  return getComparableValue(value);
};

const normalizeToneText = (value) => `${value || ''}`.trim().toLowerCase();

const getStatusTone = (value, field) => {
  const text = normalizeToneText(value);

  if (!text) return 'empty';
  if (text.includes('complete') || text.includes('approved') || text === 'valid' || text === 'yes' || text === 'reportable') return 'success';
  if (text.includes('progress') || text.includes('assigned') || text.includes('review') || text.includes('sent')) return 'info';
  if (text.includes('triage') || text.includes('book') || text.includes('entry') || text.includes('initial') || text.includes('follow')) return 'primary';
  if (text.includes('invalid') || text.includes('denied') || text.includes('rejected') || text === 'no' || text.includes('non-reportable')) return 'danger';
  if (text.includes('hold') || text.includes('pending') || text.includes('ignored') || text.includes('appended')) return 'warning';
  if (field === 'seriousness' && text === 'yes') return 'danger';
  return 'neutral';
};

const StatusCell = ({ value, field }) => {
  if (!value) return <span className="ag-empty-value">-</span>;
  const tone = getStatusTone(value, field);
  return (
    <span className={`ag-status-pill ag-status-pill--${tone}`}>
      <span className="ag-status-dot" />
      <span className="ag-status-label">{value}</span>
    </span>
  );
};

const AssigneeCell = ({ value }) => {
  if (!value) return <span className="ag-empty-value">Unassigned</span>;
  return (
    <span className="ag-assignee-cell">
      <span className="ag-assignee-name">{value}</span>
    </span>
  );
};

const DateCell = ({ value }) => {
  if (!value) return <span className="ag-empty-value">dd-mm-yyyy</span>;
  return (
    <span className="ag-date-cell-value">
      <span className="ag-date-icon" />
      <span>{formateDateToDDMMYYYY(value)}</span>
    </span>
  );
};

const DateFloatingFilter = forwardRef((props, ref) => {
  const [value, setValue] = useState('');
  const pickerRef = useRef(null);

  const updateFilter = useCallback((nextValue) => {
    const formatted = formatDateInput(nextValue);
    setValue(formatted);

    const filterDate = toFilterDate(formatted);
    const model = filterDate ? {
      dateFrom: filterDate,
      filterType: 'date',
      type: 'equals',
    } : null;
    const columnId = props.column?.getColId?.();

    if (columnId && props.api?.setColumnFilterModel) {
      props.api.setColumnFilterModel(columnId, model).then(() => {
        props.api.onFilterChanged();
      });
      return;
    }

    props.parentFilterInstance((filterInstance) => {
      filterInstance.setModel(model);
      props.api.onFilterChanged();
    });
  }, [props]);

  useImperativeHandle(ref, () => ({
    onParentModelChanged(parentModel) {
      setValue(fromFilterDate(parentModel?.dateFrom));
    },
  }));

  return (
    <div className="ag-date-floating-filter">
      <input
        className="ag-date-floating-filter-input"
        value={value}
        placeholder="dd-mm-yyyy"
        inputMode="numeric"
        maxLength={10}
        onChange={(event) => {
          const nextValue = formatDateInput(event.target.value);
          setValue(nextValue);
          if (!nextValue || isValidDateInput(nextValue)) {
            updateFilter(nextValue);
          }
        }}
        onBlur={() => {
          if (!value || isValidDateInput(value)) {
            updateFilter(value);
          }
        }}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === 'Enter' && (!value || isValidDateInput(value))) {
            updateFilter(value);
          }
        }}
      />
      <input
        ref={pickerRef}
        className="ag-date-floating-filter-picker"
        type="date"
        aria-label="Select filter date"
        tabIndex={-1}
        value={toFilterDate(value)}
        onChange={(event) => updateFilter(fromFilterDate(event.target.value))}
        onKeyDown={(event) => event.stopPropagation()}
      />
      <button
        className="ag-date-floating-filter-button"
        type="button"
        aria-label="Open calendar"
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          try {
            pickerRef.current?.showPicker?.();
          } catch (error) {
            pickerRef.current?.click?.();
          }
        }}
      >
        <span className="ag-date-floating-filter-icon" aria-hidden="true" />
      </button>
    </div>
  );
});

const MultiSelectFloatingFilter = forwardRef((props, ref) => {
  const field = props.column?.getColId?.() || props.colDef?.field;
  const options = useMemo(
    () => props.filterOptions || props.colDef?.filterOptionsList || props.context?.filterOptionsByField?.[field] || props.colDef?.context?.filterOptions || [],
    [props.filterOptions, props.colDef?.filterOptionsList, props.context?.filterOptionsByField, field, props.colDef?.context?.filterOptions]
  );
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(props.context?.customFilterValues?.[field] || []);
  const [menuStyle, setMenuStyle] = useState({});
  const wrapperRef = useRef(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    setSelected(props.context?.customFilterValues?.[field] || []);
  }, [field, props.context?.customFilterValues]);

  useEffect(() => {
    if (!open) return undefined;

    const closeOnOutsideClick = (event) => {
      if (wrapperRef.current?.contains(event.target)) return;
      if (menuRef.current?.contains(event.target)) return;
      setOpen(false);
    };

    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;

    const updateMenuPosition = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;

      const menuWidth = Math.max(rect.width, 280);
      const left = Math.min(rect.left, window.innerWidth - menuWidth - 12);
      const availableBelow = window.innerHeight - rect.bottom - 8;
      const maxHeight = Math.max(160, Math.min(300, availableBelow - 12));

      setMenuStyle({
        left: `${Math.max(8, left)}px`,
        maxHeight: `${maxHeight}px`,
        top: `${rect.bottom + 4}px`,
        width: `${menuWidth}px`,
      });
    };

    updateMenuPosition();
    window.addEventListener('resize', updateMenuPosition);
    window.addEventListener('scroll', updateMenuPosition, true);

    return () => {
      window.removeEventListener('resize', updateMenuPosition);
      window.removeEventListener('scroll', updateMenuPosition, true);
    };
  }, [open]);

  useImperativeHandle(ref, () => ({
    onParentModelChanged() {},
  }));

  const normalizedSearch = search.trim().toLowerCase();
  const filteredOptions = useMemo(() => {
    const visible = options.filter((option) => `${option}`.toLowerCase().includes(normalizedSearch));
    const selectedFirst = [...selected, ...visible].filter((item, index, array) => array.indexOf(item) === index);
    return selectedFirst;
  }, [normalizedSearch, options, selected]);
  const label = selected.length ? `${selected.length} selected` : 'Select...';

  useEffect(() => {
    if (!field) {
      console.warn('MultiSelectFloatingFilter missing column id', props);
    }
  }, [field, props]);

  const applyFilterValues = useCallback((next) => {
    if (!field) return;
    setSelected(next);
    props.setCustomFilterValue?.(field, next);
    props.context?.setCustomFilterValue?.(field, next);
  }, [field, props]);

  const toggleValue = (option) => {
    const next = selected.includes(option)
      ? selected.filter((item) => item !== option)
      : [...selected, option];
    applyFilterValues(next);
  };

  return (
    <div className="ag-multi-floating-filter" ref={wrapperRef}>
      <button
        ref={triggerRef}
        className={`ag-multi-floating-filter-trigger ${selected.length ? 'has-value' : ''}`}
        type="button"
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        setOpen((next) => {
          const willOpen = !next;
          if (willOpen) setSearch('');
          return willOpen;
        });
      }}
      >
        <span>{label}</span>
        <span className="ag-multi-floating-filter-caret" aria-hidden="true" />
      </button>
      {open && createPortal(
        <div className="ag-track-table ag-multi-floating-filter-portal">
          <div
            className="ag-multi-floating-filter-menu"
            ref={menuRef}
            style={menuStyle}
            onClick={(event) => event.stopPropagation()}
            onMouseDown={(event) => event.stopPropagation()}
          >
            {selected.length > 0 && (
              <button
                className="ag-multi-floating-filter-clear ag-multi-floating-filter-clear--top"
                type="button"
                onClick={() => {
                  applyFilterValues([]);
                }}
              >
                Clear Selection
              </button>
            )}
            <input
              className="ag-multi-floating-filter-search"
              value={search}
              placeholder="Search..."
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => event.stopPropagation()}
              autoFocus
            />
            <div className="ag-multi-floating-filter-options">
              {filteredOptions.length ? filteredOptions.map((option) => (
                <label className="ag-multi-floating-filter-option" key={option}>
                  <span>{option}</span>
                  <input
                    type="checkbox"
                    checked={selected.includes(option)}
                    onChange={() => toggleValue(option)}
                  />
                </label>
              )) : (
                <div className="ag-multi-floating-filter-empty">No matches</div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
});

const commitInlineValue = (params, nextValue) => {
  const column = params.colDef?.context?.sourceColumn;
  params.context?.saveInlineCellChange?.({
    oldValue: params.value,
    newValue: nextValue,
    data: params.data,
    colDef: { ...params.colDef, context: { ...(params.colDef?.context || {}), sourceColumn: column } },
    node: params.node,
  });
};

const InlineSelectCell = ({ params, options }) => {
  const [value, setValue] = useState(params.value ?? '');
  const selectRef = useRef(null);
  const cellKey = `${params.node?.rowIndex}-${params.column?.getColId()}`;

  useEffect(() => {
    setValue(params.value ?? '');
  }, [params.value]);

  // Re-focus this cell's select after a remount caused by node.setData().
  // useLayoutEffect fires synchronously after DOM mutations and before the browser
  // paints, so focus is restored before any keydown can arrive at a defocused element.
  useLayoutEffect(() => {
    const commitTime = recentlyCommittedCells.get(cellKey);
    const hasKey = commitTime != null && (Date.now() - commitTime) < 300;
    if (hasKey) {
      selectRef.current?.focus();
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <select
      ref={selectRef}
      className="ag-inline-control ag-inline-control--select"
      tabIndex={-1}
      value={value ?? ''}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        if (moveGridFocusFromControl(event, params)) return;
        stopGridControlKeys(event);
        if ([' ', 'Enter', 'ArrowDown', 'ArrowUp'].includes(event.key)) {
          openNativePicker(event.currentTarget);
        }
      }}
      onChange={(event) => {
        const target = event.target;
        const newValue = target.value;
        setValue(newValue);
        recentlyCommittedCells.set(cellKey, Date.now());
        commitInlineValue(params, newValue || null);
        target.blur();
        target.focus();
        window.setTimeout(() => recentlyCommittedCells.delete(cellKey), 5000);
      }}
    >
      <option value="">Unassigned</option>
      {options.map((option) => (
        <option key={option} value={option}>{option}</option>
      ))}
    </select>
  );
};

const InlineTextCell = ({ params, textarea = false }) => {
  const [value, setValue] = useState(params.value ?? '');
  const inputRef = useRef(null);

  useEffect(() => {
    setValue(params.value ?? '');
  }, [params.value]);

  const commit = () => commitInlineValue(params, value);
  const Control = textarea ? 'textarea' : 'input';

  return (
    <Control
      ref={inputRef}
      className={`ag-inline-control ag-inline-control--${textarea ? 'textarea' : 'text'}`}
      tabIndex={-1}
      value={value ?? ''}
      rows={textarea ? 1 : undefined}
      onClick={(event) => event.stopPropagation()}
      onMouseDown={(event) => event.stopPropagation()}
      onChange={(event) => setValue(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (moveGridFocusFromControl(event, params)) return;
        stopGridControlKeys(event);
        if (!textarea && event.key === 'Enter') {
          event.preventDefault();
          commit();
          inputRef.current?.blur();
        }
      }}
    />
  );
};

const InlineDateCell = ({ params }) => {
  const [value, setValue] = useState(toDDMMYYYY(params.value));
  const [invalid, setInvalid] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    setValue(toDDMMYYYY(params.value));
    setInvalid(false);
  }, [params.value]);

  const commit = (showAlert = false) => {
    const nextValue = formatDateInput(value);

    if (!nextValue) {
      setInvalid(false);
      commitInlineValue(params, null);
      return true;
    }

    if (!isValidDateInput(nextValue)) {
      setInvalid(true);
      if (showAlert) {
        toast.warn('Please enter a valid date in DD-MM-YYYY format.');
      }
      window.setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 0);
      return false;
    }

    setInvalid(false);
    setValue(nextValue);
    commitInlineValue(params, toApiDate(nextValue));
    return true;
  };

  return (
    <input
      ref={inputRef}
      className={`ag-inline-control ag-inline-control--date ${invalid ? 'is-invalid' : ''}`}
      tabIndex={-1}
      value={value || ''}
      placeholder="dd-mm-yyyy"
      inputMode="numeric"
      maxLength={10}
      onClick={(event) => event.stopPropagation()}
      onMouseDown={(event) => event.stopPropagation()}
      onChange={(event) => {
        setValue(formatDateInput(event.target.value));
        setInvalid(false);
      }}
      onBlur={() => commit(true)}
      onKeyDown={(event) => {
        if (event.key === 'Tab') {
          if (!commit(true)) {
            event.preventDefault();
            event.stopPropagation();
            return;
          }
          if (moveGridFocusFromControl(event, params)) return;
        }
        stopGridControlKeys(event);

        if (event.key === 'Enter') {
          event.preventDefault();
          commit(true);
          inputRef.current?.blur();
        }
      }}
    />
  );
};

const CaseNumberCell = ({ value }) => {
  if (!value) return <span className="ag-empty-value">-</span>;
  return <span className="ag-case-number-cell">{value}</span>;
};

const buildTableFilters = (filterModel = {}, columns = [], customFilterModel = {}) => {
  const byField = new Map(columns.map((col) => [col.dataField, col]));

  const filters = Object.entries(filterModel).reduce((acc, [field, model]) => {
    const col = byField.get(field);
    if (!model) return acc;

    if (model.filterType === 'set') {
      acc[field] = {
        filterVal: model.values || [],
        filterType: 'select',
        comparator: 'LIKE',
      };
      return acc;
    }

    acc[field] = {
      filterVal: `${model.dateFrom || model.filter || ''}`.replace(/\s+\d{2}:\d{2}:\d{2}$/, ''),
      filterType: isDateLikeColumn(col) ? 'date' : model.filterType || 'text',
      comparator: 'LIKE',
    };
    return acc;
  }, {});

  Object.entries(customFilterModel).forEach(([field, values]) => {
    if (!values?.length) {
      delete filters[field];
      return;
    }
    filters[field] = {
      filterVal: values.map((value) => (value === 'Unassigned' ? 'none' : value)),
      filterType: 'select',
      comparator: 'LIKE',
    };
  });

  return filters;
};

const getPaginationItems = (currentPage, pageCount) => {
  const items = new Set([1, pageCount, currentPage - 1, currentPage, currentPage + 1]);
  if (currentPage <= 3) {
    items.add(2);
    items.add(3);
  }
  if (currentPage >= pageCount - 2) {
    items.add(pageCount - 1);
    items.add(pageCount - 2);
  }

  const pages = [...items]
    .filter((item) => item >= 1 && item <= pageCount)
    .sort((a, b) => a - b);

  return pages.reduce((acc, pageNumber, index) => {
    if (index > 0 && pageNumber - pages[index - 1] > 1) acc.push(`ellipsis-${pageNumber}`);
    acc.push(pageNumber);
    return acc;
  }, []);
};

const AgGridTrackTable = ({
  data = [],
  totalCount,
  page,
  sizePerPage,
  cols = [],
  selectedCaseIds = [],
  setSelectedCaseIds,
  setData,
  hideFilters,
  onTableChange,
  filterClearVersion,
  onSaveCellChange,
}) => {
  const gridRef = useRef(null);
  const columnPanelRef = useRef(null);
  const stateLoadedRef = useRef(false);
  const skipNextStateSaveRef = useRef(false);
  const customFilterModelRef = useRef({});
  const [currentPage, setCurrentPage] = useState(page || 1);
  const [columnPanelMode, setColumnPanelMode] = useState(null);
  const [hiddenColumnFields, setHiddenColumnFields] = useState(() => new Set());
  const [pinnedColumns, setPinnedColumns] = useState({});
  const [skipReadonlyCells, setSkipReadonlyCells] = useState(false);
  const [customFilterModel, setCustomFilterModel] = useState({});
  const { loggedUserName, isAdmin, isManager, currentClientId, hasTriageFeature, hasBookInFeature, toSkipClientCases } = useGlobalData();
  const gridStateKey = useMemo(() => `safetrack.aggrid.allcases.${currentClientId || 'default'}`, [currentClientId]);

  useEffect(() => {
    setCurrentPage(page || 1);
  }, [page]);

  useEffect(() => {
    if (!columnPanelMode) return undefined;

    const closeOnOutsideClick = (event) => {
      const target = event.target;
      if (columnPanelRef.current?.contains(target)) return;
      if (target?.closest?.('.ag-grid-tool-button')) return;
      setColumnPanelMode(null);
    };

    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, [columnPanelMode]);

  useEffect(() => {
    gridRef.current?.api?.forEachNode((node) => {
      const shouldBeSelected = selectedCaseIds.includes(node.data?.id);
      // Only call setSelected when the state actually needs to change.
      // Calling it unconditionally triggers an AG Grid grid-wide row refresh even
      // for no-op updates, causing an extra remount cycle on every inline edit
      // (cycle 3 on My Cases), which steals focus before the user can press Tab.
      if (node.isSelected() !== shouldBeSelected) {
        node.setSelected(shouldBeSelected);
      }
    });
  }, [data, selectedCaseIds]);

  useEffect(() => {
    gridRef.current?.api?.setFilterModel(null);
    customFilterModelRef.current = {};
    setCustomFilterModel({});
  }, [filterClearVersion]);

  const availableColumns = useMemo(() => cols.filter((col) => !col.hidden), [cols]);
  const visibleColumns = useMemo(
    () => availableColumns.filter((col) => !hiddenColumnFields.has(col.dataField)),
    [availableColumns, hiddenColumnFields],
  );

  const getCurrentFilters = useCallback((customModel = customFilterModelRef.current) => (
    buildTableFilters(gridRef.current?.api?.getFilterModel?.(), visibleColumns, customModel)
  ), [visibleColumns]);

  const pushTableChange = useCallback((nextPage, customModel = customFilterModelRef.current) => {
    if (!onTableChange) return;

    const api = gridRef.current?.api;
    const sort = api?.getColumnState?.().find((col) => col.sort);
    const filters = getCurrentFilters(customModel);
    onTableChange('filter', {
      filters,
      sortField: sort?.colId,
      sortOrder: sort?.sort,
      page: nextPage,
      sizePerPage: sizePerPage || pageSize,
    });
  }, [getCurrentFilters, onTableChange, sizePerPage]);

  const setCustomFilterValue = useCallback((field, values) => {
    const selectedValues = Array.isArray(values) ? values : [];
    const next = {
      ...customFilterModelRef.current,
      [field]: selectedValues,
    };
    if (!selectedValues.length) delete next[field];

    customFilterModelRef.current = next;
    setCustomFilterModel(next);
    setCurrentPage(1);

    if (!selectedValues.length) {
      const api = gridRef.current?.api;
      if (api?.setColumnFilterModel) {
        api.setColumnFilterModel(field, null).then(() => {
          pushTableChange(1, next);
        });
        return;
      }
    }

    window.requestAnimationFrame(() => pushTableChange(1, next));
  }, [pushTableChange]);

  useEffect(() => {
    const fields = new Set(availableColumns.map((col) => col.dataField));
    if (!fields.size) return;

    stateLoadedRef.current = false;
    try {
      const saved = JSON.parse(sessionStorage.getItem(gridStateKey) || '{}');
      setHiddenColumnFields(new Set((saved.hiddenColumns || []).filter((field) => fields.has(field))));
      setPinnedColumns(Object.fromEntries(
        Object.entries(saved.pinnedColumns || {}).filter(([field]) => field === '__selection__' || fields.has(field)),
      ));
      setSkipReadonlyCells(Boolean(saved.skipReadonlyCells));
    } catch (error) {
      setHiddenColumnFields(new Set());
      setPinnedColumns({});
      setSkipReadonlyCells(false);
    }

    skipNextStateSaveRef.current = true;
    stateLoadedRef.current = true;
  }, [availableColumns, gridStateKey]);

  useEffect(() => {
    if (!stateLoadedRef.current) return;
    if (skipNextStateSaveRef.current) {
      skipNextStateSaveRef.current = false;
      return;
    }
    sessionStorage.setItem(gridStateKey, JSON.stringify({
      hiddenColumns: [...hiddenColumnFields],
      pinnedColumns,
      skipReadonlyCells,
    }));
  }, [gridStateKey, hiddenColumnFields, pinnedColumns, skipReadonlyCells]);

  const applyColumnPreferences = useCallback((api = gridRef.current?.api) => {
    if (!api) return;
    api.applyColumnState?.({
      state: availableColumns.map((col) => ({
        colId: col.dataField,
        hide: hiddenColumnFields.has(col.dataField),
        pinned: pinnedColumns[col.dataField] || null,
      })),
      applyOrder: false,
    });
  }, [availableColumns, hiddenColumnFields, pinnedColumns]);

  useEffect(() => {
    applyColumnPreferences();
  }, [applyColumnPreferences]);

  const updateRowLocal = useCallback((updated) => {
    setData((prev) => {
      const idx = prev.findIndex((item) => item.id === updated.id);
      if (idx === -1) return prev;
      const copy = [...prev];
      copy[idx] = { ...copy[idx], ...updated };
      return copy;
    });
  }, [setData]);

  const saveCellChange = useCallback(async ({ oldValue: oldValueIn, newValue: newValueIn, data: row, colDef, node }) => {
    const column = colDef?.context?.sourceColumn;
    if (!column || !row) return;

    const field = column.dataField;

    try {
    const isDateColumn = isDateLikeColumn(column);
    const oldValue = getComparableCellValue(oldValueIn, isDateColumn);
    const newValue = normalizeEditorValue(newValueIn, isDateColumn);
    const nextComparableValue = getComparableCellValue(newValue, isDateColumn);

    if (oldValue === nextComparableValue || (!oldValue && !nextComparableValue)) {
      updateRowLocal(row);
      return;
    }

    let updatedCase = { ...row, [field]: newValue };
    const now = formattedIST();

    if (field === 'caseStatus') {
      updatedCase = await statusUpdateFlow(updatedCase, oldValue, newValue, hasBookInFeature, toSkipClientCases);
      updateRowLocal(updatedCase);
      node.setData(updatedCase);
      return;
    }

    if (['de', 'qr', 'mr'].includes(field)) {
      if (newValue) {
        updatedCase[`assignedDate${field[0].toUpperCase() + field.slice(1)}`] = now;
        updatedCase[`${field}Status`] = 'Assigned';
      } else {
        updatedCase[`assignedDate${field[0].toUpperCase() + field.slice(1)}`] = null;
        updatedCase[`${field}Status`] = null;
      }

      if (hasTriageFeature && newValue && !updatedCase.isHighPriority) {
        updatedCase.isHighPriority = window.confirm('Do you want make it high priority case?');
      }
      node.setData(updatedCase);
      await updateCase(updatedCase);
      updateRowLocal(updatedCase);
      return;
    }

    if (field === 'reportingAssignedTo') {
      if (newValue) {
        updatedCase.reportingAssignedAt = now;
        updatedCase.reportingStatus = 'Assigned';
      } else {
        updatedCase.reportingAssignedAt = null;
        updatedCase.reportingStatus = null;
      }
      node.setData(updatedCase);
      await updateCase(updatedCase);
      updateRowLocal(updatedCase);
      return;
    }

    if (field === 'bookInAssignedTo') {
      updatedCase.bookInAssignedDate = now;
      updatedCase.bookInWorkStatus = 'Assigned';
    }

    if (field === 'triageAssignedTo') {
      updatedCase.triageAssignedAt = now;
      updatedCase.triageStatus = 'Assigned';
    }

    if (['deStatus', 'qrStatus', 'mrStatus', 'triageStatus', 'reportingStatus'].includes(field)) {
      updatedCase = updateCaseFields(updatedCase, field, newValue, hasBookInFeature, hasTriageFeature);
    }

    if (field === 'bookInWorkStatus') {
      if (newValue === 'Assigned') {
        updatedCase.bookInAssignedDate = updatedCase.bookInAssignedDate ?? now;
        updatedCase.bookInStartedAt = updatedCase.bookInStartedAt ?? now;
        updatedCase.bookInCompletedAt = null;
      }
      if (newValue === 'In Progress') {
        updatedCase.bookInStartedAt = updatedCase.bookInStartedAt ?? now;
        updatedCase.bookInCompletedAt = null;
      }
      if (newValue === 'Completed') {
        if (!validateCaseNumber(updatedCase.caseNumber, hasBookInFeature && hasTriageFeature)) {
          updatedCase.bookInWorkStatus = oldValue;
          updateRowLocal(updatedCase);
          node.setData(updatedCase);
          return;
        }

        updatedCase.bookInCompletedAt = now;
        updatedCase.TAT_date = updatedCase.TAT_date ?? calculateDaysDifference(updatedCase.bookInReceiptDate, updatedCase.bookInCompletedAt);
        if (updatedCase.validity?.trim() === 'Invalid' || ['Invalid', 'Ignored', 'Appended'].includes(updatedCase.bookInStatus?.trim())) {
          updatedCase.caseStatus = 'BookIn';
          updatedCase.isCaseOpen = false;
          node.setData(updatedCase);
          await updateCase(updatedCase);
          updateRowLocal(updatedCase);
          return;
        }
        updatedCase.caseStatus = hasBookInFeature && hasTriageFeature ? 'Review' : 'Data Entry';
      }
    }

    if (newValue && `${newValue}`.trim() === 'Completed' && field !== 'bookInStatus' && column?.editor?.type === Type.SELECT) {
      const arrCaseNums = updatedCase.caseNumber?.split(',') || [];
      let casesToCloseOrUpdate = [];

      if (arrCaseNums.length > 1) {
        const casesToCreate = [];
        for (let i = 1; i < arrCaseNums.length; i += 1) {
          const caseNum = arrCaseNums[i]?.trim();
          if (!caseNum) continue;

          const { id, ...rest } = updatedCase;
          let restOfCase = { ...rest, caseNumber: caseNum, OM_ID: id };
          if (field === 'bookInWorkStatus') {
            const existingCases = await fetchByCaseNumberAll(caseNum, currentClientId);
            if (existingCases?.length > 1) {
              const { casesToClose, caseUpdated } = fetchDuplicateCases(existingCases, updatedCase.caseStatus);
              if (caseUpdated) casesToCloseOrUpdate.push(caseUpdated);
              if (casesToClose?.length) {
                casesToCloseOrUpdate = [...casesToCloseOrUpdate, ...casesToClose];
                restOfCase = null;
              }
            }
          }
          if (restOfCase) casesToCreate.push(restOfCase);
        }

        if (casesToCloseOrUpdate.length > 0) {
          updateCase(casesToCloseOrUpdate).catch(() => {});
          setData((prevData) => prevData.filter((item) => {
            const matchedCase = casesToCloseOrUpdate.find((c) => c.id === item.id);
            return matchedCase ? matchedCase.isCaseOpen : true;
          }));
        }

        if (casesToCreate.length) {
          const created = await createNewCases(casesToCreate);
          setData((prev) => [...created, ...prev]);
        }
      }

      const existingCases = hasBookInFeature && !hasTriageFeature && updatedCase.caseNumber
        ? await fetchByCaseNumberAll(arrCaseNums[0] || updatedCase.caseNumber, currentClientId)
        : [];

      if (existingCases && existingCases.length > 1) {
        const { casesToClose, caseUpdated } = fetchDuplicateCases(existingCases, updatedCase.caseStatus);
        if (caseUpdated) {
          updatedCase = caseUpdated;
          updatedCase[field] = newValue;
          updatedCase = updateCaseFields(updatedCase, field, newValue, hasBookInFeature, hasTriageFeature);
          updatedCase = await updateToNext(updatedCase, toSkipClientCases);
          updateRowLocal(updatedCase);
          node.setData(updatedCase);
        }

        if (casesToClose?.length > 0) {
          updateCase(casesToClose).catch(() => {});
          setData((prevData) => prevData.filter((item) => {
            const matchedCase = casesToClose.find((c) => c.id === item.id);
            return matchedCase ? matchedCase.isCaseOpen : true;
          }));
        }
        return;
      }

      updatedCase.caseNumber = arrCaseNums[0] || updatedCase.caseNumber;
      updatedCase = await updateToNext(updatedCase, toSkipClientCases);
      updateRowLocal(updatedCase);
      node.setData(updatedCase);
      return;
    }

    if (field === 'ird_frd' || field === 'frd') {
      updatedCase.casesOpen = getDaysOpen(updatedCase);
    }

    if (field === 'bookInReceiptDate') {
      updatedCase.TAT_date = calculateDaysDifference(updatedCase.bookInReceiptDate, updatedCase.bookInCompletedAt);
    }

    if (field === 'bookInReceiptDate' || field === 'ird_frd' || field === 'frd') {
      const irdFrd = updatedCase.frd || updatedCase.ird_frd;
      updatedCase.allocation_Received_on = calculateDaysDifference(irdFrd, updatedCase.bookInReceiptDate);
    }

    if (field === 'bookInStatus') {
      updatedCase.bookInStatus = newValue;
      if (['Invalid', 'Ignored', 'Appended'].includes(updatedCase.bookInStatus?.trim())) {
        updatedCase.caseStatus = 'BookIn';
      }
    }

    node.setData(updatedCase);
    await updateCase(updatedCase);
    updateRowLocal(updatedCase);
    } catch (error) {
      const reverted = { ...row, [field]: oldValueIn };
      node.setData(reverted);
      updateRowLocal(reverted);
    }
  }, [currentClientId, hasBookInFeature, hasTriageFeature, setData, toSkipClientCases, updateRowLocal]);

  const handleCellSave = onSaveCellChange || saveCellChange;

  // Computed separately from columnDefs so that row data changes (from updateRowLocal)
  // do NOT cause columnDefs to recompute. columnDefs recomputing on every edit was
  // causing AG Grid to recreate all cell renderers for all visible rows, not just the
  // edited one. filterOptionsByField is passed via context so filters read it live.
  const filterOptionsByField = useMemo(() => {
    const result = {};
    availableColumns.forEach((col) => {
      if (col.filter !== false && MULTI_SELECT_FILTER_FIELDS.has(col.dataField)) {
        result[col.dataField] = toFilterOptions(col, data);
      }
    });
    return result;
  }, [availableColumns, data]);

  const columnDefs = useMemo(() => availableColumns.map((col) => {
    const isSelect = col.editor?.type === Type.SELECT;
    const isDate = isDateLikeColumn(col);
    const isFilterEnabled = col.filter !== false;
    const hasMultiSelectFilter = isFilterEnabled && MULTI_SELECT_FILTER_FIELDS.has(col.dataField);
    const isTextarea = col.editor?.type === Type.TEXTAREA;
    const isEditable = col.editable !== false;
    const isStatus = STATUS_FIELDS.has(col.dataField) || /status|validity|reportability|seriousness|significance/i.test(col.dataField);
    const isAssignee = ASSIGNEE_FIELDS.has(col.dataField);

    return {
      field: col.dataField,
      headerName: col.text,
      context: { sourceColumn: col },
      hide: hiddenColumnFields.has(col.dataField),
      pinned: pinnedColumns[col.dataField],
      ...(col.flex != null ? { flex: col.flex } : { width: Number(col.width || col.headerStyle?.width?.replace('px', '')) || 150 }),
      minWidth: Number(col.headerStyle?.minWidth?.replace('px', '')) || Number(col.width) || 120,
      editable: false,
      sortable: col.sort !== false,
      filter: isFilterEnabled ? (isDate ? 'agDateColumnFilter' : 'agTextColumnFilter') : false,
      floatingFilter: isFilterEnabled && !hideFilters,
      floatingFilterComponent: isFilterEnabled && isDate ? DateFloatingFilter : hasMultiSelectFilter ? MultiSelectFloatingFilter : undefined,
      floatingFilterComponentParams: hasMultiSelectFilter ? { setCustomFilterValue } : undefined,
      suppressFloatingFilterButton: true,
      filterParams: isDate ? {
        browserDatePicker: true,
        maxNumConditions: 1,
        filterOptions: ['equals'],
        comparator: (filterLocalDateAtMidnight, cellValue) => {
          if (!cellValue) return -1;
          const cellDateValue = new Date(cellValue);
          const cellDate = new Date(cellDateValue.getFullYear(), cellDateValue.getMonth(), cellDateValue.getDate());
          if (cellDate < filterLocalDateAtMidnight) return -1;
          if (cellDate > filterLocalDateAtMidnight) return 1;
          return 0;
        },
      } : {
        maxNumConditions: 1,
        filterOptions: ['contains'],
      },
      valueGetter: col.dataField === 'casesOpen' ? (params) => getDaysOpen(params.data) : undefined,
      valueFormatter: (params) => {
        if (typeof col.formatter === 'function') return col.formatter(params.value, params.data);
        if (isDate) return formateDateToDDMMYYYY(params.value);
        return params.value ?? '';
      },
      cellRenderer: (params) => {
        const canEdit = typeof col.editable === 'function' ? col.editable(params.value, params.data) : Boolean(col.editable);
        if (isStatus && !canEdit) return <StatusCell value={params.value} field={col.dataField} />;
        if (isAssignee && !canEdit) return <AssigneeCell value={params.value} />;
        if (isDate && !canEdit) return <DateCell value={params.value} />;
        if (canEdit && isSelect) return <InlineSelectCell params={params} options={toEditorOptions(col.editor?.options)} />;
        if (canEdit && isDate) return <InlineDateCell params={params} />;
        if (canEdit && isTextarea) return <InlineTextCell params={params} textarea />;
        if (canEdit) return <InlineTextCell params={params} />;
        if (col.dataField === 'caseNumber') return <CaseNumberCell value={params.value} />;
        if (typeof col.formatter === 'function') return col.formatter(params.value, params.data);
        return params.value ?? '';
      },
      cellClass: (params) => [
        isEditable ? 'editable-cell' : '',
        isSelect ? 'editable-select-cell' : '',
        isDate ? 'editable-date-cell' : '',
        isStatus ? 'status-cell' : '',
        isAssignee ? 'assignee-cell' : '',
        isAssignee ? `assignee-cell--${col.dataField}` : '',
        col.dataField === 'caseNumber' ? 'case-number-cell' : '',
        !params.value && isEditable ? 'empty-editable-cell' : '',
      ].filter(Boolean),
    };
  }), [availableColumns, hiddenColumnFields, hideFilters, pinnedColumns, setCustomFilterValue]);

  const defaultColDef = useMemo(() => ({
    resizable: true,
    sortable: true,
    suppressHeaderMenuButton: true,
    suppressHeaderFilterButton: true,
    autoHeaderHeight: true,
    wrapHeaderText: true,
    suppressKeyboardEvent: (params) => {
      const target = params.event?.target;
      const insideControl = !!target?.closest?.('.ag-inline-control, .ag-inline-date');
      if (!insideControl) return false;
      // Suppress ALL keys from inline controls (including Tab). Tab is handled
      // explicitly by moveGridFocusFromControl via api.setFocusedCell so we don't
      // need AG Grid's tabToNextCell. Suppressing Tab here avoids double-navigation
      // on screens where AG Grid's capture listener fires before our onKeyDown.
      return true;
    },
    // AG Grid v33 crashes in ColumnGroupService.getColGroupAtLevel when Tab is pressed
    // on a column header in a flat (non-grouped) column structure. Suppress Tab in
    // headers to prevent GridHeaderCtrl.onTabKeyDown from running that broken code path.
    suppressHeaderKeyboardEvent: (params) => params.event?.key === 'Tab',
  }), []);

  const rowClassRules = useMemo(() => ({
    'high-priority-row': (params) => {
      const row = params.data;
      return row?.isHighPriority && ([row.de, row.qr, row.mr].includes(loggedUserName) || isAdmin || isManager);
    },
  }), [isAdmin, isManager, loggedUserName]);

  const applyRemoteChange = useCallback((nextPage = currentPage) => {
    pushTableChange(nextPage);
  }, [currentPage, pushTableChange]);

  const total = totalCount || data.length || 0;
  const pageCount = Math.max(1, Math.ceil(total / (sizePerPage || pageSize)));
  const paginationItems = getPaginationItems(currentPage, pageCount);

  const goToPage = (nextPage) => {
    const boundedPage = Math.min(Math.max(nextPage, 1), pageCount);
    setCurrentPage(boundedPage);
    applyRemoteChange(boundedPage);
  };

  const toggleColumn = (field) => {
    setHiddenColumnFields((prev) => {
      const next = new Set(prev);
      if (next.has(field)) next.delete(field);
      else next.add(field);
      return next;
    });
  };

  const pinColumn = (field, side) => {
    setPinnedColumns((prev) => {
      const next = { ...prev };
      if (!side || next[field] === side) delete next[field];
      else next[field] = side;
      return next;
    });
  };

  const clearPinnedColumns = () => {
    setPinnedColumns({});
    gridRef.current?.api?.applyColumnState?.({
      state: availableColumns.map((col) => ({ colId: col.dataField, pinned: null })),
      applyOrder: false,
    });
  };

  const showAllColumns = () => {
    setHiddenColumnFields(new Set());
    gridRef.current?.api?.applyColumnState?.({
      state: availableColumns.map((col) => ({ colId: col.dataField, hide: false })),
      applyOrder: false,
    });
  };

  const selectionColumnDef = useMemo(() => ({
    pinned: pinnedColumns.__selection__ || null,
    width: 50,
    minWidth: 50,
    maxWidth: 56,
    sortable: false,
  }), [pinnedColumns.__selection__]);

  return (
    <div className="mt-4 ag-track-table-shell">
      <div className="ag-grid-tools">
        <button
          className={`ag-grid-tool-button ag-grid-tool-button--visibility ${columnPanelMode === 'visibility' ? 'active' : ''}`}
          type="button"
          onClick={() => setColumnPanelMode((mode) => (mode === 'visibility' ? null : 'visibility'))}
        >
          Show / Hide Columns
        </button>
        <button className="ag-grid-tool-button ag-grid-tool-button--visibility" type="button" onClick={showAllColumns}>
          Show All Columns
        </button>
        <button
          className={`ag-grid-tool-button ag-grid-tool-button--freeze ${columnPanelMode === 'freeze' ? 'active' : ''}`}
          type="button"
          onClick={() => setColumnPanelMode((mode) => (mode === 'freeze' ? null : 'freeze'))}
        >
          Freeze Columns
        </button>
        <button className="ag-grid-tool-button ag-grid-tool-button--freeze" type="button" onClick={clearPinnedColumns}>
          Unfreeze All Columns
        </button>
        <label className="ag-grid-skip-readonly-toggle">
          <input
            type="checkbox"
            checked={skipReadonlyCells}
            onChange={(event) => setSkipReadonlyCells(event.target.checked)}
          />
          <span>Skip Read-Only Cells</span>
        </label>
        {columnPanelMode && (
          <div className="ag-column-panel" ref={columnPanelRef}>
            <div className="ag-column-panel-header">
              <span>{columnPanelMode === 'visibility' ? 'Visible Columns' : 'Frozen Columns'}</span>
              <button type="button" onClick={() => setColumnPanelMode(null)} aria-label="Close column panel">&times;</button>
            </div>
            <div className="ag-column-panel-description">
              {columnPanelMode === 'visibility'
                ? 'Untick a column to hide it from this grid.'
                : 'Freeze important columns to the left or right side of the grid.'}
            </div>
            {columnPanelMode === 'visibility' && availableColumns.map((col) => (
                <label className="ag-column-panel-row ag-column-visible-toggle" key={col.dataField}>
                  <span>{col.text}</span>
                  <input type="checkbox" checked={!hiddenColumnFields.has(col.dataField)} onChange={() => toggleColumn(col.dataField)} />
                </label>
              ))}
            {columnPanelMode === 'freeze' && (
                <div className="ag-column-panel-row ag-column-panel-row--selection" key="__selection__">
                  <span className="ag-column-name">Row Selection</span>
                  <div className="ag-column-pin-actions">
                    <button type="button" className={!pinnedColumns.__selection__ ? 'active' : ''} onClick={() => pinColumn('__selection__', null)}>
                      Free
                    </button>
                    <button type="button" className={pinnedColumns.__selection__ === 'left' ? 'active' : ''} onClick={() => pinColumn('__selection__', 'left')}>
                      Left
                    </button>
                    <button type="button" className={pinnedColumns.__selection__ === 'right' ? 'active' : ''} onClick={() => pinColumn('__selection__', 'right')}>
                      Right
                    </button>
                  </div>
                </div>
              )}
            {columnPanelMode === 'freeze' && availableColumns.map((col) => (
                <div className="ag-column-panel-row" key={col.dataField}>
                  <span className="ag-column-name">{col.text}</span>
                  <div className="ag-column-pin-actions">
                    <button type="button" className={!pinnedColumns[col.dataField] ? 'active' : ''} onClick={() => pinColumn(col.dataField, null)}>
                      Free
                    </button>
                    <button type="button" className={pinnedColumns[col.dataField] === 'left' ? 'active' : ''} onClick={() => pinColumn(col.dataField, 'left')}>
                      Left
                    </button>
                    <button type="button" className={pinnedColumns[col.dataField] === 'right' ? 'active' : ''} onClick={() => pinColumn(col.dataField, 'right')}>
                      Right
                    </button>
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>
      <div className={`ag-theme-quartz ag-track-table ${hideFilters ? 'hide-filter' : ''}`}>
        <AgGridReact
          ref={gridRef}
          theme="legacy"
          rowData={data}
          columnDefs={columnDefs}
          defaultColDef={defaultColDef}
          context={{
            customFilterValues: customFilterModel,
            saveInlineCellChange: handleCellSave,
            setCustomFilterValue,
            filterOptionsByField,
            skipReadonlyCells,
          }}
          getRowId={(params) => String(params.data.id)}
          rowSelection={{
            mode: 'multiRow',
            checkboxes: true,
            headerCheckbox: true,
            enableClickSelection: false,
          }}
          selectionColumnDef={selectionColumnDef}
          rowClassRules={rowClassRules}
          rowHeight={42}
          headerHeight={54}
          floatingFiltersHeight={44}
          tabToNextCell={(params) => {
            const result = getNextEditableCell(params, skipReadonlyCells);
            // Fix B: scroll to show the newly focused cell when crossing a row boundary.
            if (result && result !== false) {
              const cur = params.api?.getFocusedCell?.();
              if (cur && result.rowIndex !== cur.rowIndex) {
                window.setTimeout(() => {
                  try { params.api.ensureColumnVisible(result.column.getColId(), params.backwards ? 'end' : 'start'); } catch (e) {}
                }, 0);
              }
            }
            return result;
          }}
          onGridReady={(event) => {
            applyColumnPreferences(event.api);
            // Safety net: prevent ag-body-horizontal-scroll-viewport from receiving Tab focus.
            // This div is tabIndex=0 in AG Grid legacy theme. If focus lands there and Tab is
            // pressed, GridHeaderCtrl.onTabKeyDown crashes because getColGroupAtLevel returns
            // null for flat (non-grouped) column structures. tabToNextCell row-wrapping is the
            // primary fix; this is belt-and-suspenders in case focus reaches here another way.
            event.api.getGridElement?.()
              ?.querySelectorAll('.ag-body-horizontal-scroll-viewport')
              .forEach((el) => el.setAttribute('tabindex', '-1'));
          }}
          onCellFocused={focusInlineControlInCell}
          onCellValueChanged={handleCellSave}
          onSelectionChanged={(event) => {
            const ids = event.api.getSelectedRows().map((row) => row.id);
            setSelectedCaseIds(ids);
          }}
          onFilterChanged={() => {
            setCurrentPage(1);
            applyRemoteChange(1);
          }}
          onSortChanged={() => applyRemoteChange(currentPage)}
          overlayNoRowsTemplate="<div class='ag-empty-state'>No data available</div>"
        />
      </div>
      <div className="ag-track-pagination">
        <span className="td-pagination-total">
          Showing <strong>{total ? ((currentPage - 1) * (sizePerPage || pageSize)) + 1 : 0}</strong> to{' '}
          <strong>{Math.min(currentPage * (sizePerPage || pageSize), total)}</strong> of <strong>{total}</strong> entries
        </span>
        <div className="ag-track-pagination-actions">
          <label className="ag-page-size-control">
            <span>Show</span>
            <select
              value={sizePerPage || pageSize}
              onChange={(event) => {
                setCurrentPage(1);
                onTableChange?.('pagination', {
                  page: 1,
                  sizePerPage: Number(event.target.value),
                  filters: getCurrentFilters(),
                });
              }}
            >
              {[25, 50, 100, 200].map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          </label>
          <button className="ag-page-button ag-page-button--arrow" disabled={currentPage <= 1} onClick={() => goToPage(1)} aria-label="First page">&laquo;</button>
          <button className="ag-page-button ag-page-button--arrow" disabled={currentPage <= 1} onClick={() => goToPage(currentPage - 1)} aria-label="Previous page">&lsaquo;</button>
          {paginationItems.map((item) => (
            typeof item === 'number' ? (
              <button
                key={item}
                className={`ag-page-button ${item === currentPage ? 'active' : ''}`}
                onClick={() => goToPage(item)}
                aria-current={item === currentPage ? 'page' : undefined}
              >
                {item}
              </button>
            ) : (
              <span key={item} className="ag-page-ellipsis">...</span>
            )
          ))}
          <button className="ag-page-button ag-page-button--arrow" disabled={currentPage >= pageCount} onClick={() => goToPage(currentPage + 1)} aria-label="Next page">&rsaquo;</button>
          <button className="ag-page-button ag-page-button--arrow" disabled={currentPage >= pageCount} onClick={() => goToPage(pageCount)} aria-label="Last page">&raquo;</button>
          <span className="ag-track-page-indicator">Page {currentPage} of {pageCount}</span>
          <label className="ag-page-jump-control">
            <span>Go to</span>
            <select value={currentPage} onChange={(event) => goToPage(Number(event.target.value))}>
              {Array.from({ length: pageCount }, (_, index) => index + 1).map((pageNumber) => (
                <option key={pageNumber} value={pageNumber}>{pageNumber}</option>
              ))}
            </select>
          </label>
        </div>
      </div>
    </div>
  );
};

export default AgGridTrackTable;
