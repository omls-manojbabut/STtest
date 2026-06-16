import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
  const [filters, setFilters] = useState({});
  const [hideFilters, setHideFilters] = useState(true);

  const clearFilters = () => {
    setFilters({});
  };

  const toggleAll = useCallback((checked) => {
    if (checked) {
      setSelectedClientCases(clientCases.map(c => c.id));
    } else {
      setSelectedClientCases([]);
    }
  }, [clientCases])

  const handleRowCheck = useCallback((caseId) => {
    setSelectedClientCases(prev => {
      if (prev.includes(caseId)) {
        return prev.filter(id => id !== caseId);
      } else {
        return [...prev, caseId];
      }
    })
  }, [])

  const columns = useMemo(() => {
    return [
      {
        dataField: 'id', text: '', width: 20,
        headerFormatter: () => {
          return (
            <input
              type="checkbox"
              checked={clientCases.length > 0 && selectedClientCases.length === clientCases.length}
              onChange={(e) => toggleAll(e.target.checked)}

            />
          );
        },
        formatter: (caseId) => {
          return (
            <input
              type="checkbox"
              checked={selectedClientCases.includes(caseId)}
              onChange={() => handleRowCheck(caseId)}
            />
          );
        }
      },
      { dataField: 'caseNumber', text: 'Case Number', width: 200, type: "text" },
      { dataField: 'casePullDate', text: 'Crescent Case Pull Date', width: 200, formatter: formateDateToDDMMYYYY, type: "date" },
      { dataField: 'ird_frd', text: 'IRD/FRD', width: 200, formatter: formateDateToDDMMYYYY, type: "date" },
      { dataField: 'initial_followUp', text: 'Initial/Follow up (Follow up no)', width: 200, type: "text" },
      { dataField: 'caseType', text: 'Case Type', width: 200, type: "text" },
    ]
  }, [selectedClientCases, toggleAll, clientCases.length, handleRowCheck]);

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
        alert('Cases imported successfully!')
      } else {
        console.error("Error in importing cases:", response);
        alert("Failed to import cases. Please check the file format and try again.");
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

  // Handle filter change
  const handleFilterChange = (field, value) => {
    setFilters((prev) => ({
      ...prev,
      [field]: value.toLowerCase(),
    }));
    setCurrentPage(1); // reset to first page
  };

  // Apply filtering
  const filteredData = useMemo(() => {
    return clientCases.filter((row) =>
      columns.every((col) => {
        if (!filters[col.dataField]) return true;
        return String(row[col.dataField] || "")
          .toLowerCase()
          .includes(filters[col.dataField]);
      })
    );
  }, [clientCases, filters, columns]);

  // Pagination logic
  const indexOfLast = currentPage * recordsPerPage;
  const indexOfFirst = indexOfLast - recordsPerPage;
  const currentRecords = filteredData.slice(indexOfFirst, indexOfLast);

  const totalPages = Math.ceil(filteredData.length / recordsPerPage);

  const paginate = (pageNumber) => setCurrentPage(pageNumber);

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
      <div className="table-responsive">
        <table className="table table-striped table-bordered table-hover align-middle text-center">
          <thead className="table-light">
            <tr>
              {columns.map(col => (
                <th key={col.dataField} style={{ width: col.width + 'px' }}>
                  {col.headerFormatter ? col.headerFormatter() : col.text}
                  {col.dataField !== 'id' && (
                    <input
                      hidden={hideFilters}
                      type={col.type}
                      className="form-control form-control-sm"
                      placeholder="Filter"
                      value={filters[col.dataField] || ""}
                      onChange={(e) =>
                        handleFilterChange(col.dataField, e.target.value)
                      }
                    />
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="table-group">
            {currentRecords.length ? currentRecords.map((row, index) => (
              <tr key={row.id}>
                {columns.map(col => (
                  <td key={col.dataField} style={{ width: col.width + 'px', textAlign: 'center' }}>
                    {col.formatter
                      ? col.formatter(row[col.dataField]) : row[col.dataField]}
                  </td>
                ))}
              </tr>
            )) : (
              <tr className='text-align-left'>
                <td colSpan={columns.length} className='text-align-left'>
                  No data available
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Showing entries info */}
      <div className="d-flex justify-content-center align-items-center mt-2 gap-5">
        <div>
          Showing {filteredData.length === 0 ? 0 : indexOfFirst + 1} to {" "}
          {Math.min(indexOfLast, filteredData.length)}{" "}
          of {filteredData.length} entries
        </div>

        {/* Pagination */}
        <nav>
          <ul className="pagination mb-0">
            <li className={`page-item ${currentPage === 1 ? "disabled" : ""}`}>
              <button
                className="page-link"
                onClick={() => paginate(currentPage - 1)}
              >
                Previous
              </button>
            </li>

            {[...Array(totalPages)].map((_, i) => (
              <li
                key={i}
                className={`page-item ${currentPage === i + 1 ? "active" : ""
                  }`}
              >
                <button
                  className="page-link"
                  onClick={() => paginate(i + 1)}
                >
                  {i + 1}
                </button>
              </li>
            ))}

            <li
              className={`page-item ${currentPage === totalPages ? "disabled" : ""
                }`}
            >
              <button
                className="page-link"
                onClick={() => paginate(currentPage + 1)}
              >
                Next
              </button>
            </li>
          </ul>
        </nav>
      </div>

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