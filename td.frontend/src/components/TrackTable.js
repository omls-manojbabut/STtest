import React, { useMemo, useCallback, useRef } from 'react';
import BootstrapTable from 'react-bootstrap-table-next';
import cellEditFactory, { Type } from 'react-bootstrap-table2-editor';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'react-bootstrap-table-next/dist/react-bootstrap-table2.min.css';
import paginationFactory from 'react-bootstrap-table2-paginator';
import {createNewCases, fetchByCaseNumberAll, updateCase } from '../services/API';
import { useGlobalData } from '../services/GlobalContext';
import {calculateDaysDifference, fetchDuplicateCases, formattedIST, getDaysOpen } from '../Utility';
import filterFactory from 'react-bootstrap-table2-filter';
import { enhanceColumnsWithFilter } from '../services/ColumnFIlterRegister';
import { statusUpdateFlow, validateCaseNumber } from '../services/Helpers';
import { updateCaseFields, updateToNext } from '../services/Utills';

const pageSize = 100;

const TrackTable = (props) => {
    const {
    data,
    totalCount,
    page,
    sizePerPage,
    filterRegistryRef,
    cols,
    registerFilter,
    selectedCaseIds = [],
    setSelectedCaseIds,
    setData,
    hideFilters,
    onTableChange
  } = props;
  const { loggedUserName, isAdmin, isManager, currentClientId, hasTriageFeature, hasBookInFeature, toSkipClientCases } = useGlobalData();
  const tableWrapperRef = useRef(null);

  const selectRowConfig = useMemo(() => ({
    mode: 'checkbox',
    classes: 'selected-row',
    style: { backgroundColor: '#c8e6c9' },
    selected: selectedCaseIds,
    onSelect: (row, isSelect) => {
      setSelectedCaseIds(prev => {
        const set = new Set(prev);
        if (isSelect) set.add(row.id);
        else set.delete(row.id);
        return Array.from(set);
      });
    },
    onSelectAll: (isSelect, rows, e) => {
      if (isSelect) {
        const allIds = rows.map(row => row.id);
        setSelectedCaseIds([...selectedCaseIds, ...allIds]);
      } else {
        setSelectedCaseIds([]);
      }
    }
  }),[selectedCaseIds, setSelectedCaseIds]);

  const rowClasses = useCallback((row, rowIndex) => {
    if (!row.isHighPriority) return "";
    if( [row.de, row.qr, row.mr].includes(loggedUserName) || isAdmin || isManager){
      return "high-priority-row";
    }
  },[isAdmin, isManager, loggedUserName]);

  const filteredColumns = useMemo(() => {
    const enhancedColumns = enhanceColumnsWithFilter(
      cols || [],
      registerFilter,
      filterRegistryRef
    );

    return enhancedColumns.map(col => {
      const isEditableColumn = !col.hidden && col.editable !== false;
      const editorType = col.editor?.type;
      const isSelectColumn = isEditableColumn && editorType === Type.SELECT;
      const isDateColumn = isEditableColumn && editorType === Type.DATE;
      const existingClasses = col.classes;
      const existingFormatter = col.formatter;

      const placeholder = isDateColumn
        ? 'dd-mm-yyyy'
        : isSelectColumn
          ? 'Select...'
          : 'Enter...';

      return {
        ...col,
        classes: (cell, row, rowIndex, colIndex) => {
          const resolvedClasses = typeof existingClasses === 'function'
            ? existingClasses(cell, row, rowIndex, colIndex)
            : existingClasses || '';

          return [
            resolvedClasses,
            isEditableColumn ? 'editable-cell' : '',
            isSelectColumn ? 'editable-select-cell' : '',
            isDateColumn ? 'editable-date-cell' : '',
          ].filter(Boolean).join(' ');
        },
        formatter: (cell, row, rowIndex, formatExtraData) => {
          const hasValue = cell !== null && cell !== undefined && `${cell}`.trim() !== '';

          if (isEditableColumn) {
            const displayValue = hasValue
              ? (typeof existingFormatter === 'function'
                  ? existingFormatter(cell, row, rowIndex, formatExtraData)
                  : cell)
              : placeholder;

            return (
              <span
                className={[
                  'editable-cell-value',
                  !hasValue ? 'is-placeholder' : '',
                  isSelectColumn ? 'is-select' : '',
                  isDateColumn ? 'is-date' : '',
                ].filter(Boolean).join(' ')}
              >
                {displayValue}
              </span>
            );
          }

          return typeof existingFormatter === 'function'
            ? existingFormatter(cell, row, rowIndex, formatExtraData)
            : cell;
        },
      };
    });
  }, [cols, registerFilter, filterRegistryRef]);

 const pagination = useMemo(() => {
    const total = totalCount || data?.length || 0;
    if (total <= pageSize) return undefined;

    return paginationFactory({
      sizePerPage: sizePerPage || pageSize,
      hideSizePerPage: true,
      showTotal: total > (sizePerPage || pageSize),
      hidePageListOnlyOnePage: true,
      totalSize: total,
      page,
      paginationSize: 10,
      alwaysShowAllBtns: true,
      withFirstAndLast: true,
      firstPageText: 'First',
      prePageText: 'Previous',
      nextPageText: 'Next',
      lastPageText: 'Last',
      firstPageTitle: 'First page',
      prePageTitle: 'Previous page',
      nextPageTitle: 'Next page',
      lastPageTitle: 'Last page',
      paginationTotalRenderer: (from, to, size) => (
        <span className="td-pagination-total">
          Showing <strong>{from}</strong> to <strong>{to}</strong> of <strong>{size}</strong> entries
        </span>
      )
    });
  }, [totalCount, data?.length, sizePerPage, page]);

  const updateRowLocal = (updated) => {
    setData(prev => {
      const idx = prev.findIndex(i => i.id === updated.id);
      if (idx === -1) return prev;
      const copy = [...prev];
      copy[idx] = { ...copy[idx], ...updated };
      return copy;
    });
  };

  const handleTableKeyDown = (event) => {
    if (event.key !== 'Tab') return;

    const activeElement = document.activeElement;

    if (!tableWrapperRef.current?.contains(activeElement)) return;

    const currentCell = activeElement.closest('td');
    const currentRow = activeElement.closest('tr');

    if (!currentCell || !currentRow) return;

    event.preventDefault();

    const direction = event.shiftKey ? -1 : 1;
    const nextCellIndex = currentCell.cellIndex + direction;
    const nextCell = currentRow.cells[nextCellIndex];

    if (nextCell) {
      activeElement.blur();

      setTimeout(() => {
        nextCell.click();
        openEditorControl();
      }, 50);
    }
  };


  const openEditorControl = () => {
    setTimeout(() => {
      const control = tableWrapperRef.current?.querySelector(
        '.react-bootstrap-table-editing-cell input, .react-bootstrap-table-editing-cell select, .react-bootstrap-table-editing-cell textarea'
      );

      if (!control) return;

      control.focus();

      if (control.tagName === 'INPUT') {
        control.select?.();
      }

      if (control.tagName === 'SELECT' && typeof control.showPicker === 'function') {
        try {
          control.showPicker();
        } catch (error) {
          // Browser may block this unless it is a direct user action.
        }
      }
    }, 100);
  };

  return (
    <div
      ref={tableWrapperRef}
      onKeyDown={handleTableKeyDown}
      onClick={() => {
        openEditorControl();
      }}
      className="mt-4 text-center table-responsive table-scroll-wrapper freeze-2"
    >
      <BootstrapTable
        keyField="id"
        remote={{
          ...(totalCount > 100 ? {pagination: true} : {}),
          filter:true,
          sort:true
        }}
        data={data}
        classes={`table-filter ${!!hideFilters ? ' hide-filter' : ''}`}
        columns={filteredColumns}
        bootstrap4
        hover
        condensed
        rowClasses={rowClasses}
        filter={filterFactory()}
        selectRow={selectRowConfig}
        cellEdit={cellEditFactory({
          mode: 'click',
          autoSelectText: false,
          blurToSave: true,
          async: true,
          beforeSaveCell: async(oldValueIn, newValueIn, row, column, done) =>{
            const isPrimitive = v => typeof v === 'boolean' || typeof v === 'number';
            const oldValue = isPrimitive(oldValueIn) ? oldValueIn : oldValueIn?.trim() || null;
            const newValue = isPrimitive(newValueIn) ? newValueIn : newValueIn?.trim() || null;

            if (oldValue === newValue || (!oldValue && !newValue)) {
              updateRowLocal(row)
              done(false); // No change, no saving
              return;
            }
            const field = column.dataField;
            let updatedCase = { ...row };
            updatedCase[field] = typeof newValue === "string" ? newValue.trim() : newValue;

            const now = formattedIST();
            if(field === "caseStatus"){
              updatedCase = await statusUpdateFlow(updatedCase, oldValue, newValue, hasBookInFeature, toSkipClientCases);
              updateRowLocal(updatedCase)
              done(true)
              return
            }

            if(["de", "qr", "mr"].includes(field)){
              if(newValue){
                updatedCase[`assignedDate${field[0].toUpperCase() + field.slice(1)}`] = now
                updatedCase[`${field}Status`] = 'Assigned'
              }else{
                updatedCase[`assignedDate${field[0].toUpperCase() + field.slice(1)}`] = null
                updatedCase[`${field}Status`] = null;
              }

              if(hasTriageFeature && newValue && !updatedCase.isHighPriority){
                updatedCase.isHighPriority =  window.confirm("Do you want make it high priority case?");;
              }
              updateRowLocal(updatedCase)
              await updateCase(updatedCase);
              done(true);
              return;
            }

            if(field === "reportingAssignedTo"){
                if(newValue){
                  updatedCase.reportingAssignedAt = now;
                  updatedCase.reportingStatus = "Assigned"
                }else{
                  updatedCase.reportingAssignedAt = null;
                  updatedCase.reportingStatus = null;
                }
                updateRowLocal(updatedCase)
                await updateCase(updatedCase);
                done(true);
                return;
            }

            if(field === 'bookInAssignedTo'){
              updatedCase.bookInAssignedDate = now;
              updatedCase.bookInWorkStatus = "Assigned";              
            }

            if(field === 'triageAssignedTo'){
              updatedCase.triageAssignedAt = now
              updatedCase.triageStatus = "Assigned"
            }

            if(field === 'reportingAssignedTo'){
              updatedCase.reportingAssignedAt = now;
              updatedCase.reportingStatus = "Assigned"
            }
            
            if(["deStatus", "qrStatus", "mrStatus", "triageStatus", "reportingStatus" ].includes(field)){
              updatedCase = updateCaseFields(updatedCase, field, newValue, hasBookInFeature, hasTriageFeature);
            }

            if(field === "bookInWorkStatus"){
              if(newValue=== "Assigned"){
                updatedCase.bookInAssignedDate = updatedCase.bookInAssignedDate ?? now;
                updatedCase.bookInStartedAt = updatedCase.bookInStartedAt ?? now;
                updatedCase.bookInCompletedAt = null;
              }
              if(newValue === "In Progress"){
                updatedCase.bookInStartedAt = updatedCase.bookInStartedAt ?? now;
                updatedCase.bookInCompletedAt = null;
              }
              if(newValue === "Completed"){
                if(!validateCaseNumber(updatedCase.caseNumber, hasBookInFeature && hasTriageFeature)){ 
                  updatedCase.bookInWorkStatus = oldValue
                  updateRowLocal(updatedCase)
                  done(true)
                  return;
                }else{
                  updatedCase.bookInCompletedAt = now;
                  updatedCase.TAT_date = updatedCase.TAT_date ?? calculateDaysDifference(updatedCase.bookInReceiptDate,updatedCase.bookInCompletedAt);
                  if(updatedCase.validity?.trim() === "Invalid" || ["Invalid", "Ignored", "Appended"].includes(updatedCase.bookInStatus?.trim())){
                    updatedCase.caseStatus = 'BookIn';
                    updatedCase.isCaseOpen = false;
                    updateRowLocal(updatedCase)
                    updateCase(updatedCase);
                    done(true)
                    return;
                  }
                  updatedCase.caseStatus = hasBookInFeature && hasTriageFeature ? 'Review' : "Data Entry";
                } 
              }
            }

            if(newValue && newValue.trim() === 'Completed' && field !== 'bookInStatus' && column?.editor?.type === "select"){
              const ArrCaseNums = updatedCase.caseNumber?.split(',') || [];
              // If there are multiple case numbers and bookIn feature is enabled, we will create new cases for the additional case numbers with same details and update the current case with first case number.
              let casesToCloseOrUpdate = []
              if(ArrCaseNums.length > 1){
                const casesToCreate = []
                for(let i = 1; i < ArrCaseNums.length; i++){
                  const caseNum = ArrCaseNums[i]?.trim();
                  if(!caseNum) continue;
                  let newCase = updatedCase
                  const { id, ...rest} = newCase
                  let RestOfCase = rest
                  RestOfCase.caseNumber = caseNum;
                  RestOfCase.OM_ID = id;
                  if(field === "bookInWorkStatus"){
                    let existingCases = await fetchByCaseNumberAll(caseNum, currentClientId)
                    if(existingCases?.length > 1){
                      const {casesToClose, caseUpdated} = fetchDuplicateCases(existingCases, updatedCase.caseStatus)
                      if(caseUpdated){
                        casesToCloseOrUpdate.push(caseUpdated)
                      }
                      if(casesToClose?.length){
                        casesToCloseOrUpdate = [...casesToCloseOrUpdate, ...casesToClose]
                        RestOfCase = null
                      }
                    }
                  }
                  if(RestOfCase) casesToCreate.push(RestOfCase);
                }
                
                if(casesToCloseOrUpdate && casesToCloseOrUpdate.length > 0){
                  updateCase(casesToCloseOrUpdate);
                  setData((prevData) => 
                    prevData.filter((item) => {
                        const matchedCase = casesToCloseOrUpdate.find(c => c.id === item.id);
                        return matchedCase ? matchedCase.isCaseOpen : true;
                    }));
                }

                if (casesToCreate.length) {
                  const created = await createNewCases(casesToCreate);
                  setData(prev => [...created, ...prev]);
                }
              }

              let existingCases = hasBookInFeature && !hasTriageFeature && updatedCase.caseNumber ? 
              await fetchByCaseNumberAll(ArrCaseNums[0] || updatedCase.caseNumber, currentClientId) : []
              
              if(existingCases && existingCases.length > 1){
                const {casesToClose, caseUpdated} = fetchDuplicateCases(existingCases, updatedCase.caseStatus)
                if(caseUpdated){
                  updatedCase = caseUpdated
                  updatedCase[field] = newValue;
                  updatedCase = updateCaseFields(updatedCase, field, newValue, hasBookInFeature, hasTriageFeature);

                  updatedCase = await updateToNext(updatedCase, toSkipClientCases);
                  updateRowLocal(updatedCase);
                }

                if(casesToClose && casesToClose.length > 0){
                  updateCase(casesToClose);
                  setData((prevData) => 
                    prevData.filter((item) => {
                    const matchedCase = casesToClose.find(c => c.id === item.id);
                    return matchedCase ? matchedCase.isCaseOpen : true;
                  }));
                }
                done(true)
                return;
              }else{
                updatedCase.caseNumber = ArrCaseNums[0] || updatedCase.caseNumber
                updatedCase = await updateToNext(updatedCase, toSkipClientCases);
                updateRowLocal(updatedCase);
                done(true)
                return;
              }
            }

            if(field === "ird_frd" || field === "frd"){
              updatedCase.casesOpen = getDaysOpen(updatedCase)
            }

            if(field === "bookInReceiptDate"){
              updatedCase.TAT_date = calculateDaysDifference(updatedCase.bookInReceiptDate, updatedCase.bookInCompletedAt);
            }

            if(field === "bookInReceiptDate" || field === "ird_frd" || field === "frd"){
              const irdFrd = updatedCase.frd || updatedCase.ird_frd
              updatedCase.allocation_Received_on = calculateDaysDifference(irdFrd, updatedCase.bookInReceiptDate);
            }

            if(field === 'bookInStatus'){
              updatedCase.bookInStatus = newValue;
              if(["Invalid", "Ignored", "Appended"].includes(updatedCase.bookInStatus?.trim())){
                updatedCase.caseStatus = 'BookIn';
              }
            }

            updateRowLocal(updatedCase)
            if(newValue !== oldValue){
             await updateCase(updatedCase);
            }
            done(true);
          },
        })}
        pagination={pagination}
        {...(onTableChange ?  { onTableChange: onTableChange } : {})}
        noDataIndication={() => (
          <div style={{ padding: "20px", textAlign: "left", color: "#555" }}>
            No data available
          </div>
        )}
      /> 
    </div>
  );
};

export default TrackTable;
