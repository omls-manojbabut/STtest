import { useEffect, useRef, useState } from 'react'
import { Button, Modal, Spinner } from 'react-bootstrap'
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { fetchAllAssignedCases, fetchFilteredCases, createExportJob, getExportJobStatus, getExportDownloadUrl } from '../services/API';
import { useGlobalData } from '../services/GlobalContext';
import { exportToCSV } from '../Utility';
import '../styles/ExportModal.css';

const POLL_INTERVAL_MS = 3000;

const ExportModal = ({show, handleClose, title, label, tab, assignedToField, columns, filterSelected, onExport, bookInAssignedTo, isOpenExport}) => {
  const navigate = useNavigate();
  const { loggedUserName, currentClientId, hasBookInFeature, hasTriageFeature } = useGlobalData();
  const [date, setDate] = useState();
  const [errMssg,setErrMssg] = useState('')
  const [dateRange, setDateRange] = useState({ from: '', to: '' });
  const [loadingExport, setLoadingExport] = useState(false);

  // async export state (allCases tab only)
  const [asyncJob, setAsyncJob] = useState(null); // { jobId, status, rowCount, errorMessage }
  const pollerRef = useRef(null);

  const isBookInExport = tab === 'bookInAll' || (tab && tab.includes('xml'));
  const bookInType = tab === 'bookInAll' ? null : tab;
  const isAllCasesTab = tab === 'allCases';

  const stopPoller = () => {
    if (pollerRef.current) {
      clearInterval(pollerRef.current);
      pollerRef.current = null;
    }
  };

  // Cleanup poller on unmount or when modal closes
  useEffect(() => {
    return () => stopPoller();
  }, []);

  // Reset async state when modal is opened fresh
  useEffect(() => {
    if (show && isAllCasesTab) {
      setAsyncJob(null);
      stopPoller();
      setErrMssg('');
    }
  }, [show, isAllCasesTab]);

  const startPolling = (jobId) => {
    pollerRef.current = setInterval(async () => {
      try {
        const result = await getExportJobStatus(jobId, loggedUserName);
        setAsyncJob(prev => ({ ...prev, status: result.status, rowCount: result.rowCount, errorMessage: result.errorMessage }));
        if (result.status === 'completed' || result.status === 'failed') {
          stopPoller();
        }
      } catch (err) {
        console.error('[ExportModal] Polling error:', err);
      }
    }, POLL_INTERVAL_MS);
  };

  // ── allCases tab: async export ────────────────────────────────────────────
  const handleAllCasesExport = async () => {
    setLoadingExport(true);
    setErrMssg('');
    try {
      const { CV } = await import('../commonVariables/Variables');
      const result = await createExportJob({
        tab: 'allCases',
        rawFilters: filterSelected || {},
        project_id: currentClientId,
        isOpen: isOpenExport !== false,
        isClosed: isOpenExport === false,
        status: isOpenExport !== false ? CV.caseStatus : null,
        requestedBy: loggedUserName
      });
      setAsyncJob({ jobId: result.jobId, status: 'pending' });
      startPolling(result.jobId);
    } catch (err) {
      console.error('[ExportModal] Failed to start export job:', err);
      setErrMssg('Failed to start export. Please try again.');
    } finally {
      setLoadingExport(false);
    }
  };

  const handleRetry = () => {
    setAsyncJob(null);
    stopPoller();
    setErrMssg('');
  };

  // ── existing sync export handlers (unchanged) ─────────────────────────────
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
    if(isBookInExport){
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

    if(!date) {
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
    // Don't stop the poller on close — the job continues server-side
    handleClose();
  }

  const handleDateChange = (e) => {
    const { name, value } = e.target;
    setDateRange((prev) => ({ ...prev, [name]: value }));
  };

  // ── allCases tab: render async progress UI ─────────────────────────────────
  const renderAllCasesBody = () => {
    if (!asyncJob) {
      return (
        <div className="export-modal-body">
          <p className="export-idle-msg">
            Your export will be prepared in the background. Large datasets may take a minute or two.
            Check <strong>Export Logs</strong> at any time to track progress and download when ready.
          </p>
          {errMssg && <div className="alert alert-danger mt-3 mb-0" role="alert">{errMssg}</div>}
        </div>
      );
    }

    if (asyncJob.status === 'pending' || asyncJob.status === 'processing') {
      return (
        <div className="export-modal-body">
          <div className="export-processing">
            <div className="export-pulse-dot" />
            <div className="export-processing-text">
              <strong>Preparing your export…</strong>
              <p>
                You can close this window and keep working — your export will finish in the background.
                Visit <strong>Export Logs</strong> to track progress and download when ready.
              </p>
            </div>
          </div>
        </div>
      );
    }

    if (asyncJob.status === 'completed') {
      const downloadUrl = getExportDownloadUrl(asyncJob.jobId, loggedUserName);
      const rowLabel = asyncJob.rowCount?.toLocaleString() ?? '?';
      return (
        <div className="export-modal-body">
          <div className="export-completed">
            <div className="export-check-icon">✓</div>
            <div className="export-completed-text">
              <strong>Export ready</strong>
              <p className="export-meta">{rowLabel} rows exported</p>
              <a href={downloadUrl} className="btn btn-success btn-sm mt-2" download>
                Download CSV
              </a>
            </div>
          </div>
        </div>
      );
    }

    if (asyncJob.status === 'failed') {
      return (
        <div className="export-modal-body">
          <div className="alert alert-danger export-failed-text mb-0" role="alert">
            Export failed: {asyncJob.errorMessage || 'Unknown error'}
          </div>
        </div>
      );
    }

    return null;
  };

  const renderAllCasesFooter = () => {
    const isIdle = !asyncJob;
    const isInFlight = asyncJob?.status === 'pending' || asyncJob?.status === 'processing';
    const isFailed = asyncJob?.status === 'failed';

    return (
      <>
        <Button variant="secondary" onClick={onClose}>Close</Button>
        {isIdle && (
          <Button variant="primary" onClick={handleAllCasesExport} disabled={loadingExport}>
            {loadingExport ? <><Spinner animation="border" size="sm" className="me-1" />Starting…</> : 'Start Export'}
          </Button>
        )}
        {isInFlight && (
          <Button variant="outline-primary" onClick={() => { onClose(); navigate('/export-logs'); }}>
            View Export Logs
          </Button>
        )}
        {isFailed && (
          <Button variant="warning" onClick={handleRetry}>Try Again</Button>
        )}
      </>
    );
  };

  // ── render ─────────────────────────────────────────────────────────────────
  return (
    <Modal show={show} onHide={onClose} backdrop="static">
      <Modal.Header closeButton>
        <Modal.Title>{title}</Modal.Title>
      </Modal.Header>

      {isAllCasesTab ? (
        <>
          <Modal.Body>{renderAllCasesBody()}</Modal.Body>
          <Modal.Footer>{renderAllCasesFooter()}</Modal.Footer>
        </>
      ) : (
        <>
          <Modal.Body>
            <div className="mb-3">
              <label htmlFor="excelFile" className="form-label">{label}</label>
              {
                isBookInExport || (title.includes('Client')) ?
              <div className='d-flex justify-content-start align-items-center'>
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
        </>
      )}
    </Modal>
  )
}

export default ExportModal
