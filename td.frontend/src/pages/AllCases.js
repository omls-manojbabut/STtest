import React, { useEffect, useState } from 'react'
import TrackTable from '../components/TrackTable';
import ImportModal from '../components/ImportModal';
import { deleteCases,fetchCasesByClientId, fetchClientOpenCases, postCases } from '../services/API';
import { exportToCSV, jsonDataFromFile, updateAssignementFields } from '../Utility';
import { useGlobalData } from '../services/GlobalContext';
import Skeleton from '../components/Skeleton';
import AssignmentEditModal from '../components/AssignmentEditModal';
import { getClientAssigniesOfRole } from '../services/Common';

const AllCases = () => {

  const { allClients, currentClientId, isAdminOrManager, hasTriageFeature, users} = useGlobalData();
  const [masterData, setMasterData] = useState([]); 
  const [dupMasterData, setDupMasterData] = useState([]); 
  const [show, setShow] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState(currentClientId || '');
  const [selectedCases, setSelectedCases] = useState([]); 
  const [searchTerm, setSearchTerm] = useState('');
  const [dateRange, setDateRange] = useState({ from: '', to: '' });
  const [loading, setLoading] = useState(false)
  const [totalSize, setTotalSize] = useState(0);
  const [page, setPage] = useState(1);
  const [sizePerPage, setSizePerPage] = useState(500);
  const [assignModalShow, setAssignModalShow] = useState(false);

  const handleImportFile = async (file) => {
    if (!file) return;
    let jsonData = await jsonDataFromFile(file);   
    if(jsonData.length){
    await postCases(jsonData, selectedClientId, hasTriageFeature)
    await fetchAllCasesCallback(page, sizePerPage);
    handleClose();
    }else{
      alert('No valid data found to import or the file is empty!');
    }    
  };

   const fetchAllCasesCallback = React.useCallback(async (page, size) => {
    setLoading(true);
    try {
    const res = await fetchClientOpenCases(true, currentClientId, page, size);
    setMasterData(res.data);
    setDupMasterData(res.data);
    setTotalSize(res.total);
    setPage(page);
    setSizePerPage(res.pageSize);
    } catch (error) {
      console.error("Error fetching cases:", error);
      setMasterData([]);
      setDupMasterData([]);
      setTotalSize(0);
      setPage(1);
      setSizePerPage(500);      
    }finally{
      setLoading(false)
    }
    
  }, [currentClientId]);

  const handleExport = () => {
    if (!masterData.length) return;
    let dataToDownload = masterData;

    if(selectedCases && selectedCases.length > 0){
      dataToDownload = dataToDownload.filter(item => selectedCases.includes(item.id));
    }
    exportToCSV(dataToDownload, `cases_${new Date().toISOString().slice(0, 10)}.csv`,"all");
  };

  const handleTableChange = async (type, { page, sizePerPage }) => {
    await fetchAllCasesCallback(page, sizePerPage);
  };

  const handleDateChange = (e) => {
    const { name, value } = e.target;
    setDateRange((prev) => ({ ...prev, [name]: value }));
  };

  const handleClose = () => setShow(false);

  const handleShow = () => setShow(true);

  const onClientChange =(e) => {
    const clientId = e?.target?.value;
    clientId ? setSelectedClientId(clientId) : setSelectedClientId(currentClientId || '');
  }

  const deleteSelectedCases = async() => {
    if(!selectedCases || selectedCases.length === 0)return;
    await deleteCases(selectedCases);
    setSelectedCases([]);
    const refreshData = fetchAllCasesCallback(page, sizePerPage);
    setMasterData(refreshData);
    setDupMasterData(refreshData);
  }

  const handleSearchChange = (e) => {
    const searchTerm = e?.target?.value?.toLowerCase();
    setSearchTerm(searchTerm);
    if (!searchTerm) {
      setMasterData(dupMasterData)
      return;
    }    
    const filteredData = dupMasterData.filter(item =>
      Object.values(item).some(value =>
        String(value).toLowerCase().includes(searchTerm)
      )
    );
    if(filteredData){
      setMasterData(filteredData);
    }
    
  };

  useEffect(() => {
    if (!dateRange.from && !dateRange.to) {
      fetchAllCasesCallback();
      return;
    }
    const filterByDate = (data) => {
      return data.filter(row => {
        // Try to find a date field (e.g., "Date", "Created", etc.)
        const dateField = Object.keys(row).find(
          key => key.toLowerCase().includes('date') || key.toLowerCase().includes('ird_frd')
        );
        if (!dateField) return true;
        const rowDate = row[dateField];
        if (!rowDate) return false;
        const rowTime = new Date(rowDate).getTime();
        const fromTime = dateRange.from ? new Date(dateRange.from).getTime() : -Infinity;
        const toTime = dateRange.to ? new Date(dateRange.to).getTime() : Infinity;
        return rowTime >= fromTime && rowTime <= toTime;
      });
    };

    fetchCasesByClientId(currentClientId).then(data => {
      setMasterData(filterByDate(data));
    });
  }, [dateRange.from, dateRange.to, currentClientId, fetchAllCasesCallback]);

  const getAssigniesOfRole = () => {
    const cases = selectedCases && selectedCases.length > 0 ? masterData.filter(item => selectedCases.includes(item.id)) : [];
    if (cases.length === 0) return [];
    const CaseStatus = cases[0].caseStatus;
    if(CaseStatus.includes('Triage') && hasTriageFeature){
      return getClientAssigniesOfRole('Triage', currentClientId, users)?.map(item => ({ value: item.username, label: item.username }) ) || [];
    }
    if(CaseStatus === 'Data Entry'){
      return  getClientAssigniesOfRole('data entry',currentClientId, users)?.map(item => ({ value: item.username, label: item.username }) ) || [];
    }
    if(CaseStatus === 'Quality Review'){
      return  getClientAssigniesOfRole('quality review',currentClientId, users)?.map(item => ({ value: item.username, label: item.username }) ) || [];
    }
    if(CaseStatus === 'Medical Review'){
      return  getClientAssigniesOfRole('medical review',currentClientId, users)?.map(item => ({ value: item.username, label: item.username }) ) || [];
    }
    if(CaseStatus === 'Reporting'){
      return  getClientAssigniesOfRole('reporting',currentClientId, users)?.map(item => ({ value: item.username, label: item.username }) ) || [];
    }
    return [];
  }

  const handleAssignmentModal = () => {
    const cases = selectedCases && selectedCases.length > 0 ? masterData.filter(item => selectedCases.includes(item.id)) : [];
    if (cases.length === 0) return [];    
    const CaseStatus = cases[0].caseStatus;
    const areAllEqual = cases.every(c => c.caseStatus === CaseStatus);
    if (areAllEqual) {
      setAssignModalShow(true);     
    }else{
      alert("Selected cases have different statuses. Please select cases with the same status.");
    }
  }

  const updateAssignment = async(assignee) => {
    if(!assignee)return;
    const cases = selectedCases && selectedCases.length > 0 ? masterData.filter(item => selectedCases.includes(item.id)) : [];
    if (cases.length === 0) return [];
    await updateAssignementFields(dupMasterData, assignee, cases[0].caseStatus, hasTriageFeature, selectedCases, setMasterData, setDupMasterData, setSelectedCases, setAssignModalShow);
  }

  return (
    <div className="mt-4">
      <div className="d-flex flex-wrap align-items-center mb-3 gap-2">
        {
          isAdminOrManager ?         
        <button
          className="btn btn-primary"
          onClick={handleShow}
        >
          Import File
        </button>: null
        }
        {/* Date range filter */}
        <input
          type="date"
          className="form-control"
          name="from"
          value={dateRange.from}
          onChange={handleDateChange}
          style={{ maxWidth: 160 }}
          placeholder="From"
        />
        <span>to</span>
        <input
          type="date"
          className="form-control"
          name="to"
          value={dateRange.to}
          onChange={handleDateChange}
          style={{ maxWidth: 160 }}
          placeholder="To"
        />
        <input
          type="text"
          className="form-control"
          placeholder="Search..."
          style={{ maxWidth: 250 }}
          onChange={handleSearchChange}
          value={searchTerm}
        />
        <button
          className="btn btn-light"
          onClick={(e) => {
            setDateRange({ from: '', to: '' })
            handleSearchChange();
            setSearchTerm('');
          }}
        >
          Clear Filters
        </button>          
        <div className='d-flex flex-wrap align-items-center gap-2 ms-auto'> 
        {
          selectedCases && selectedCases.length > 0 &&
          <button className="btn btn-primary" onClick={handleAssignmentModal}>
            Re-assign {'('+ selectedCases.length + ')'}
          </button> 
        }         
        <button className="btn btn-secondary ms-auto"
         onClick={handleExport}
         >Export {selectedCases.length ?'(' + selectedCases.length + ')' : 'All'}</button>
         {isAdminOrManager ? 
        <button className="btn btn-danger ms-auto"
         onClick={deleteSelectedCases}
         >Delete {selectedCases.length ?'(' + selectedCases.length + ')' : ''}</button> : null }
         </div>
      </div>
      {loading && (<Skeleton />)}
      {!loading && masterData.length === 0 && <div className="text-center">No data available</div>}
      {!loading && masterData && masterData.length > 0 && (
         <TrackTable data={masterData} cols={null} 
         setSelectedCaseIds={setSelectedCases} 
         selectedCaseIds={selectedCases} 
         clients={allClients} 
         setData={setMasterData}
         refreshData={fetchAllCasesCallback}
         onTableChange={handleTableChange}
         totalCount={totalSize}
         page={page}
         sizePerPage={sizePerPage}
       />
      )}
      <ImportModal show={show}
       onClose={handleClose}
       onShow={handleShow}
       title={"Import Line Listing"}
       onFileChange={handleImportFile} 
       selectedClient={selectedClientId}
       onSelect={onClientChange} clients={allClients}
        />

        <AssignmentEditModal show={assignModalShow} 
        onClose={() => setAssignModalShow(false)} 
        getAssignies={getAssigniesOfRole}
        onSubmit={updateAssignment}
        />
    </div>
  )
}

export default AllCases