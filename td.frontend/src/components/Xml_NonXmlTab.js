import React, { lazy, Suspense, useCallback, useMemo, useRef, useState } from 'react'
import { toast } from 'react-toastify';
import { formattedIST, getDaysOpen, jsonDataFromFile, toolTipFormatter } from '../Utility';
import { deleteCases, fetchBookInCases, fetchFilteredCases, postBookInCase, updateCase } from '../services/API';
import Skeleton from './Skeleton';
import DateEditor from './DateEditor';
import { Type } from 'react-bootstrap-table2-editor';
import { useGlobalData } from '../services/GlobalContext';
import { availableAssigneesOptions, getClientAssigneesOfRole } from '../services/Common';
import { Comparator } from 'react-bootstrap-table2-filter';
import { useWorkFlowAssignees } from '../customHooks/customHooks';
import ImportSummaryModal from './ImportSummaryModal';

const ExportModal = lazy(() => import('./ExportModal'))
const AssignmentEditModal = lazy(() => import('./AssignmentEditModal'));
const ImportModal = lazy(() => import('./ImportModal'))
const AddCaseModal = lazy(() => import('./AddCaseModal'))
const PageTitle = lazy(() => import('./PageTitle'))
const AgGridTrackTable = lazy(() => import('./AgGridTrackTable'));


