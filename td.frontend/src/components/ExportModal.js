import { useState } from 'react'
import { Button, Modal } from 'react-bootstrap'
import { toast } from 'react-toastify';
import { fetchAllAssignedCases, fetchFilteredCases } from '../services/API';
import { useGlobalData } from '../services/GlobalContext';
import { exportToCSV } from '../Utility';

const ExportModal = ({show, handleClose, title, label, tab, assignedToField, columns, filterSelected, onExport, bookInAssignedTo}) => {
  const { loggedUserName, currentClientId, hasBookInFeature, hasTriageFeature } = useGlobalData();
  const [date, setDate] = useState();
  const [errMssg,setErrMssg] = useState('')
  const [dateRange, setDateRange] = useState({ from: '', to: '' });
  const [loadingExport, setLoadingExport] = useState(false);
  const isBookInExport = tab === 'bookInAll' || (tab && tab.includes('xml'));
  const bookInType = tab === 'bookInAll' ? null : tab;
  

  const handleExportWithFilters = async() => {
    setLoadingExport(true);
    setErrMssg('')
    try {
      const res = await fetchFilteredCases(filterSelected, null, null, null, null, currentClientId, null, true, bookInType, bookInAssignedTo);
      if(res?.data?.length){
        const excludedColumns = ['deStatus', 'qrStatus', 'mrStatus', 'bookInWorkStatus', 'reportingStatus', 'frd'];
        if(tab !== 'non-xml'){
          excludedColumns.push('id')
        }
        let keys = columns?.filter(col => !excludedColumns.includes(col.dataField))
        exportToCSV(res.data, `${tab.toUpperCase()}_intake_cases_${new Date().toISOString().slice(0, 10)}.csv`, tab, keys);
      }else{
        toast.warn('No data found for the applied filters!')
      }  
    } catch (error) {
      console.error("Error fetching filtered cases:", error);
      setErrMssg('Error fetching data')
    }finally{
      setLoadingExport(false)
    }
  }

  const handleExport = async() => {
    if(onExport){
      onExport(dateRange);
      return;
    }
    setLoadingExport(true);
    setErrMssg('')
    if(isBookInExport){// for non-xml, xml, and all
      if(!dateRange.from){
        setErrMssg('No date range selected') 
        setLoadingExport(false)
        return
      }
      const fieldToFetch = tab === 'xml' || (hasBookInFeature && hasTriageFeature) ? 'bookInReceivedDate' : 'bookInReceiptDate'
      const filters = {
        [fieldToFetch]: {
          caseSensitive: false,
          comparator: "LIKE",
          filterType: "DATE",
          filterVal : {
            comparator: '=',
            date : dateRange
          }
        }
      }
      try {
        const res = await fetchFilteredCases(filters, null, null, null, null, currentClientId, null, true, bookInType, bookInAssignedTo);
        const excludedColumns = ['deStatus', 'qrStatus', 'mrStatus', 'bookInWorkStatus', 'reportingStatus', 'frd'];
         if(tab !== 'non-xml'){
          excludedColumns.push('id')
        }
        let keys = columns?.filter(col => !excludedColumns.includes(col.dataField))
        if(res?.data?.length){
          exportToCSV(res.data, `${tab.toUpperCase()}_intake_cases_${new Date().toISOString().slice(0, 10)}.csv`, tab, keys);
        }else{
          setErrMssg('No data found for the selected date range!')
        } 
      } catch (error) {
        console.error("Error fetching data:", error);
        setErrMssg('Error fetching data')
      }finally{        
        setLoadingExport(false);
      }
      return;
    }

    if(!date) {// for my cases and sop-triage export
      setErrMssg('Please select a date to export.')
      setLoadingExport(false)
      return;
    }
    const today = new Date()
    const selectedDate = new Date(date)
    if(selectedDate > today){
      setErrMssg('Selected date cannot be in the future.'); 
    }else{
      let dataToDownload = [];
      let keys = columns && columns.length ? columns : [];
      let fileName = `Export-${new Date().toISOString().slice(0, 10)}.csv`;
      if(tab === 'myCases'){
        let myCases = await fetchAllAssignedCases(currentClientId, assignedToField, loggedUserName);
        if(myCases && myCases.length){
          dataToDownload = myCases.filter(myCase => {
            let completedAt = '';
            if(assignedToField === 'de'){
              completedAt = myCase.completedDateDE;
            } else if(assignedToField === 'qr'){
              completedAt = myCase.completedDateQR;
            } else if(assignedToField === 'mr'){
              completedAt = myCase.completedDateMr;
            } else if(assignedToField === 'reportingAssignedTo'){
              completedAt = myCase.reportingCompletedAt;
            }
            return completedAt ? new Date(completedAt)?.toDateString() === selectedDate.toDateString() : false;
          });
        }
        const excludedColumns = ['id', 'deStatus', 'qrStatus', 'mrStatus', 'reportingStatus'];
        if(!hasBookInFeature){
          excludedColumns.push('DEComment', 'QRComment', 'MRComment', 'reportingComment');
        }
        keys = columns?.filter(col => !excludedColumns.includes(col.dataField))
        fileName = `My_Cases_${new Date().toISOString().slice(0, 10)}.csv`;
      }

      if(tab === 'sop-triage'){
        let triageCases = await fetchAllAssignedCases(currentClientId, 'triageAssignedTo', assignedToField ? loggedUserName : '');
        if(triageCases && triageCases.length){
          dataToDownload = triageCases.filter(triageCase => {
            if(!triageCase.triageCompletedAt)return false;
            const triageCompletedAt = new Date(triageCase.triageCompletedAt)
            return triageCompletedAt.toDateString() === selectedDate.toDateString();
          })
        }
        fileName = `PV_SOP0007_Annexure-03 Case Triage Tracker-${new Date().toISOString().slice(0, 10)}.csv`;
      }

      if(dataToDownload && dataToDownload.length){
          exportToCSV(dataToDownload, fileName, tab, keys);
          setErrMssg('');
          setDate('')
          onClose()
        }else{
          setErrMssg('No data found for the selected date.');
        }
    }
    setLoadingExport(false)
  }
  const onClose = () => {
    setDate('')
    setErrMssg('')
    setLoadingExport(false);
    setDateRange({ from: '', to: '' })
    handleClose();

  }
  const handleDateChange = (e) => {
    const { name, value } = e.target;

    setDateRange((prev) => ({ ...prev, [name]: value }));
  };
  return (
    <Modal show={show} onHide={onClose} backdrop="static">
      <Modal.Header closeButton>
        <Modal.Title>{title}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <div className="mb-3">
          <label htmlFor="excelFile" className="form-label">{label}</label>
          {
            isBookInExport || (title.includes('Client')) ?
          <div className='d-flex justify-content-start align-items-center'>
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
          <span className='m-3'>to</span>
          <input
            type="date"
            className="form-control"
            name="to"
            value={dateRange.to}
            onChange={handleDateChange}
            style={{ maxWidth: 160 }}
            placeholder="To"
          />
        </div> :
          <input
            type="date"
            className="form-control"
            value={date || ''}
            onChange={(e) => {
              setDate(e.target.value)
            }}
          />
        }
        </div>
        {errMssg && (
          <div className={"alert alert-danger"} role="alert">
            {errMssg}
          </div>
        )}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
        {
          isBookInExport ?
        <Button variant="info" onClick={handleExportWithFilters} disabled={loadingExport}>
          Export of Applied filters
        </Button> : null}
        <Button variant="primary" title={isBookInExport ? 'Export of selected date range': ''}
         disabled={loadingExport}
         onClick={handleExport}>
          Export
        </Button>
      </Modal.Footer>
    </Modal>
  )
}

export default ExportModal