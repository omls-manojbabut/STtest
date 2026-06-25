import React, { useEffect, useState } from 'react';
import { Button, Modal, Table } from 'react-bootstrap';
import { toast } from 'react-toastify';
import { useNavigate } from 'react-router-dom';
import { fetchImportLogById } from '../services/API';

const statusClass = (status) => {
  const n = status?.toLowerCase();
  if (n === "imported" || n === "success") return "success";
  if (n === "duplicate") return "info";
  if (n === "rejected" || n === "failed" || n === "no records imported" || n === "no valid records found") return "danger";
  if (n === "skipped" || n === "partial success") return "warning";
  return "secondary";
};

const severityClass = (severity) => {
  if (severity === "Critical") return "danger";
  if (severity === "Warning") return "warning";
  if (severity === "Info") return "info";
  return "secondary";
};

const exportErrorReport = (details, fileName) => {
  const errorRows = details.filter(d => (d.importResult || d.status) !== "Imported");
  if (!errorRows.length) { toast.info("No errors to export."); return; }
  const headers = [
    "Row #", "Import Result", "Error Category", "Severity", "Column Name", "Current Value",
    "Expected Value", "Reason", "Correction Required", "Receipt Number",
    "Safety Report ID", "Case Number", "Workflow Activity", "File Status", "Error Message"
  ];
  const rows = errorRows.map(d => [
    d.rowNumber ?? "",
    d.importResult || d.status || "",
    d.errorCategory || "",
    d.errorSeverity || "",
    d.columnName || "",
    d.currentValue || "",
    d.expectedValue || "",
    d.reason || "",
    d.correctionRequired || "",
    d.receiptNumber || d.uniqueReference || "",
    d.safetyReportId || "",
    d.caseNumber || "",
    d.workflowActivity || "",
    d.fileStatus || "",
    d.errorMessage || ""
  ]);
  const csv = [headers, ...rows]
    .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `import-errors-${(fileName || "report").replace(/\.[^.]+$/, "")}.csv`;
  a.click();
  URL.revokeObjectURL(url);
};

const StatCard = ({ label, value, variant }) => (
  <div
    className={`border border-${variant} rounded text-center p-2`}
    style={{ minWidth: "82px" }}
  >
    <div className={`fw-bold fs-5 text-${variant}`}>{value}</div>
    <div className="text-muted" style={{ fontSize: "0.72rem" }}>{label}</div>
  </div>
);