const XmlNonXmlTab = ({ labels, tab, showUserCasesOnly, hasIntake_Review_Feature }) => {
  const [modals, setModals] = useState({
      import:false,
      add:false,
      assign:false,
      export:false
    })
  const [xml_nonXmlData, setXml_nonXmlData] = useState([]);
  const [selectedXmlCases, setSelectedXmlCases] = useState([]);
  const [loading, setLoading] = useState(false)
  const {currentClientId, users,loggedUserName} = useGlobalData();
  const [hideFilters, setHideFilters] = useState(true)
  const [page, setPage] = useState(1);
  const [sizePerPage, setSizePerPage] = useState(100);
  const [totalSize, setTotalSize] = useState(0);
  const [filterSelected, setFilterSelected] = useState({})
  const [filterClearVersion, setFilterClearVersion] = useState(0);
  const [importSummary, setImportSummary] = useState(null);
  const [showImportSummary, setShowImportSummary] = useState(false);
  const {triages} = useWorkFlowAssignees()

  const {isAdminOrManager} = useGlobalData();

  const filterRegistryRef = useRef([]);
  const isClearingFiltersRef = useRef(false);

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
    await fetchXmlNonXmlData();
    setTimeout(() => {
      isClearingFiltersRef.current = false;
    }, 500);
  }
  // Fetch XML or NON-XML data
  const fetchXmlNonXmlData = useCallback(async () => {
    if(!tab || !currentClientId)return;
    setLoading(true)
    try {
      const bookInType = tab === 'all' ? null : tab;
      const response = await fetchBookInCases(
        currentClientId,
        bookInType,
        1,
        100,
        hasIntake_Review_Feature,
        showUserCasesOnly ? loggedUserName : null
      );
      
      const results = response.data;
      setPage(response?.page);
      setSizePerPage(response?.pageSize);
      setTotalSize(response?.total);
      setXml_nonXmlData(results || []);
    } catch (error) {
      console.error("Error fetching XML data:", error);
    }finally{
      setLoading(false);
    }
  }, [currentClientId, showUserCasesOnly, loggedUserName, tab, hasIntake_Review_Feature]);

  React.useEffect(() => {fetchXmlNonXmlData()}, [fetchXmlNonXmlData]);

  const handleModal = (key) =>{
    setModals((prev) => ({...prev,[key]: !prev[key]}));
  };

  const handleImportFile = async(file) => {
    if (!file) return;
    let {jsonData,} = await jsonDataFromFile(file, true);
    if(jsonData && jsonData.length > 0){
    
      const bookInType = tab === 'all' ? null : tab;
      const response = await postBookInCase(jsonData, currentClientId, bookInType, xml_nonXmlData, hasIntake_Review_Feature ? 'Intake and Assessment' : 'BookIn', {
        fileName: file.name,
        importType: "XML"
      });

      const createdCases = Array.isArray(response) ? response : response?.cases || [];
      setXml_nonXmlData((prev) => [...prev, ...createdCases]);
      if(response?.importSummary){
        setImportSummary(response.importSummary);
        setShowImportSummary(true);
      }
    }else{
      toast.warn("No data found in the file.");
    }
  };

  const bookInAssignees = useMemo(() => {
    if (!currentClientId || !users.length) return [];

    if (tab === 'all') {
      const combinedAssignees = [
        ...getClientAssigneesOfRole('book in/xml', currentClientId, users),
        ...getClientAssigneesOfRole('book in/non-xml', currentClientId, users)
      ];

      return combinedAssignees.filter((assignee, index, self) =>
        index === self.findIndex((item) => item.username === assignee.username)
      );
    }

    const role = tab === "xml" ? 'book in/xml' : 'book in/non-xml';
    return getClientAssigneesOfRole(role, currentClientId, users);
  }, [currentClientId, tab, users]);

  const availableBookInAssignees = useMemo(() => availableAssigneesOptions(bookInAssignees),[bookInAssignees]);

  const labelEntries = useMemo(() => Object.entries(labels), [labels]);

  const columns = useMemo(() => [
    ...labelEntries.map(([key, value]) => ({
      dataField: key,
      text: value.label,
      hidden: value.hide,
      editable: value.isEditable || isAdminOrManager,
      ...(key === 'bookInAssignedTo' ? {
        filterOptions: bookInAssignees
      }: {}),
      editor : {
        type: value.type === "textarea" 
        ? Type.TEXTAREA 
        : value.type === "checkbox" || value.type === "select" 
        ? Type.SELECT 
        : value.type === 'date' 
        ? Type.DATE 
        : value.type === 'number' 
        ? Type.NUMBER : Type.TEXT,
        rows: value.type === "textarea" ? 3 : undefined,
        options: key === 'bookInAssignedTo' ? availableBookInAssignees : key === 'triageAssignedTo' ? availableAssigneesOptions(triages) : value.options
      },
      headerStyle: () => ({ width: value.width+'px', minWidth: '100px' }),
      ...(value.type === 'date' ? 
        { editorRenderer: (editorProps, value) => <DateEditor { ...editorProps } value={ value } /> } 
        : {}),
      formatter: (cell, row) => toolTipFormatter(cell, row, value),
      sort:  value.label === "Days Open",
      ...(value.label === "Days Open" ? {
        sortValue: (cell, row) => {
          return getDaysOpen(row);
        },
      } : {}),
    })),
    {
      dataField: 'bookInWorkStatus', 
      text: 'Work Status', 
      editable: true,
      editor: {
        type: Type.SELECT,
        options: [
            { value: 'Assigned', label: 'Assigned' },
            { value: 'In Progress', label: 'In Progress' },
            { value: 'Completed', label: 'Completed' }
          ]
      },
      headerStyle: () => ({ width: '100px', minWidth: '100px' })
    }
  ],[labelEntries, isAdminOrManager, bookInAssignees, availableBookInAssignees, triages]);

  const handleDelete = async() => {
    if(!selectedXmlCases?.length) return;
    await deleteCases(selectedXmlCases);
    const deletedCases = new Set(selectedXmlCases)
    setXml_nonXmlData((prev) => prev.filter(item => !deletedCases.has(item.id)));
    setSelectedXmlCases([]);
  };

  const handleSubmitBokInCase = async(formData)=>{
    const bookInType = tab === 'all' ? null : tab;
    const res = await postBookInCase(formData, currentClientId, bookInType, [], hasIntake_Review_Feature ? 'Intake and Assessment' : 'BookIn');
    
    if(res){
      const appendData = [res]
      setXml_nonXmlData(prev => [...prev, ...appendData]);
      toast.success('Data saved successfully!')
      return true
    }else{
      toast.error('Failed to save the data');
      return false;
    }
  }

  const updateBookInAssignee = async(assignee) => {
    if(!assignee){
      return;
    }
    const updatedData = xml_nonXmlData.filter(item => selectedXmlCases.includes(item.id))
    .map(item => ({ ...item, bookInAssignedTo: assignee, bookInAssignedDate: formattedIST(), bookInWorkStatus: 'Assigned' }));
    try {
      await updateCase(updatedData);
      setXml_nonXmlData(prev => {
      const map = new Map(prev.map(item => [item.id, item]));

      updatedData.forEach(item => {
        map.set(item.id, item);
      });

      return Array.from(map.values());
    });
      setSelectedXmlCases([]);
      handleModal('assign');
      toast.success("Assignee updated successfully.");
    } catch (error) {
      console.error('Error updating cases:', error);
    }
  }

  const setDataForView = useCallback((updater) => {
    if (!showUserCasesOnly) {
      setXml_nonXmlData(updater);
      return;
    }
    setXml_nonXmlData((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      return Array.isArray(next) ? next.filter((item) => !item.bookInCompletedAt) : next;
    });
  }, [showUserCasesOnly]);

  const handleTableChange = async (type, {filters, sortField,sortOrder, page, sizePerPage }) => {
    setFilterSelected(filters)
    if(isClearingFiltersRef.current){
      return;
    }
    if(showUserCasesOnly){
      filters = { ...filters, 
          bookInAssignedTo: {
            caseSensitive: false,
            comparator: "=",
            filterType: "SELECT",
            filterVal : loggedUserName
            }
          };
    }
    const status = hasIntake_Review_Feature ? 'Intake and Assessment' : 'BookIn';
    const bookInType = tab === 'all' ? null : tab;
    try {
      const res = await fetchFilteredCases(filters, page, sizePerPage, sortField,
        sortOrder, currentClientId, status, false, bookInType, showUserCasesOnly ? loggedUserName : null);
      if (res?.error) return;
      const updatedData = res.data;
      setPage(res.page);
      setSizePerPage(res.pageSize);
      setTotalSize(res.total);
      setXml_nonXmlData(updatedData);
    } catch (error) {
      console.error("Error applying table changes:", error);
    }
  };

  const exportTitle = tab === 'all'
    ? 'Export Intake & Assessment cases'
    : 'Export ' + tab?.toUpperCase() + ' cases';

  const exportLabel = `Select date range of ${
    hasIntake_Review_Feature ? 'OMLS Email Received Date' : tab === 'non-xml' ? ' BookIn Receipt' : 'BookIn Received Date'
  }:`;

  
  const exportMode = tab === 'all' ? 'bookInAll' : tab;

  return (
    <div>
      <Suspense fallback={<Skeleton />}>
        <PageTitle title={tab}
        handleModal={handleModal}
        selectedCases={selectedXmlCases}
        onDelete={handleDelete}
        hideFilters={hideFilters}
        setHideFilters={setHideFilters}
        clearFilters={clearFilters}
        />
        { loading ? <Skeleton /> :
          <AgGridTrackTable cols={columns}
          data={xml_nonXmlData} 
          setSelectedCaseIds={setSelectedXmlCases}
          selectedCaseIds={selectedXmlCases} 
          setData={setDataForView}
          hideFilters={hideFilters}
          onTableChange={handleTableChange}
          page={page}
          sizePerPage={sizePerPage}
          totalCount={totalSize}
          registerFilter={registerFilter}
          clearFilters={clearFilters}
          filterClearVersion={filterClearVersion}
          filterRegistryRef={filterRegistryRef}
          /> 
        }
        <ImportModal show={modals.import}
          onClose={() => handleModal('import')}
          title={tab === 'all' ? "Import Intake file" : "Import XML file (Intake)"}
          onFileChange={handleImportFile}
        />
        <ImportSummaryModal
          show={showImportSummary}
          summary={importSummary}
          onClose={() => setShowImportSummary(false)}
        />
        <AddCaseModal show={modals.add}
        onClose={() => handleModal('add')} 
        labels={labels} tab={tab} 
        onSubmit={handleSubmitBokInCase}
        assignees={availableBookInAssignees} /> 
        <AssignmentEditModal show={modals.assign} 
          onClose={() => handleModal('assign')}
          assignees={availableBookInAssignees}
          onSubmit={updateBookInAssignee}
        />

        
        <ExportModal 
          show={modals.export}
          handleClose={() => handleModal('export')} 
          title={exportTitle}
          label={exportLabel}
          tab={exportMode}
          filterSelected={filterSelected}
          bookInAssignedTo={showUserCasesOnly ? loggedUserName : null}
          columns={columns}
        />
      </Suspense>
    </div>
  )
}

export default XmlNonXmlTab;
