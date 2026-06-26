import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { toast } from 'react-toastify';
import Skeleton from '../components/Skeleton'
import { useGlobalData } from '../services/GlobalContext';
import { createNewCases, deleteCases, fetchAllAssignedCases, fetchAllTraigeCases, fetchFilteredCases } from '../services/API';
import { exportToCSV, formattedIST } from '../Utility';
import { Comparator } from 'react-bootstrap-table2-filter';
import { useWorkFlowAssignees } from '../customHooks/customHooks';
import { updateAssignmentFields } from '../services/Helpers';
import { useTriageColumns } from '../customHooks/useTriageColumns';
import { updateToNext } from '../services/Utills';

const AgGridTrackTable = lazy(() => import('../components/AgGridTrackTable'))
const AssignmentEditModal = lazy(() => import('../components/AssignmentEditModal'))
const CaseModal = lazy(() => import('../components/CaseModal'))
const ExportModal = lazy(() => import('../components/ExportModal'))

const TriageCases = ({triageTab = false}) => {  
  const { loggedUserName, allClients, currentClientId, isAdmin, isManager, toSkipClientCases,  hasBookInFeature, hasTriageFeature } = useGlobalData();
  const columns = useTriageColumns()
  const {triages} = useWorkFlowAssignees()
  const [loading, setLoading] = useState(false);
  const [triageCases, setTriageCases] = useState([]);
  const [selectedTriageCaseIds, setSelectedTriageCaseIds] = useState([])
  const [page, setPage] = useState(1);
  const [sizePerPage, setSizePerPage] = useState(100);
  const [totalSize, setTotalSize] = useState(0);
  const [modalShow, setModalShow] = useState(false);
  const [addCaseModal, setAddCaseModal] = useState(false);
  const [formData, setFormData] = useState({project_id: currentClientId, caseStatus:  hasBookInFeature & hasTriageFeature ? 'Review' : 'Triage'})
  const [annexureModal, setAnnexureModal] = useState(false)
  const [hideFilters, setHideFilters] = useState(true)
  const [filterClearVersion, setFilterClearVersion] = useState(0);
  const [loadError, setLoadError] = useState(false);

  const hasIntake_Triage = useMemo(() => hasBookInFeature && hasTriageFeature, [hasBookInFeature, hasTriageFeature])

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
    await fetchData();
    setTimeout(() => {
      isClearingFiltersRef.current = false;
    }, 300);
  }

  const fetchData = React.useCallback(async () => {
    if(!currentClientId) return;
    setLoading(true);
    setLoadError(false);
    try {
        const response = await fetchAllTraigeCases(currentClientId, hasIntake_Triage ? 'Review' : 'Triage', 1, 100, triageTab ? loggedUserName : null);
        const allCases = response.data || [];
        if(allCases.length){
          setPage(response.page);
          setSizePerPage(response.pageSize);
          setTotalSize(response.total);

          const triageCases = allCases.filter(caseItem =>{
            if(triageTab) return caseItem.triageAssignedTo === loggedUserName && !caseItem.triageCompletedAt
            return caseItem
          });
          setTriageCases(triageCases)
        }
    } catch (error) {
      console.error(error);
      setLoadError(true);
    } finally {
      setLoading(false)
    }
  }, [currentClientId, loggedUserName, triageTab, hasIntake_Triage]);

  useEffect(() => {
    fetchData()
  },[fetchData])

  const handleDelete = async () => {
    if(!selectedTriageCaseIds.length)return;
    await deleteCases(selectedTriageCaseIds);
    setSelectedTriageCaseIds([]);
    const refreshData = triageCases.filter(item => !selectedTriageCaseIds.includes(item.id));
    setTriageCases(refreshData);
  }

  const handleSubmit = async (assignee) => {
    const cases = selectedTriageCaseIds && selectedTriageCaseIds.length > 0 ? triageCases.filter(item => selectedTriageCaseIds.includes(item.id)) : [];
    if (cases.length === 0) return;
    await updateAssignmentFields(triageCases, assignee, cases[0].caseStatus, true, selectedTriageCaseIds, setTriageCases);
    setModalShow(false)
  }

    const handleExportTraigaCases = async() => {
    if (!triageCases.length) return;
    let dataToDownload = triageCases;
    if(selectedTriageCaseIds.length > 0){
      dataToDownload = dataToDownload.filter(item => selectedTriageCaseIds.includes(item.id));
    }else{
      dataToDownload = await fetchAllAssignedCases(currentClientId, 'triageAssignedTo', loggedUserName)
    }
    exportToCSV(dataToDownload, `my_triage-cases_${new Date().toISOString().slice(0, 10)}.csv`,"triage", columns);
  }

  const handleSubmitCase = async() =>{
    if(formData.caseNumber){
      if(formData.triageAssignedTo){
        formData.triageAssignedAt = formattedIST()
        formData.triageStatus = 'Assigned'
      }
      let payload = formData;
      if(!formData.triageAssignedTo){
        payload = await updateToNext(formData, toSkipClientCases, true)
      }
      let newCase = await createNewCases(payload)   
      if(newCase){
        setTriageCases(prev => [...prev, newCase]);
        setFormData({project_id: currentClientId, caseStatus: hasIntake_Triage ? 'Review' : 'Triage'})
        setAddCaseModal(false)
      }
    }else{
      toast.warn('Case Number is required to create a new case.')
    }
  }

    const handleTableChange = async (type, {filters, sortField,sortOrder, page, sizePerPage }) => {
      let updatedData = [...triageCases]; 
      if(isClearingFiltersRef.current){
        return;
      }
      if(triageTab){
        filters = { ...filters, 
          triageAssignedTo: {
            caseSensitive: false,
            comparator: "=",
            filterType: "SELECT",
            filterVal:loggedUserName
          },
        }
      }
      try {
        const status =  hasIntake_Triage ? 'Review' : 'Triage'
        const res = await fetchFilteredCases(filters, page, sizePerPage, sortField, sortOrder, currentClientId, status);
        updatedData = res.data;
        setPage(res.page);
        setSizePerPage(res.pageSize);
        setTotalSize(res.total);
        setTriageCases(updatedData)
      } catch (error) {
        console.error("Error applying table changes:", error);
      }     
    };
  
  return (
    <div>
      {
        !triageTab ?
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '16px 0' }}>
         <button
          className="btn btn-light"
          onClick={() => {
            setHideFilters(!hideFilters)
            if(!hideFilters){
              clearFilters();
            }
          }}
        ><i className='fas fa-filter'></i>
          {hideFilters ? "Apply Filters" : "Clear Filters"}
        </button>
              <button
        className="btn btn-secondary mx-2"
        onClick={handleExportTraigaCases}
      >
        Export {selectedTriageCaseIds.length ? '(' + selectedTriageCaseIds.length + ')' : 'All'}
      </button>

      <button
        className="btn btn-secondary mx-2"
        onClick={() => setAnnexureModal(true)}
      >
        Export As Annexure
      </button>
         <div className='d-flex flex-wrap align-items-center gap-2 ms-auto'>
          {
          selectedTriageCaseIds && selectedTriageCaseIds.length > 0 &&
          <button className="btn btn-primary" onClick={() => setModalShow(true)}>
            Re-assign {'('+ selectedTriageCaseIds.length + ')'}
          </button> 
        }
        {
          isAdmin || isManager ? 
        <button className="btn btn-danger" onClick={handleDelete}>
          Delete {selectedTriageCaseIds.length ?'('+ selectedTriageCaseIds.length + ')' : ''}
        </button> : null
        }
        </div>
      </div>: null
      }
      {
        triageTab &&      
        <div className='mt-2'> 
          <button className='btn btn-success' onClick={() => setAddCaseModal(true)}>Add Case</button>
          <button className='btn btn-secondary mx-2' 
          onClick={handleExportTraigaCases}>
            Export {selectedTriageCaseIds.length ? '(' + selectedTriageCaseIds.length + ')' : 'All'}
          </button>
          <button className='btn btn-secondary mx-2' 
          onClick={() => setAnnexureModal(true)}>
            Export As Annexure
          </button> 
           <button
          className="btn btn-light"
          onClick={() => {
            setHideFilters(!hideFilters)
            if(!hideFilters){
              clearFilters();
            }
          }}
        ><i className='fas fa-filter'></i>
          {hideFilters ? "Apply Filters" : "Clear Filters"}
        </button>
        </div>
      }
      {loading && <Skeleton />}
      {!loading && loadError && (
        <div className="alert alert-danger d-flex align-items-center justify-content-between mt-3" role="alert">
          <span>Couldn't load cases. Please try again.</span>
          <button className="btn btn-sm btn-outline-danger ms-3" onClick={fetchData}>Try again</button>
        </div>
      )}
      {!loading && !loadError ? (
        <Suspense fallback={<Skeleton />}>
        <AgGridTrackTable
          data={triageCases}
          cols={columns}
          setSelectedCaseIds={setSelectedTriageCaseIds}
          selectedCaseIds={selectedTriageCaseIds}
          clients={allClients}
          setData={setTriageCases}
          hideFilters={hideFilters}
          refreshData={fetchData}
          onTableChange={handleTableChange}
          page={page}
          sizePerPage={sizePerPage}
          totalCount={totalSize}
          clearFilters={clearFilters}
          filterClearVersion={filterClearVersion}
          registerFilter={registerFilter}
          filterRegistryRef={filterRegistryRef}
        />
        </Suspense>
      ) : null}
      <Suspense fallback={'Loading...'}>
        <AssignmentEditModal show={modalShow} 
        onClose={() => setModalShow(false)} 
        assignees={triages?.filter(a => !a.onLeave)?.map(item => ({
          value: item.username,
          label: item.username ? item.username : 'None'
        }))}
        onSubmit={handleSubmit}
        />
        <ExportModal show={annexureModal} 
          title={`Export ${hasIntake_Triage ? 'Review' : ' Triage'} as annexure`}
          label={`Select ${hasIntake_Triage ? 'Review' : ' Triage'} completion date:`}
          tab="sop-triage"
          columns={columns}
          handleClose={() => setAnnexureModal(false)} />
        
        <CaseModal show={addCaseModal} 
          onClose={() => setAddCaseModal(false)} 
          keys={columns} 
          formData={formData} 
          setFormData={setFormData}
          onSubmit={handleSubmitCase} />
      </Suspense>
    </div>
  )
}

export default TriageCases