const ImportSummaryModal = ({ show, onClose, summary }) => {
  const navigate = useNavigate();
  const [details, setDetails] = useState([]);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const hasErrors = summary && (
    Number(summary.skippedRecords || 0) > 0 ||
    Number(summary.failedRecords || 0) > 0 ||
    Number(summary.duplicateRecords || 0) > 0
  );

  useEffect(() => {
    if (!show || !summary?.id || !hasErrors) {
      setDetails([]);
      return;
    }
    setLoadingDetails(true);
    fetchImportLogById(summary.id)
      .then(data => setDetails(data?.details || []))
      .catch(() => setDetails([]))
      .finally(() => setLoadingDetails(false));
  }, [show, summary?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!summary) return null;

  const isRejected = summary.importStatus === "Rejected";
  const errorDetails = details.filter(d => (d.importResult || d.status) !== "Imported");
  const assignmentSummary = summary.assignmentSummary || [];
  const errorGroupSummary = summary.errorGroupSummary || [];

  const stats = [
    { label: "Total", value: summary.totalRecordsInFile ?? 0, variant: "secondary" },
    { label: "Valid Rows", value: summary.validRowsProcessed ?? summary.totalRecordsInFile ?? 0, variant: "info" },
    { label: "Imported", value: summary.importedRecords ?? 0, variant: "success" },
    { label: "Updated", value: summary.updatedRecords ?? 0, variant: "primary" },
    { label: "Assigned", value: summary.assignedRecords ?? 0, variant: "success" },
    { label: "Skipped", value: summary.skippedRecords ?? 0, variant: "warning" },
    { label: "Duplicate", value: summary.duplicateRecords ?? 0, variant: "info" },
    { label: "Failed", value: summary.failedRecords ?? 0, variant: "danger" }
  ];

  return (
    <Modal show={show} onHide={onClose} size="xl" centered>
      <Modal.Header closeButton>
        <Modal.Title>
          <span className={`badge bg-${statusClass(summary.importStatus)} me-2`}>
            {summary.importStatus || "Import completed"}
          </span>
          Import Summary
        </Modal.Title>
      </Modal.Header>

      <Modal.Body>

        {/* Section A — Import Summary */}
        <div className="mb-3">
          <p className="text-muted small mb-2">
            <strong>File:</strong> {summary.fileName || summary.sourceName || "—"} &nbsp;|&nbsp;
            <strong>Type:</strong> {summary.importType || "—"} &nbsp;|&nbsp;
            <strong>Source:</strong> {summary.pageSource || summary.sourceName || "—"} &nbsp;|&nbsp;
            <strong>By:</strong> {summary.importedBy || "—"} &nbsp;|&nbsp;
            <strong>At:</strong> {summary.importedAt ? new Date(summary.importedAt).toLocaleString() : "—"}
            {Number(summary.blankRowsSkipped || 0) > 0 && (
              <span className="text-muted"> &nbsp;|&nbsp; <strong>{summary.blankRowsSkipped}</strong> blank row(s) excluded</span>
            )}
          </p>
          <div className="d-flex flex-wrap gap-2">
            {stats.map(s => <StatCard key={s.label} {...s} />)}
          </div>
        </div>

        {isRejected && (
          <div className="alert alert-danger mb-3">
            <h6 className="alert-heading mb-2">File Rejected — Not Processed</h6>
            <p className="mb-2 small">{summary.remarks || summary.errorSummary || "This file was rejected before any rows were processed."}</p>
            <hr className="my-2" />
            <p className="mb-0 small"><strong>No cases were imported.</strong> Correct the issue above and upload the file again.</p>
          </div>
        )}

        {!isRejected && summary.errorSummary && (
          <div className="alert alert-warning py-2 mb-3 small">{summary.errorSummary}</div>
        )}

        {/* Section B — Assignment Summary */}
        {assignmentSummary.length > 0 && (
          <div className="mb-3">
            <h6 className="text-success mb-2">Assignment Summary</h6>
            <Table bordered size="sm" responsive className="mb-0">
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

        {/* Section C — Error Summary */}
        {(hasErrors || errorGroupSummary.length > 0) && (
          <div className="mb-3">
            <h6 className="text-danger mb-2">Error Summary</h6>
            {errorGroupSummary.length > 0 ? (
              <Table bordered size="sm" responsive className="mb-0">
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
                      <td className="text-muted small">{(e.affectedRows || []).join(", ") || "—"}</td>
                      <td className="text-danger small">{e.correctionRequired || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <p className="text-muted small mb-0">
                Error details will be available once the full audit loads.
              </p>
            )}
          </div>
        )}

        {/* Section D — Row-level Error Report */}
        {hasErrors && (
          <>
            <div className="d-flex align-items-center justify-content-between mb-2">
              <h6 className="mb-0 text-danger">Row-Level Error Report</h6>
              {errorDetails.length > 0 && (
                <Button
                  size="sm"
                  variant="outline-success"
                  onClick={() => exportErrorReport(errorDetails, summary.fileName)}
                >
                  Export CSV
                </Button>
              )}
            </div>
            <p className="text-muted small mb-2">
              Rows that were not imported. Correct these in your file and import again.
            </p>
            {loadingDetails ? (
              <div className="text-center text-muted py-3">Loading row-level details...</div>
            ) : errorDetails.length > 0 ? (
              <div style={{ maxHeight: "260px", overflowY: "auto" }}>
                <Table striped bordered hover responsive size="sm" className="mb-0">
                  <thead className="table-danger">
                    <tr>
                      <th>Row #</th>
                      <th>Result</th>
                      <th>Column</th>
                      <th>Received Value</th>
                      <th>Reason</th>
                      <th>Correction Required</th>
                      <th>Receipt #</th>
                      <th>Safety Report ID</th>
                    </tr>
                  </thead>
                  <tbody>
                    {errorDetails.map((d, i) => (
                      <tr key={d.id || i}>
                        <td>{d.rowNumber ?? "—"}</td>
                        <td>
                          <span className={`badge bg-${statusClass(d.importResult || d.status)}`}>
                            {d.importResult || d.status}
                          </span>
                        </td>
                        <td>{d.columnName || "—"}</td>
                        <td>{d.currentValue || "—"}</td>
                        <td>{d.reason || "—"}</td>
                        <td className="text-danger fw-semibold">{d.correctionRequired || "—"}</td>
                        <td>{d.receiptNumber || d.uniqueReference || "—"}</td>
                        <td>{d.safetyReportId || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            ) : (
              <div className="alert alert-warning mb-0">
                Row-level details could not be loaded. Use <strong>View Full Details</strong> for the complete audit report.
              </div>
            )}
          </>
        )}

        {!hasErrors && !isRejected && assignmentSummary.length === 0 && (
          <div className="alert alert-success mb-0">
            All records were imported successfully. No errors to report.
          </div>
        )}

      </Modal.Body>

      <Modal.Footer>
        {summary.id && (
          <Button
            variant="outline-primary"
            onClick={() => { onClose(); navigate(`/import-logs/${summary.id}`); }}
          >
            View Full Details
          </Button>
        )}
        <Button variant="primary" onClick={onClose}>Close</Button>
      </Modal.Footer>
    </Modal>
  );
};

export default ImportSummaryModal;
