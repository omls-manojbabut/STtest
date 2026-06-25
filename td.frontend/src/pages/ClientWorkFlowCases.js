import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { formateDateToDDMMYYYY } from '../services/Common';
import PageTitle from '../components/PageTitle';
import ImportModal from '../components/ImportModal';
import ExportModal from '../components/ExportModal';
import AddCaseModal from '../components/AddCaseModal';
import { CV } from '../commonVariables/Variables';
import { createNewClientWorkFlowCase, deleteClientWorkFlowCases, fetchClientWorkFlowCases } from '../services/API';
import { useGlobalData } from '../services/GlobalContext';
import { exportToCSV, jsonDataFromFile } from '../Utility';
import { mapClientCasesToApiFormate } from '../services/Helpers';
import Skeleton from '../components/Skeleton';

const AgGridTrackTable = lazy(() => import('../components/AgGridTrackTable'));

const ClientWorkFlowCases = () => {

  const [clientCases, setClientCases] = useState([]);
  const [selectedClientCases, setSelectedClientCases] = useState([]);
  const { currentClientId, loggedUserName } = useGlobalData();
  const [modals, setModals] = useState({
    add: false,
    export: false,
    import: false
  });
  const recordsPerPage = 25;
  const [currentPage, setCurrentPage] = useState(1);
  const [sizePerPage, setSizePerPage] = useState(recordsPerPage);
  const [filters, setFilters] = useState({});
  const [hideFilters, setHideFilters] = useState(true);
  const [filterClearVersion, setFilterClearVersion] = useState(0);

  const clearFilters = () => {
    setFilters({});
    setCurrentPage(1);
    setFilterClearVersion((version) => version + 1);
  };

  const columns = useMemo(() => {
    return [
      {
        dataField: 'id', text: 'ID', width: 80, hidden: true, editable: false,
      },
      { dataField: 'caseNumber', text: 'Case Number', width: 200, type: "text", editable: false },
      { dataField: 'casePullDate', text: 'Crescent Case Pull Date', width: 200, formatter: formateDateToDDMMYYYY, type: "date", editable: false },
      { dataField: 'ird_frd', text: 'IRD/FRD', width: 200, formatter: formateDateToDDMMYYYY, type: "date", editable: false },
      { dataField: 'initial_followUp', text: 'Initial/Follow up (Follow up no)', width: 200, type: "text", editable: false },
      { dataField: 'caseType', text: 'Case Type', width: 200, type: "text", editable: false },
    ]
  }, []);

  const handleModal = (type) => {
    setModals(prev => ({ ...prev, [type]: !prev[type] }))
  }

  const onDelete = async () => {
    // Implement delete logic for selected cases
    const response = await deleteClientWorkFlowCases(selectedClientCases);
    if (response && response.status === 200) {
      setClientCases(prev => prev.filter(c => !selectedClientCases.includes(c.id)));
      setSelectedClientCases([]);
    }
  }

  const handleImportFile = async (file) => {
    const { jsonData } = await jsonDataFromFile(file, true);

    if (jsonData && jsonData.length) {
      const existingCaseNumbers = new Set(clientCases.map(c => c.caseNumber));
      const payload = mapClientCasesToApiFormate(jsonData)?.filter(c => !existingCaseNumbers.has(c.caseNumber));
      const response = await createNewClientWorkFlowCase(payload);
      if (response && response.length) {
        // await fetchClientCases();
        setClientCases(prev => [...prev, ...response]);
        toast.success('Cases imported successfully!')
      } else {
        console.error("Error in importing cases:", response);
        toast.error("Failed to import cases. Please check the file format and try again.");
      }
    }
  }

  const handleSubmitCase = async (caseData) => {
    const response = await createNewClientWorkFlowCase({ ...caseData, clientId: Number(currentClientId), createdBy: loggedUserName });
    if (response && response.id) {
      setClientCases(prev => [...prev, response]);
      return true;
    }
    return false;
  }

  const columnConfig = {
    caseNumber: { type: "text", label: "Case Number", width: "200" },
    casePullDate: { type: "date", label: "Crescent Case Pull Date", width: "200" },
    ird_frd: { type: "date", label: "IRD/FRD", width: "200" },
    initial_followUp: { type: "select", label: "Initial/Follow up (Follow up no)", width: "200", options: CV.initial_fupOptions },
    caseType: { type: "text", label: "Case Type", width: "200" },
  };

  useEffect(() => {
    let isMounted = true;

    const loadData = async () => {
      const response = await fetchClientWorkFlowCases(currentClientId, true);
      if (isMounted) {
        if (response && response.length) {
          setClientCases(response);
        }
      }
    }
    loadData();

    return () => {
      isMounted = false;
    }
  }, [currentClientId])

  // Apply filtering
  const filteredData = useMemo(() => {
    return clientCases.filter((row) =>
      columns.every((col) => {
        const filter = filters[col.dataField];
        const filterValue = `${filter?.filterVal ?? ''}`.toLowerCase();
        if (!filterValue) return true;
        return String(row[col.dataField] || "")
          .toLowerCase()
          .includes(filterValue);
      })
    );
  }, [clientCases, filters, columns]);

  // Pagination logic
  const indexOfLast = currentPage * sizePerPage;
  const indexOfFirst = indexOfLast - sizePerPage;
  const currentRecords = filteredData.slice(indexOfFirst, indexOfLast);

  const handleTableChange = (type, tableState = {}) => {
    const {
      filters: nextFilters = {},
      page: nextPage = 1,
      sizePerPage: nextSizePerPage = sizePerPage,
    } = tableState || {};

    setFilters(nextFilters);
    setCurrentPage(nextPage);
    setSizePerPage(nextSizePerPage);
  };

  const handleExport = async (dateRange) => {
    let dataToDownload = [];
    let fileName = '';
    const response = clientCases?.filter(c => {
      const casePullDate = new Date(c.casePullDate);
      return casePullDate >= new Date(dateRange.from) && casePullDate <= new Date(dateRange.to);
    });

    if (response && response.length) {
      dataToDownload = response
      fileName = `Client_WorkFlow_Cases_${new Date().toISOString().slice(0, 10)}.csv`;
      exportToCSV(dataToDownload, fileName, 'clientCases', columns);
    }
  }

  return (
    <div className="mt-4">
      <PageTitle
        title="Client WorkFlow Case"
        handleModal={handleModal}
        selectedCases={selectedClientCases}
        onDelete={onDelete}
        hideFilters={hideFilters}
        setHideFilters={setHideFilters}
        clearFilters={clearFilters}
      />
      <Suspense fallback={<Skeleton />}>
        <AgGridTrackTable
          data={currentRecords}
          cols={columns}
          selectedCaseIds={selectedClientCases}
          setSelectedCaseIds={setSelectedClientCases}
          setData={setClientCases}
          hideFilters={hideFilters}
          onTableChange={handleTableChange}
          totalCount={filteredData.length}
          page={currentPage}
          sizePerPage={sizePerPage}
          filterClearVersion={filterClearVersion}
        />
      </Suspense>

      <ImportModal
        show={modals.import}
        onClose={() => handleModal('import')}
        title={"Import Client WorkFlow Cases"}
        onFileChange={handleImportFile}
      />
      <ExportModal
        show={modals.export}
        handleClose={() => handleModal('export')}
        title={'Export Client WorkFlow Cases'}
        label={`Select date range of Case Pull Date Date:`}
        onExport={handleExport}
      />
      <AddCaseModal
        show={modals.add}
        onClose={() => handleModal('add')}
        labels={columnConfig}
        onSubmit={handleSubmitCase}
        cases={clientCases}
      />
    </div>
  )
}

export default ClientWorkFlowCases
