// src/App.js
import React, { useState, useEffect, useCallback, useMemo, lazy, Suspense} from 'react';
import { toast } from 'react-toastify';
import { deleteEmployees } from '../services/API';
import { useGlobalData } from '../services/GlobalContext';
import Skeleton from '../components/Skeleton';

const EmployeeTable = lazy(() => import('../components/EmployeeTable'))
const EmployeeModal = lazy(() => import('../components/EmployeeModal'))


function EmployeeTracker() {
  const [modalIsOpen, setModalIsOpen] = useState(false);
  const [employees, setEmployees] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState([]);
  const [loadError, setLoadError] = useState(false);
  const { currentClientId, fetchEmployees, isAdminOrManager, allClients } = useGlobalData();

  const loadEmployees = useCallback(async () => {
    setLoadError(false);
    try {
      const employeeList = await fetchEmployees() || [];
      const filterEmpList = employeeList?.filter((employee) => employee.projectId.toString() === currentClientId?.toString()) || [];
      setEmployees(filterEmpList);
    } catch (error) {
      console.error('Error fetching employees:', error);
      setLoadError(true);
    }
  },[currentClientId, fetchEmployees]);

  const silentRefresh = useCallback(async () => {
    try {
      const employeeList = await fetchEmployees() || [];
      const filterEmpList = employeeList?.filter((employee) => employee.projectId.toString() === currentClientId?.toString()) || [];
      setEmployees(filterEmpList);
    } catch (error) {
      console.error('Error refreshing employees:', error);
      toast.warn("Updated, but couldn't refresh the list. Please reload.");
    }
  }, [currentClientId, fetchEmployees]);

  useEffect(() => {
      loadEmployees();
  }, [loadEmployees]);

  const handleEmployeeSave = async() => {
    await silentRefresh();
    setModalIsOpen(false);
  };

  const handleDeleteEmp = async() => {
    if(!selectedEmployeeIds?.length)return;
    await deleteEmployees(selectedEmployeeIds);
    setSelectedEmployeeIds([]);
    await silentRefresh();
  }

  const handleCloseModal = async() =>{
    await silentRefresh();
    setModalIsOpen(false)
  }

  const filteredEmployees = useMemo(() => {
    if (!searchTerm.trim()) return employees;

    const lower = searchTerm.toLowerCase();

    return employees.filter(emp =>
      Object.values(emp).some(value =>
        String(value).toLowerCase().includes(lower)
      )
    );
  }, [employees, searchTerm]);

  return (
        <div className="page-shell">
            <div className="page-toolbar">
              <div className="d-flex justify-content-between align-items-center w-100">
                <input
                  type="text"
                  placeholder="Search employees/roles..."
                  className="form-control toolbar-search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  style={{ flex: 1, marginRight: '16px', maxWidth: '300px', paddingRight: '30px' }}
                  />
                  {searchTerm && (
                    <span
                      onClick={() => setSearchTerm('')}
                      style={{
                        position: 'relative',
                        right: '40px',
                        cursor: 'pointer',
                        color: '#aaa',
                        fontWeight: 'bold',
                        fontSize: '20px',
                        zIndex: 2,
                        userSelect: 'none'
                      }}
                      aria-label="Clear search"
                      tabIndex={0}
                      role="button"
                      onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && setSearchTerm('')}
                    >
                      ×
                    </span>
                  )}
                <div className="toolbar-actions">
                {
                  isAdminOrManager ?
                  <>
                    <button className="btn btn-success" onClick={() => setModalIsOpen(true)}>Add Employee</button>
                    <button className="btn btn-danger" style={{ marginLeft: 'auto'}} onClick={handleDeleteEmp}>
                      Delete {selectedEmployeeIds.length ?'('+ selectedEmployeeIds.length + ')' : ''}
                    </button>
                  </>
                  : null
                }
              </div>
            </div>
            </div>

            {loadError ? (
              <div className="alert alert-danger d-flex align-items-center justify-content-between mt-3" role="alert">
                <span>Couldn't load employees. Please try again.</span>
                <button className="btn btn-sm btn-outline-danger ms-3" onClick={loadEmployees}>Try again</button>
              </div>
            ) : (
              <Suspense fallback={<Skeleton />}>
                <EmployeeTable
                  data={filteredEmployees}
                  clients={allClients}
                  refreshData={silentRefresh}
                  selectedEmployeeIds={selectedEmployeeIds}
                  setSelectedEmployeeIds={setSelectedEmployeeIds} />
              </Suspense>
            )}

            <Suspense fallback={'Loading...'}>
            <EmployeeModal
                show={modalIsOpen}
                onClose={handleCloseModal}
                onSave={handleEmployeeSave}
                clients={allClients}
            />
            </Suspense>
        </div>
    );
}

export default EmployeeTracker;
