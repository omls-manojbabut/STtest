import React, { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { useGlobalData } from '../services/GlobalContext';
import { exportToCSV, getDaysOpen } from '../Utility';
import { Type } from 'react-bootstrap-table2-editor';
import { CV, Yes_NO_Options } from '../commonVariables/Variables';
import { Comparator } from 'react-bootstrap-table2-filter';
import { fetchFilteredCases } from '../services/API';
import { availableAssigneesOptions, formateDateToDDMMYYYY } from '../services/Common';
import { useMyWorkFlowCases, useWorkFlowAssignees } from '../customHooks/customHooks';
import Skeleton from './Skeleton';

const AgGridTrackTable = lazy(() => import('./AgGridTrackTable'));
const ExportModal = lazy(() => import('./ExportModal'))
const DateEditor = lazy(() => import('./DateEditor'))

const MyWorkFlowCases = () => {
  const [selectedMyCases, setSelectedMyCases] = useState([]);
  const [exportModal, setExportModal] = useState(false);
  const [hideFilters, setHideFilters] = useState(true);
  const [pageSize, setPageSize] = useState(25);
  const [filterClearVersion, setFilterClearVersion] = useState(0);

  const { loggedUserName, allClients, currentClientId, isAdminOrManager, user, hasBookInFeature} = useGlobalData();
  const {des, qrs, mrs, reporters} = useWorkFlowAssignees();
  const {myCases, setMyCases, fetchCases, assignedToField, filterByRole} = useMyWorkFlowCases()

  const filterRegistryRef = React.useRef([]);
  const isClearingFiltersRef = React.useRef(false);
  const registerFilter = (filter, type) => {
    if (!filter) return;
    const exists = filterRegistryRef.current.some(
      f => f.filter === filter
    );

    if (!exists) {
      filterRegistryRef.current.push({ type, filter });
    }
  }

  const clearFilters = async() => {
    isClearingFiltersRef.current = true;
    setFilterClearVersion((version) => version + 1);
    Object.entries(filterRegistryRef.current).forEach(([key, value]) => {
      if(Array.isArray(value)){
        filterRegistryRef.current[key] = []
      }else{
        const {filter, type} = value
        try {
        if (filter) {
          switch (type?.toLowerCase()) {
            case 'date':
              filter({ date: '', comparator: Comparator.EQ });
              break;
            case 'number':
              filter({ number: "", comparator: Comparator.EQ });
              break;
            case 'select':
              filter([]);
              break;
            default:
              filter("");
              break;
          }
        }
      } catch (e) {}
      }
    });
    await fetchCases();
    setTimeout(() => {
      isClearingFiltersRef.current = false;
    }, 500);
  }

  const toolTipFormatter = (cell) => (
    <span title={cell} 
    style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'inline-block', maxWidth: 150 }}>
      {cell}
    </span>
  )

  const handleExportMyCases = () => {    
    if(selectedMyCases.length){
      const exportData = myCases.filter(caseItem => selectedMyCases.includes(caseItem.id))
      const excludedColumns = ['id', 'deStatus', 'qrStatus', 'mrStatus', 'reportingStatus','DEComment', 'QRComment', 'MRComment'];
      const keys = columns?.filter(col => !excludedColumns.includes(col.dataField))
      exportToCSV(exportData, `My_Cases_${new Date().toISOString().slice(0, 10)}.csv`,"myCases", keys);
    } else {
      setExportModal(true);
    }
  }

  useEffect(() => {
    fetchCases()
  },[fetchCases])

  const daysOpen = (cell, row) =>{
    return getDaysOpen(row)
  }

  const handleTableChange = async (type, {filters, sortField,sortOrder, page, sizePerPage }) => {
    let updatedData = [...myCases]; 
    if(isClearingFiltersRef.current){
      return;
    }
    if (sizePerPage && sizePerPage !== pageSize) {
      setPageSize(sizePerPage);
    }
    if (!filters || Object.keys(filters).length === 0) {
      await fetchCases();
      return;
    }
    const filtersToApply = { ...filters };
    if (assignedToField && !filtersToApply[assignedToField]) {
      filtersToApply[assignedToField] = {
        caseSensitive: false,
        comparator: "=",
        filterType: "SELECT",
        filterVal : loggedUserName
      };
    }
    const status = CV.caseStatus
    try {
      const res = await fetchFilteredCases(filtersToApply, page, sizePerPage, sortField, sortOrder, currentClientId, status);
      updatedData = res.data;
      const roleFilteredData = filterByRole(updatedData);
      setMyCases(roleFilteredData);
    } catch (error) {
      console.error("Error applying table changes:", error);
    }
  };

    const isEditable = useCallback((cell, row) => {
      const isAnyUser = [row.de, row.qr, row.mr, row.reportingAssignedTo, row.bookInAssignedTo].includes(loggedUserName);
      return isAnyUser || isAdminOrManager 
    },[isAdminOrManager, loggedUserName])
    
  const columns = useMemo(() =>[
      {
      dataField: 'id',
      text: 'ID',
      sort: true,
      editable: false,
      hidden:true,
    }, 
    {
      dataField: 'casesOpen',
      text: 'Days Open',
      sort: true,
      width: 100,
      editable: false,
      headerStyle: () => ({ width: '100px', minWidth: '100px' }),
      formatter: daysOpen,
      sortValue: daysOpen,
    },
    {
      dataField: 'caseNumber',
      text: 'Case Number',
      width: 200,
      editable: false,
      headerStyle: () => ({ width: '150px', minWidth: '150px' }),
    },
    {
      dataField: 'inital_fup',
      text: 'Initial/FUP',
      width: 100,
      editable: true,
      editor : {
        type: Type.SELECT,
        options: hasBookInFeature ? CV.initial_fupOptionsBookIn : CV.initial_fupOptions
      },
      headerStyle: () => ({ width: '130px', minWidth: '130px' }),
    },
    {
      dataField: 'ird_frd',
      text: 'IRD',
      width: 100,
      editable: true,
      editor : {
        type: Type.DATE,
        dateFormat: 'YYYY-MM-DD',
      },
      editorRenderer: (editorProps, value) => <DateEditor { ...editorProps } value={ value } />,
      formatter: formateDateToDDMMYYYY,
      headerStyle: () => ({ width: '110px', minWidth: '100px' }),
    },
    {
      dataField: 'frd',
      text: 'FRD',
      width: 100,
      editable: true,
      editor : {
        type: Type.DATE,
        dateFormat: 'YYYY-MM-DD',
      },
      editorRenderer: (editorProps, value) => <DateEditor {...editorProps} value={value} />,
      formatter: formateDateToDDMMYYYY,
      headerStyle: () => ({ width: '130px', minWidth: '130px' }),
    },
    {
      dataField: 'ReportType',
      text: 'Report Type',
      // sort: true,
      editable: true,
      editor : {
        type:  hasBookInFeature ? Type.TEXT : Type.SELECT,
        options: CV.reportTypeOptions
      },
      headerStyle: () => ({ width: '200px', minWidth: '100px' }),
      formatter: toolTipFormatter
    },
    {
      dataField: 'ORD',
      text: 'ORD',
      hidden: !hasBookInFeature,
      width: 100,
      editable: hasBookInFeature,
      editor : {
        type: Type.DATE,
        dateFormat: 'YYYY-MM-DD',
      },
      editorRenderer: (editorProps, value) => <DateEditor {...editorProps} value={value} />,
      formatter: formateDateToDDMMYYYY,
      headerStyle: () => ({ width: '110px', minWidth: '100px' }),
    },
    {
      dataField: 'Source',
      text: 'Source',
      hidden: !hasBookInFeature,
      width: 100,
      editable: true,
      headerStyle: () => ({ width: '110px', minWidth: '100px' }),
      formatter: toolTipFormatter
    },
    {
      dataField: 'Country',
      text: 'Country',
      hidden: !hasBookInFeature,
      width: 100,
      editable: true,
      headerStyle: () => ({ width: '110px', minWidth: '100px' }),
    },
    {
      dataField: 'DestinationForReporting',
      text: 'Destination for Reporting',
      width: 100,
      editable: true,
      hidden: !hasBookInFeature,
      editor : {
        type: Type.TEXT,
        rows: 2,
      },
      headerStyle: () => ({ width: '110px', minWidth: '100px' }),
      formatter: toolTipFormatter
    },
    {
      dataField: 'SDEAObligation',
      text: 'SDEA Obligation',
      width: 100,
      editable: true,
      hidden: !hasBookInFeature,
      editor : {
        type: Type.TEXT,
        rows: 2,
      },
      headerStyle: () => ({ width: '110px', minWidth: '100px' }),
      formatter: toolTipFormatter
    },
    {
      dataField: 'Partner',
      text: 'Partner',
      width: 100,
      hidden: !hasBookInFeature,
      editable: true,
      headerStyle: () => ({ width: '110px', minWidth: '100px' }),
      formatter: toolTipFormatter
    },
    {
      dataField: 'ReportingComment',
      text: 'Reporting Comment',
      width: 100,
      editable: true,
      hidden: !hasBookInFeature,
      editor : {
        type: Type.TEXT,
        rows: 3,
      },
      headerStyle: () => ({ width: '150px', minWidth: '100px' }),
      formatter: toolTipFormatter
    },
    {
      dataField: 'de',
      text: 'DE',
      // sort: true,
      width: 150,
      editable: false,
      filter: false,
      filterOptions: des && des.length ? des : [],
      editor: {
        type: Type.SELECT,
        options: availableAssigneesOptions(des)
      },
      headerStyle: () => ({ width: '150px', minWidth: '150px' }),
    },
    {
      dataField: 'assignedDateDe',
      text: 'Assigned Date (DE)',
      sort: true,
      width: 100,
      editable: false,
      formatter: formateDateToDDMMYYYY,
      headerStyle: () => ({ width: '110px', minWidth: '100px' }),
    },
    {
      dataField: 'DEComment',
      text: 'DE Comment',
      // sort: false,
      hidden : !hasBookInFeature,
      width: 200,
      editable: isEditable,
      editor : {
        type: Type.TEXTAREA,
        rows: 3,
      },
      headerStyle: () => ({ width: '200px', minWidth: '200px' }),
      formatter: toolTipFormatter
    },
    {
      dataField: 'deStatus',
      text: 'DE Status',
      width: 100,
      hidden: user && user.level !== 'Data Entry',
      editable: true,
      editor : {
        type: Type.SELECT,
        options: [
          { value: 'Assigned', label: 'Assigned' },
          { value: 'In Progress', label: 'In Progress' },
          { value: 'Completed', label: 'Completed' },
        ],
      },
      headerStyle: () => ({ width: '110px', minWidth: '100px' }),
    },
    {
      dataField: 'qr',
      text: 'QR',
      width: 100,
      editable: false,
      filter: false,
      filterOptions: qrs && qrs.length ? qrs : [],
      editor : {
        type: Type.SELECT,
        options: availableAssigneesOptions(qrs)
      },
      headerStyle: () => ({ width: '150px', minWidth: '100px' }),
    },
    {
      dataField: 'assignedDateQr',
      text: 'Assigned Date (QR)',        
      sort: true,
      width: 100,
      editable: false,
      formatter:  formateDateToDDMMYYYY,
      headerStyle: () => ({ width: '110px', minWidth: '100px' }),
    },
    {
      dataField: 'QRComment',
      text: 'QR Comments',
      hidden : !hasBookInFeature,
      width: 200,
      editable: isEditable,
      editor : {
        type: Type.TEXTAREA,
        rows: 3,
      },
      headerStyle: () => ({ width: '200px', minWidth: '200px' }),
      formatter: toolTipFormatter
    },
    {
      dataField: 'qrStatus',
      text: 'QR Status',
      width: 100,
      hidden: user && user.level !== 'Quality Review',
      editable: (cell, row) => {
        return loggedUserName === row.qr || isAdminOrManager;
      },
      editor : {
        type: Type.SELECT,
        options: [
          { value: 'Assigned', label: 'Assigned' },
          { value: 'In Progress', label: 'In Progress' },
          { value: 'Completed', label: 'Completed' },
        ],
      },
      headerStyle: () => ({ width: '110px', minWidth: '100px' }),        
    },
    {
      dataField: 'mr',
      text: 'MR',
      width: 100,
      editable: false,
      filter: false,
      filterOptions: mrs && mrs.length ? mrs : [],
      editor : {
        type: Type.SELECT,
        options: availableAssigneesOptions(mrs)
      },
      headerStyle: () => ({ width: '150px', minWidth: '100px' }),
    },
    {
      dataField: 'assignedDateMr',
      text: 'Assigned Date (MR)',
      sort: true,
      width: 100,
      editable: false,
      formatter: formateDateToDDMMYYYY,
      headerStyle: () => ({ width: '110px', minWidth: '100px' }),
    },
    {
      dataField: 'MRComment',
      text: 'MR Comments',
      hidden : !hasBookInFeature,
      width: 200,
      editable: isEditable,
      editor : {
        type: Type.TEXTAREA,
        rows: 3,
      },
      headerStyle: () => ({ width: '200px', minWidth: '200px' }),
      formatter: toolTipFormatter
    },
    {
      dataField: 'mrStatus',
      text: 'MR Status',
      width: 100,
      hidden: user && user.level !== 'Medical Review',
      editable: (cell, row) => {
        return loggedUserName === row.mr || isAdminOrManager;
      },
      editor : {
        type: Type.SELECT,
        options: [
          { value: 'Assigned', label: 'Assigned' },
          { value: 'In Progress', label: 'In Progress' },
          { value: 'Completed', label: 'Completed' },
        ],
      },
      headerStyle: () => ({ width: '110px', minWidth: '100px' }),
    },
    {
      dataField: 'reportingAssignedTo',
      text: 'Reporting Assigned To',
      width: 150,
      editable: false,
      filter: false,
      filterOptions: reporters && reporters.length ? reporters : [],
      editor: {
        type: Type.SELECT,
        options: availableAssigneesOptions(reporters)
      },
      headerStyle: () => ({ width: '150px', minWidth: '150px' }),
    },
    {
      dataField: 'reportingAssignedAt',
      text: 'Reporting Assigned Date',
      sort: true,
      width: 100,
      editable: false,
      formatter: formateDateToDDMMYYYY,
      headerStyle: () => ({ width: '110px', minWidth: '100px' }),
    },
    {
      dataField: 'reportingStatus',
      text: 'Status',
      width: 100,
      hidden: user && user.level !== 'Reporting',
      editable: (cell, row) => {
        return loggedUserName === row.reportingAssignedTo || isAdminOrManager;
      },
      editor : {
        type: Type.SELECT,
        options: [
          { value: 'Assigned', label: 'Assigned' },
          { value: 'In Progress', label: 'In Progress' },
          { value: 'Completed', label: 'Completed' },
        ],
      },
      headerStyle: () => ({ width: '110px', minWidth: '100px' }),
    },
    {
      dataField: 'caseStatus',
      text: 'Case Status',
      width: 150,
      editable: (cell, row) => {
        return loggedUserName === row.reportingAssignedTo || isAdminOrManager;
      },
      editor : {
        type: Type.SELECT,
        options: hasBookInFeature ? CV.caseStatusOptionsCipla : CV.caseStatusOptions
      },
      headerStyle: () => ({ width: '150px', minWidth: '150px' }),
    },
    {
      dataField: 'significance',
      text: 'Significance',
      hidden: false,
      width: 200,
      editable: isEditable,
      editor : {
        type: Type.SELECT,
        options: hasBookInFeature ? CV.significanceOptions : CV.significanceOptionsTriage
      },
      headerStyle: () => ({ width: '200px', minWidth: '200px' }),
      formatter: toolTipFormatter
    },
    {
      dataField: 'comments',
      text: 'Comments',
      width: 200,
      editable: isEditable,
      editor : {
        type: Type.TEXTAREA,
        rows: 3,
      },
      headerStyle: () => ({ width: '200px', minWidth: '200px' }),
      formatter: toolTipFormatter
    },
    {
      dataField: 'seriousness',
      text: 'Seriousness',
      // sort: true,
      width: 100,
      editable: true,
      editor : {
        type: Type.SELECT,
        options: hasBookInFeature ? CV.seriousnessOptionsCipla : Yes_NO_Options
      },
      headerStyle: () => ({ width: '100px', minWidth: '100px' }),
    },
    {
      dataField: 'reportability',
      text: 'Reportability',
      // sort: true,
      width: 150,
      editable: true,
      editor : {
        type : hasBookInFeature ? Type.TEXT : Type.SELECT,
        options: hasBookInFeature ? [] : CV.reportabilityOptions
      },
      headerStyle: () => ({ width: '150px', minWidth: '150px' }),
    },
  ],[des, isAdminOrManager, loggedUserName, mrs, qrs, reporters, user, isEditable, hasBookInFeature]);

  return (
    <div className="page-shell">
      <div className="page-toolbar case-toolbar">
        <button
          className="btn btn-primary"
          onClick={handleExportMyCases}
        >
          Export {selectedMyCases.length ? '(' + selectedMyCases.length + ')' : ''}
        </button>
        <button
          className="btn btn-light"
          onClick={() => {
            setHideFilters(!hideFilters)
            if(!hideFilters){
              clearFilters();
            }
          }}
        >
          <i className='fas fa-filter'></i>
          {hideFilters ? "Apply Filters" : "Clear Filters"}
        </button>
        <div className="ms-auto" />
      </div>
      <ExportModal show={exportModal} 
        title="Export My Cases" 
        label='Select completion date:'
        tab="myCases"
        selectedCaseIds={selectedMyCases}
        assignedToField={assignedToField}
        handleClose={() => setExportModal(false)}
        columns={columns} />
      <Suspense fallback={<Skeleton />} >
        <AgGridTrackTable
          data={myCases}
          cols={columns}
          setSelectedCaseIds={setSelectedMyCases}
          selectedCaseIds={selectedMyCases}
          clients={allClients}
          setData={setMyCases}
          hideFilters={hideFilters}
          onTableChange={handleTableChange}
          registerFilter={registerFilter}
          filterRegistryRef={filterRegistryRef}
          totalCount={myCases.length}
          page={1}
          sizePerPage={pageSize}
          filterClearVersion={filterClearVersion}
        />
      </Suspense>
    </div>
  )
}

export default MyWorkFlowCases
