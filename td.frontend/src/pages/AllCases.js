import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { toast } from 'react-toastify';
import { deleteCases,fetchAllOpenCases, fetchClosedCases, fetchFilteredCases, postCases, postFile } from '../services/API';
import { exportToCSV, jsonDataFromFile } from '../Utility';
import { useGlobalData } from '../services/GlobalContext';
import Skeleton from '../components/Skeleton';
import AssignmentEditModal from '../components/AssignmentEditModal';
import { getClientAssigneesOfRole } from '../services/Common';
import { Comparator } from 'react-bootstrap-table2-filter';
import { useTableColumns } from '../customHooks/useTableColumns';
import { updateAssignmentFields } from '../services/Helpers';
import { CV } from '../commonVariables/Variables';
import ImportSummaryModal from '../components/ImportSummaryModal';

const AgGridTrackTable = lazy(() => import('../components/AgGridTrackTable'));
const ImportModal = lazy(() => import('../components/ImportModal'))
const ExportDropdown = lazy(() => import('./ExportDropdown'))

const AllCases = () => {
  const { allClients, currentClientId, isAdminOrManager, hasTriageFeature, users, hasBookInFeature} = useGlobalData();
  const [masterData, setMasterData] = useState([]);
  const [show, setShow] = useState(false);
  const [selectedCases, setSelectedCases] = useState([]);
  const [loading, setLoading] = useState(false)
  const [totalSize, setTotalSize] = useState(0);
  const [page, setPage] = useState(1);
  const [sizePerPage, setSizePerPage] = useState(100);
  const [assignModalShow, setAssignModalShow] = useState(false);
  const [hideFilters, setHideFilters] = useState(true)
  const [filterClearVersion, setFilterClearVersion] = useState(0)
  const [loadError, setLoadError] = useState(false);
  const didFetchRef = React.useRef(false);
  const [filterSelected, setFilterSelected] = useState({})
  const [importSummary, setImportSummary] = useState(null);
  const [showImportSummary, setShowImportSummary] = useState(false);
  const filterRegistryRef = React.useRef([]);
  const isClearingFiltersRef = React.useRef(false);
  const  columns  = useTableColumns()
  
  const registerFilter = (filter, type) => {
    if (!filter) return;
    const exists = filterRegistryRef.current.some(
      f => f.filter === filter
    );

    if (!exists) {
      filterRegistryRef.current.push({ type, filter });
    }
  }

  const clearFilters = () => {
    isClearingFiltersRef.current = true;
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

    setTimeout(() => {
      isClearingFiltersRef.current = false;
    }, 500);
    setFilterClearVersion((version) => version + 1);
  }

  const handleImportFile = async (file) => {
    if (!file) return;
    let {jsonData, isMasterTracker} = await jsonDataFromFile(file, false);
    console.log("isMasterTracker", isMasterTracker, jsonData.length)
    if(jsonData.length && isMasterTracker){
      const posted = await postCases(jsonData, currentClientId, {
        fileName: file.name,
        pageSource: "All Cases"
      })
      await fetchAllCasesCallback(page, sizePerPage);
      if(posted?.importSummary){
        setImportSummary(posted.importSummary);
        setShowImportSummary(true);
      }
      handleClose();
    }
    if((hasBookInFeature || hasTriageFeature) && !isMasterTracker){
      const formData = new FormData();
      formData.append('csvFile', file)
      const posted = await postFile(formData, currentClientId, hasBookInFeature, hasTriageFeature)
      if(posted.error){
        console.error("Error in file upload:", posted);
        toast.warn("Please refresh after 5 minutes to see the changes.");
        handleClose();
      }
      if(posted.status === 200){
        await fetchAllCasesCallback(page, sizePerPage);
        if(posted.data?.importSummary){
          setImportSummary(posted.data.importSummary);
          setShowImportSummary(true);
        }else{
          toast.success(`Successfully fetched rows of ${posted.data.rows} and processed your request.`)
        }
        handleClose();
      }
    }
  };

   const fetchAllCasesCallback = React.useCallback(async (page = 1, size = 100) => {
    if(!currentClientId) return;
    setLoading(true);
    setLoadError(false);
    try {
      const res = await fetchAllOpenCases(true, currentClientId, true, page, size);
      setMasterData(res.data);
      setTotalSize(res.total);
      setPage(page);
      setSizePerPage(res.pageSize);
    } catch (error) {
      console.error("Error fetching cases:", error);
      setLoadError(true);
      setMasterData([]);
      setTotalSize(0);
      setPage(1);
      setSizePerPage(100);
    }finally{
      setLoading(false)
    }
    
  }, [currentClientId]);

  const handleExportOpen = async() => {
    // if (!masterData.length) return;
    let dataToDownload = masterData;
    if(selectedCases && selectedCases.length > 0){
      dataToDownload = dataToDownload.filter(item => selectedCases.includes(item.id));
    }else if(!isClearingFiltersRef.current && Object.keys(filterSelected)?.length){
      const status = CV.caseStatus;
      const res = await fetchFilteredCases(filterSelected, page, sizePerPage, false, false, currentClientId, status, true)
      dataToDownload = res.data
    }else {
      dataToDownload = await fetchAllOpenCases(true, currentClientId, true, null, null);
    }
    let tab = 'all';
    let keys = [];
    const excludedColumns = ['id', 'deStatus', 'qrStatus', 'mrStatus', 'bookInWorkStatus', 'reportingStatus', 'frd'];
    if(hasBookInFeature && hasTriageFeature){
      tab = 'xml';  
    }
    keys = columns?.filter(col => !excludedColumns.includes(col.dataField));
      
    exportToCSV(dataToDownload, `cases_${new Date().toISOString().slice(0, 10)}.csv`, tab, keys ,hasTriageFeature );
  };

  const handleExportClosed = async() => {
    let dataToDownload = await fetchClosedCases(false,currentClientId)
    if(dataToDownload && dataToDownload.length){
      let tab = 'all';
      let keys = [];
      if(hasBookInFeature && hasTriageFeature){
        tab = 'xml'  
      }      
      const excludedColumns = ['id', 'deStatus', 'qrStatus', 'mrStatus', 'bookInWorkStatus', 'reportingStatus', 'frd'];
      keys = columns?.filter(col => !excludedColumns.includes(col.dataField));
      exportToCSV(dataToDownload, `Closed cases_${new Date().toISOString().slice(0, 10)}.csv`, tab, keys, hasTriageFeature );
    }else{
      toast.warn('No data found to download.')
    }
  };

  const handleTableChange = async (type, tableState = {}) => {
    const {
      filters = {},
      sortField,
      sortOrder,
      page: nextPage = page,
      sizePerPage: nextSizePerPage = sizePerPage,
    } = tableState || {};

    setFilterSelected(filters)
    if (isClearingFiltersRef.current) {
      return;
    }
    try {
      const status = CV.caseStatus;
      const res = await fetchFilteredCases(filters, nextPage, nextSizePerPage, sortField, sortOrder, currentClientId, status, false);
      if (!res) {
        console.error('Filtered cases request did not return data.');
        return;
      }
      setPage(res.page ?? nextPage ?? 1);
      setSizePerPage(res.pageSize ?? nextSizePerPage ?? sizePerPage);
      setTotalSize(res.total ?? 0);
      setMasterData(Array.isArray(res.data) ? res.data : []);
    } catch (error) {
      console.error("Error applying table changes:", error);
    }   
  };

  const handleClose = () => setShow(false);

  const handleShow = () =>{
    setShow(true); 
    clearFilters()
  }

  const deleteSelectedCases = async() => {
    if(!selectedCases || selectedCases.length === 0)return;
    await deleteCases(selectedCases);
    setSelectedCases([]);
    await fetchAllCasesCallback(page, sizePerPage);
  }

  useEffect(() => {
    if (didFetchRef.current) return;
    didFetchRef.current = true;
    const loadCases = async () => { 
      await fetchAllCasesCallback();
    };
    loadCases();
  }, [fetchAllCasesCallback]);

  const assignees = useMemo(() => {
    const cases = selectedCases && selectedCases.length > 0 ? masterData.filter(item => selectedCases.includes(item.id)) : [];
    if (cases.length === 0) return [];
    const CaseStatus = cases[0].caseStatus;
    if(CaseStatus.includes('Triage') && hasTriageFeature){
      return getClientAssigneesOfRole('Triage', currentClientId, users)?.filter(a => !a.onLeave)
      ?.map(item => ({ value: item.username, label: item.username }) ) || [];
    }
    if(CaseStatus === 'Data Entry' || CaseStatus === 'Full Data Entry'){
      return  getClientAssigneesOfRole('data entry',currentClientId, users)?.filter(a => !a.onLeave)
      ?.map(item => ({ value: item.username, label: item.username }) ) || [];
    }
    if(CaseStatus === 'Quality Review'){
      return  getClientAssigneesOfRole('quality review',currentClientId, users)?.filter(a => !a.onLeave)
      ?.map(item => ({ value: item.username, label: item.username }) ) || [];
    }
    if(CaseStatus === 'Medical Review'){
      return  getClientAssigneesOfRole('medical review',currentClientId, users)?.filter(a => !a.onLeave)
      ?.map(item => ({ value: item.username, label: item.username }) ) || [];
    }
    if(CV.reportingStatuses.includes(CaseStatus)){
      return  getClientAssigneesOfRole('reporting', currentClientId, users)?.filter(a => !a.onLeave)
      ?.map(item => ({ value: item.username, label: item.username }) ) || [];
    }
    return [];
  },[currentClientId, hasTriageFeature, masterData, selectedCases, users])

  const handleAssignmentModal = () => {
    const cases = selectedCases && selectedCases.length > 0 ? masterData.filter(item => selectedCases.includes(item.id)) : [];
    if (cases.length === 0) return [];    
    const CaseStatus = cases[0].caseStatus;
    const areAllEqual = cases.every(c => c.caseStatus === CaseStatus);
    if (areAllEqual) {
      setAssignModalShow(true);     
    }else{
      toast.warn("Selected cases have different statuses. Please select cases with the same status.");
    }
  }

  const updateAssignment = async(assignee) => {
    const cases = selectedCases && selectedCases.length > 0 ? masterData.filter(item => selectedCases.includes(item.id)) : [];
    if (cases.length === 0) return [];
    await updateAssignmentFields(masterData, assignee, cases[0].caseStatus, hasTriageFeature, selectedCases, setMasterData);
      setSelectedCases([]);
      setAssignModalShow(false);
  }

  return (
    <div className="page-shell">
      <div className="page-toolbar case-toolbar">
        {
          isAdminOrManager ?         
        <button
          className="btn btn-primary"
          onClick={handleShow}
        >
          Import File
        </button>: null
        }
        <button
          className="btn btn-light"
          onClick={ async() => {
            setHideFilters(!hideFilters)
            if(!hideFilters){
              clearFilters();
              await fetchAllCasesCallback(page, sizePerPage);
            }
          }}
        ><i className='fas fa-filter'></i>
         {hideFilters ? "Apply Filters" : "Clear Filters"}
        </button>
        <div className='d-flex flex-wrap align-items-center gap-2 ms-auto'> 
        {
          selectedCases && selectedCases.length > 0 &&
          <button className="btn btn-primary" onClick={handleAssignmentModal}>
            Re-assign {'('+ selectedCases.length + ')'}
          </button> 
        }
         <ExportDropdown 
          handleExportOpen={handleExportOpen} 
          handleExportClosed={handleExportClosed} 
          selectedCases={selectedCases}/>
          {isAdminOrManager ? 
            <button className="btn btn-danger ms-auto"
            onClick={deleteSelectedCases}
            >Delete {selectedCases.length ?'(' + selectedCases.length + ')' : ''}</button> : null }
        </div>
      </div>
      {loading ? <Skeleton /> : loadError ? (
        <div className="alert alert-danger d-flex align-items-center justify-content-between mt-3" role="alert">
          <span>Couldn't load cases. Please try again.</span>
          <button className="btn btn-sm btn-outline-danger ms-3" onClick={() => fetchAllCasesCallback(page, sizePerPage)}>Try again</button>
        </div>
      ) : (
      <Suspense fallback={<Skeleton />}>
        <AgGridTrackTable data={masterData} cols={columns}
          setSelectedCaseIds={setSelectedCases} 
          selectedCaseIds={selectedCases} 
          clients={allClients} 
          setData={setMasterData}
          refreshData={fetchAllCasesCallback}
          onTableChange={handleTableChange}
          totalCount={totalSize}
          page={page}
          hideFilters={hideFilters}
          sizePerPage={sizePerPage}
          registerFilter={registerFilter}
          clearFilters={clearFilters}
          filterClearVersion={filterClearVersion}
          filterRegistryRef={filterRegistryRef}
        />
      </Suspense>)}
      <ImportModal show={show}
        onClose={handleClose}
        onShow={handleShow}
        title={"Import Line Listing"}
        onFileChange={handleImportFile}
        />
      <ImportSummaryModal
        show={showImportSummary}
        summary={importSummary}
        onClose={() => setShowImportSummary(false)}
      />

      <AssignmentEditModal 
        show={assignModalShow} 
        onClose={() => setAssignModalShow(false)} 
        assignees={assignees}
        onSubmit={updateAssignment}
        />
    </div>
  )
}

export default AllCases
