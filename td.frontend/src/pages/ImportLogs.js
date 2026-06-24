import React, { useCallback, useEffect, useState } from 'react';
import { Button, Table } from 'react-bootstrap';
import { useNavigate, useParams } from 'react-router-dom';
import ImportLogRowsGrid from '../components/ImportLogRowsGrid';
import Skeleton from '../components/Skeleton';
import { fetchImportLogById, fetchImportLogs, getImportLogExportUrl } from '../services/API';
import { useGlobalData } from '../services/GlobalContext';

const formatDate = (value) => value ? new Date(value).toLocaleString() : "";

const statusClass = (status) => {
  const normalized = status?.toLowerCase();
  if (normalized === "success" || normalized === "imported") return "success";
  if (normalized === "partial success" || normalized === "skipped") return "warning";
  if (normalized === "rejected" || normalized === "failed" || normalized === "no records imported" || normalized === "no valid records found") return "danger";
  if (normalized === "duplicate") return "info";
  return "secondary";
};

const severityClass = (severity) => {
  if (severity === "Critical") return "danger";
  if (severity === "Warning") return "warning";
  if (severity === "Info") return "info";
  return "secondary";
};

const formatAffectedRows = (rows = []) => {
  if (!rows.length) return "—";
  const preview = rows.slice(0, 5).join(", ");
  return rows.length > 5 ? `${preview} +${(rows.length - 5).toLocaleString()} more` : preview;
};

