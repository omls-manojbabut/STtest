import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Table } from 'react-bootstrap';
import { listExportJobs, getExportDownloadUrl } from '../services/API';
import { useGlobalData } from '../services/GlobalContext';
import Skeleton from '../components/Skeleton';

const POLL_INTERVAL_MS = 5000;

const formatDate = (value) => value ? new Date(value).toLocaleString() : '—';

const relativeTime = (value) => {
  if (!value) return '';
  const diffMs = Date.now() - new Date(value).getTime();
  const diffS = Math.floor(diffMs / 1000);
  if (diffS < 60) return 'just now';
  const diffM = Math.floor(diffS / 60);
  if (diffM < 60) return `${diffM}m ago`;
  const diffH = Math.floor(diffM / 60);
  if (diffH < 24) return `${diffH}h ago`;
  return `${Math.floor(diffH / 24)}d ago`;
};

const elapsedSince = (value) => {
  if (!value) return '';
  const diffS = Math.floor((Date.now() - new Date(value).getTime()) / 1000);
  return `~${diffS}s elapsed`;
};

const statusBadge = (status) => {
  const map = {
    pending: 'warning',
    processing: 'info',
    completed: 'success',
    failed: 'danger'
  };
  return <span className={`badge bg-${map[status] || 'secondary'}`}>{status}</span>;
};

const ExportLogs = () => {
  const { loggedUserName, currentClientId, isAdminOrManager } = useGlobalData();
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  // tick increments every 5s while in-flight jobs exist, forcing elapsed-time recompute
  const [tick, setTick] = useState(0);
  const timerRef = useRef(null);
  const activeRef = useRef(true);

  const fetchJobs = useCallback(async () => {
    if (!currentClientId || !loggedUserName) return [];
    const data = await listExportJobs({
      requestedBy: loggedUserName,
      projectId: currentClientId,
      isAdminOrManager
    });
    return data.data || [];
  }, [currentClientId, loggedUserName, isAdminOrManager]);

  const scheduleNextPoll = useCallback((jobList) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    const hasInFlight = jobList.some(j => j.status === 'pending' || j.status === 'processing');
    if (!hasInFlight || !activeRef.current) return;
    timerRef.current = setTimeout(async () => {
      if (!activeRef.current) return;
      try {
        const updated = await fetchJobs();
        if (activeRef.current) {
          setJobs(updated);
          setTick(t => t + 1);
          scheduleNextPoll(updated);
        }
      } catch (_) {}
    }, POLL_INTERVAL_MS);
  }, [fetchJobs]);

  useEffect(() => {
    activeRef.current = true;
    if (!currentClientId || !loggedUserName) return;
    setLoading(true);
    setLoadError(false);
    fetchJobs()
      .then(initial => {
        if (!activeRef.current) return;
        setJobs(initial);
        setTick(t => t + 1);
        scheduleNextPoll(initial);
      })
      .catch(() => {
        if (activeRef.current) setLoadError(true);
      })
      .finally(() => {
        if (activeRef.current) setLoading(false);
      });

    return () => {
      activeRef.current = false;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [fetchJobs, scheduleNextPoll, currentClientId, loggedUserName]);

  // tick drives elapsed-time recompute via setTick in the polling loop
  // eslint-disable-next-line no-unused-vars
  void tick;

  const renderResult = (job) => {
    if (job.status === 'completed') {
      const rowLabel = job.rowCount != null ? job.rowCount.toLocaleString() + ' rows' : '';
      const durLabel = job.durationMs != null ? ` · ~${Math.round(job.durationMs / 1000)}s` : '';
      return <span className="text-success">{rowLabel}{durLabel}</span>;
    }
    if (job.status === 'pending' || job.status === 'processing') {
      return <span className="text-muted">{elapsedSince(job.createdAt)}</span>;
    }
    if (job.status === 'failed') {
      const msg = job.errorMessage || 'Unknown error';
      return <span className="text-danger" title={msg}>{msg.slice(0, 60)}{msg.length > 60 ? '…' : ''}</span>;
    }
    return null;
  };

  const renderAction = (job) => {
    if (job.status !== 'completed') return null;
    const url = getExportDownloadUrl(job.id, loggedUserName);
    return (
      <a href={url} className="btn btn-outline-success btn-sm" download>
        Download CSV
      </a>
    );
  };

  if (loading) return <Skeleton />;

  return (
    <div className="page-shell">
      <div className="page-toolbar case-toolbar">
        <h5 className="mb-0">Export Logs</h5>
      </div>
      {loadError ? (
        <div className="alert alert-danger d-flex align-items-center justify-content-between mt-3" role="alert">
          <span>Could not load export logs. Please try again.</span>
          <button
            className="btn btn-sm btn-outline-danger ms-3"
            onClick={() => {
              setLoadError(false);
              setLoading(true);
              fetchJobs()
                .then(data => { setJobs(data); scheduleNextPoll(data); })
                .catch(() => setLoadError(true))
                .finally(() => setLoading(false));
            }}
          >
            Try again
          </button>
        </div>
      ) : (
        <Table striped bordered hover responsive size="sm">
          <thead>
            <tr>
              <th>Type</th>
              {isAdminOrManager && <th>Requested By</th>}
              <th>Requested At</th>
              <th>Status</th>
              <th>Result</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {jobs.length === 0 ? (
              <tr>
                <td colSpan={isAdminOrManager ? 6 : 5} className="text-center text-muted py-4">
                  No export jobs found.
                </td>
              </tr>
            ) : jobs.map(job => (
              <tr key={job.id}>
                <td>{job.exportType}</td>
                {isAdminOrManager && <td>{job.requestedBy || '—'}</td>}
                <td title={formatDate(job.createdAt)}>
                  {relativeTime(job.createdAt)}
                  <span className="text-muted ms-2 small">{formatDate(job.createdAt)}</span>
                </td>
                <td>{statusBadge(job.status)}</td>
                <td>{renderResult(job)}</td>
                <td>{renderAction(job)}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
};

export default ExportLogs;