const ImportLogs = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { currentClientId } = useGlobalData();
  const [logs, setLogs] = useState([]);
  const [selectedLog, setSelectedLog] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadLogs = useCallback(async () => {
    if (!currentClientId) return;
    setLoading(true);
    try {
      const data = await fetchImportLogs(currentClientId);
      setLogs(data || []);
    } catch (error) {
      console.error("Error loading import logs:", error);
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, [currentClientId]);

  const loadLog = useCallback(async () => {
    if (!id) { setSelectedLog(null); return; }
    setLoading(true);
    try {
      const data = await fetchImportLogById(id);
      setSelectedLog(data);
    } catch (error) {
      console.error("Error loading import log detail:", error);
      setSelectedLog(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) { loadLog(); } else { loadLogs(); }
  }, [id, loadLog, loadLogs]);

  if (loading) return <Skeleton />;

  if (id) {
    const assignmentSummary = selectedLog?.assignmentSummary || [];
    const errorGroupSummary = selectedLog?.errorGroupSummary || [];
    const hasRows = (selectedLog?.totalRecordsInFile || 0) > 0;

    return (
      <div className="page-shell">
        <div className="page-toolbar case-toolbar">
          <Button variant="light" onClick={() => navigate("/import-logs")}>Back</Button>
          <h5 className="mb-0">Import Log Details</h5>
          {hasRows && (
            <a
              className="btn btn-outline-success btn-sm ms-auto"
              href={getImportLogExportUrl(id)}
              download
            >
              Export Error Report (CSV)
            </a>
          )}
        </div>

        {selectedLog ? (
          <>
            {/* Summary header */}
            <Table bordered responsive size="sm" className="mb-3">
              <tbody>
                <tr><th>Imported At</th><td>{formatDate(selectedLog.importedAt)}</td><th>File Name</th><td>{selectedLog.fileName || selectedLog.sourceName}</td></tr>
                <tr><th>Import Type</th><td>{selectedLog.importType}</td><th>Status</th><td><span className={`badge bg-${statusClass(selectedLog.importStatus)}`}>{selectedLog.importStatus}</span></td></tr>
                <tr><th>Total Records</th><td>{selectedLog.totalRecordsInFile}</td><th>Valid Rows</th><td>{selectedLog.validRowsProcessed ?? selectedLog.totalRecordsInFile}</td></tr>
                <tr><th>Imported</th><td>{selectedLog.importedRecords}</td><th>Updated</th><td>{selectedLog.updatedRecords ?? 0}</td></tr>
                <tr><th>Assigned</th><td>{selectedLog.assignedRecords}</td><th>Blank Rows Skipped</th><td>{selectedLog.blankRowsSkipped ?? 0}</td></tr>
                <tr><th>Skipped</th><td>{selectedLog.skippedRecords}</td><th>Duplicate</th><td>{selectedLog.duplicateRecords}</td></tr>
                <tr><th>Failed</th><td>{selectedLog.failedRecords}</td><th>Imported By</th><td>{selectedLog.importedBy}</td></tr>
              </tbody>
            </Table>

            {/* Assignment Summary */}
            {assignmentSummary.length > 0 && (
              <div className="mb-3">
                <h6 className="text-success">Assignment Summary</h6>
                <Table bordered size="sm" responsive>
                  <thead className="table-success">
                    <tr>
                      <th>Employee</th>
                      <th>Workflow</th>
                      <th className="text-center">Cases Assigned</th>
                    </tr>
                  </thead>
                  <tbody>
                    {assignmentSummary.map((a, i) => (
                      <tr key={i}>
                        <td>{a.assignedTo}</td>
                        <td>{a.assignedWorkflow || "—"}</td>
                        <td className="text-center fw-bold">{a.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            )}

            {/* Error Group Summary */}
            {errorGroupSummary.length > 0 && (
              <div className="mb-3">
                <h6 className="text-danger">Error Summary</h6>
                <Table bordered size="sm" responsive>
                  <thead className="table-danger">
                    <tr>
                      <th>Category</th>
                      <th>Severity</th>
                      <th>Column</th>
                      <th className="text-center">Count</th>
                      <th>Affected Rows</th>
                      <th>Correction Required</th>
                    </tr>
                  </thead>
                  <tbody>
                    {errorGroupSummary.map((e, i) => (
                      <tr key={i}>
                        <td>
                          <span className={`badge bg-${severityClass(e.errorSeverity)}`}>
                            {e.errorCategory || "—"}
                          </span>
                        </td>
                        <td>{e.errorSeverity || "—"}</td>
                        <td>{e.columnName || "—"}</td>
                        <td className="text-center fw-bold">{e.count}</td>
                        <td className="text-muted small">{formatAffectedRows(e.affectedRows)}</td>
                        <td className="text-danger small">{e.correctionRequired || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            )}

            {/* Row-level detail grid — paginated, server-side */}
            <h6 className="mb-2">Audit Report — Row Detail</h6>
            <ImportLogRowsGrid importLogId={id} />
          </>
        ) : (
          <div className="alert alert-warning">Import log not found.</div>
        )}
      </div>
    );
  }

  return (
    <div className="page-shell">
      <div className="page-toolbar case-toolbar">
        <h5 className="mb-0">Import Logs</h5>
      </div>
      <Table striped bordered hover responsive size="sm">
        <thead>
          <tr>
            <th>Imported At</th>
            <th>File Name</th>
            <th>Import Type</th>
            <th>Source</th>
            <th>Project/Client</th>
            <th>Total</th>
            <th>Imported</th>
            <th>Skipped</th>
            <th>Failed</th>
            <th>Status</th>
            <th>Imported By</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {logs.map((log) => (
            <tr key={log.id} onClick={() => navigate(`/import-logs/${log.id}`)} style={{ cursor: "pointer" }}>
              <td>{formatDate(log.importedAt)}</td>
              <td>{log.fileName}</td>
              <td>{log.importType}</td>
              <td>{log.pageSource || log.sourceName}</td>
              <td>{log.client?.name || log.clientId || log.projectId}</td>
              <td>{log.totalRecordsInFile}</td>
              <td>{log.importedRecords}</td>
              <td>{log.skippedRecords}</td>
              <td>{log.failedRecords}</td>
              <td><span className={`badge bg-${statusClass(log.importStatus)}`}>{log.importStatus}</span></td>
              <td>{log.importedBy}</td>
              <td>
                <Button size="sm" variant="outline-primary" onClick={(e) => {
                  e.stopPropagation();
                  navigate(`/import-logs/${log.id}`);
                }}>
                  View
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    </div>
  );
};

export default ImportLogs;
