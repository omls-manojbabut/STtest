import { Op } from "sequelize";
import dB from "../models/index.js";

const ImportLog = dB.importLogs;
const ImportLogDetail = dB.importLogDetails;
const Clients = dB.clients;

export async function findAll(req, res) {
  try {
    const where = {};
    if (req.query.clientId) {
      where.clientId = req.query.clientId;
    }
    if (req.query.projectId) {
      where.projectId = req.query.projectId;
    }

    const logs = await ImportLog.findAll({
      where,
      include: [{ model: Clients, as: "client", required: false }],
      order: [["importedAt", "DESC"]],
      limit: req.query.limit ? parseInt(req.query.limit) : 200
    });

    res.json(logs.map(normalizeLogStatus));
  } catch (error) {
    console.error("Error fetching import logs:", error);
    res.status(500).send(error.message);
  }
}

const computeAssignmentSummary = (details) => {
  const map = {};
  details.forEach(d => {
    const result = d.importResult || d.status;
    const normalized = (result === "Assigned" || result === "Unassigned") ? "Imported" : result;
    if (normalized === "Imported" && d.assignedTo) {
      const key = `${d.assignedTo}||${d.assignedWorkflow || ""}`;
      if (!map[key]) map[key] = { assignedTo: d.assignedTo, assignedWorkflow: d.assignedWorkflow || "", count: 0 };
      map[key].count++;
    }
  });
  return Object.values(map).sort((a, b) => b.count - a.count);
};

const computeErrorGroupSummary = (details) => {
  const sevOrder = { Critical: 0, Warning: 1, Info: 2 };
  const map = {};
  details.forEach(d => {
    const result = d.importResult || d.status;
    const normalized = (result === "Assigned" || result === "Unassigned") ? "Imported" : result;
    if (normalized === "Imported" && !d.errorCategory) return;
    const key = `${d.errorCategory || normalized}||${d.columnName || ""}`;
    if (!map[key]) {
      map[key] = {
        errorCategory: d.errorCategory || normalized,
        errorSeverity: d.errorSeverity || "Critical",
        columnName: d.columnName || null,
        correctionRequired: d.correctionRequired || null,
        count: 0,
        affectedRows: []
      };
    }
    map[key].count++;
    if (d.rowNumber) map[key].affectedRows.push(d.rowNumber);
  });
  return Object.values(map).sort((a, b) =>
    (sevOrder[a.errorSeverity] ?? 3) - (sevOrder[b.errorSeverity] ?? 3) || b.count - a.count
  );
};

export async function findOne(req, res) {
  try {
    const log = await ImportLog.findByPk(req.params.id, {
      include: [
        { model: Clients, as: "client", required: false }
      ]
    });

    if (!log) {
      return res.status(404).json({ message: "Import log not found" });
    }

    const details = await fetchDetailsSafe(req.params.id);
    const hydratedDetails = details.map(hydrateLegacyDetail);
    const assignmentSummary = computeAssignmentSummary(hydratedDetails);
    const errorGroupSummary = computeErrorGroupSummary(hydratedDetails);
    console.log("[ImportLogs] GET /api/import-logs/:id detail count returned:", hydratedDetails.length);

    // details are now served paginated via GET /:id/rows — don't send the full array to the browser
    res.json({ ...normalizeLogStatus(log), details: [], assignmentSummary, errorGroupSummary });
  } catch (error) {
    console.error("Error fetching import log:", error);
    res.status(500).send(error.message);
  }
}

// Build WHERE clause for both findRows and exportRows
const buildDetailWhere = (importLogId, { resultFilter, columnName, fileStatus, search } = {}) => {
  const where = { importLogId };
  const andClauses = [];
  const importedValues = ['Imported', 'Assigned', 'Unassigned', 'Success'];

  if (resultFilter === 'errors') {
    andClauses.push({
      [Op.or]: [
        { importResult: { [Op.notIn]: importedValues } },
        { importResult: null, status: { [Op.notIn]: importedValues } },
        { importResult: { [Op.in]: importedValues }, errorCategory: { [Op.ne]: null } }
      ]
    });
  } else if (resultFilter && resultFilter !== 'all') {
    if (resultFilter === 'Imported') {
      andClauses.push({
        [Op.or]: [
          { importResult: { [Op.in]: importedValues } },
          { importResult: null, status: { [Op.in]: importedValues } }
        ]
      });
    } else {
      andClauses.push({
        [Op.or]: [
          { importResult: resultFilter },
          { importResult: null, status: resultFilter }
        ]
      });
    }
  }

  if (columnName) andClauses.push({ columnName: { [Op.like]: `%${columnName}%` } });
  if (fileStatus) andClauses.push({ fileStatus: { [Op.like]: `%${fileStatus}%` } });

  if (search) {
    andClauses.push({
      [Op.or]: [
        { receiptNumber: { [Op.like]: `%${search}%` } },
        { caseNumber: { [Op.like]: `%${search}%` } },
        { safetyReportId: { [Op.like]: `%${search}%` } }
      ]
    });
  }

  if (andClauses.length) where[Op.and] = andClauses;
  return where;
};

const ALLOWED_SORT_FIELDS = new Set([
  'rowNumber', 'importResult', 'status', 'columnName', 'fileStatus',
  'receiptNumber', 'caseNumber', 'safetyReportId', 'workflowActivity',
  'assignedTo', 'errorSeverity', 'createdAt'
]);

export async function findRows(req, res) {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const pageSize = Math.min(500, Math.max(1, parseInt(req.query.pageSize) || 50));
    const { resultFilter, columnName, fileStatus, search, sortField, sortOrder } = req.query;

    const sortCol = ALLOWED_SORT_FIELDS.has(sortField) ? sortField : 'rowNumber';
    const sortDir = sortOrder?.toUpperCase() === 'DESC' ? 'DESC' : 'ASC';

    const where = buildDetailWhere(req.params.id, { resultFilter, columnName, fileStatus, search });

    const { count, rows } = await ImportLogDetail.findAndCountAll({
      where,
      order: [[sortCol, sortDir]],
      limit: pageSize,
      offset: (page - 1) * pageSize
    });

    res.json({ total: count, page, pageSize, data: rows.map(hydrateLegacyDetail) });
  } catch (error) {
    console.error("Error fetching import log rows:", error);
    res.status(500).send(error.message);
  }
}

export async function exportRows(req, res) {
  try {
    const { resultFilter, columnName, fileStatus, search } = req.query;
    const where = buildDetailWhere(req.params.id, { resultFilter, columnName, fileStatus, search });

    const rows = await ImportLogDetail.findAll({
      where,
      order: [['rowNumber', 'ASC']]
    });

    const hydratedRows = rows.map(hydrateLegacyDetail);

    const headers = [
      "Row #", "Import Result", "Error Category", "Severity", "Validation Stage",
      "Column Name", "Current Value", "Expected Value",
      "Reason", "Correction Required", "Receipt Number", "Safety Report ID",
      "Case Number", "Workflow Activity", "File Status", "Assigned To", "Created Case ID", "Error Message"
    ];

    const csvContent = [headers, ...hydratedRows.map(d => [
      d.rowNumber ?? "",
      d.importResult || d.status || "",
      d.errorCategory || "",
      d.errorSeverity || "",
      d.validationStage || "",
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
      d.assignedTo || "",
      d.createdCaseId || "",
      d.errorMessage || ""
    ])].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");

    const log = await ImportLog.findByPk(req.params.id);
    const baseName = log?.fileName?.replace(/\.[^.]+$/, '') || req.params.id;
    const fileName = `import-report-${baseName}.csv`;

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(csvContent);
  } catch (error) {
    console.error("Error exporting import log:", error);
    res.status(500).send(error.message);
  }
}

const fetchDetailsSafe = async (importLogId) => {
  try {
    return await ImportLogDetail.findAll({
      where: { importLogId },
      order: [["rowNumber", "ASC"], ["createdAt", "ASC"]]
    });
  } catch (error) {
    console.error("Import log detail full query failed, retrying legacy columns:", error.message);
    return await ImportLogDetail.findAll({
      where: { importLogId },
      attributes: [
        "id",
        "importLogId",
        "caseNumber",
        "safetyReportId",
        "projectId",
        "clientId",
        "source",
        "status",
        "assignedTo",
        "assignedWorkflow",
        "reason",
        "errorMessage",
        "rawReference",
        "createdAt",
        "updatedAt"
      ],
      order: [["createdAt", "ASC"]]
    });
  }
};

const computeImportStatus = (log) => {
  const item = log.dataValues || log;
  const total = Number(item.totalRecordsInFile || 0);
  const imported = Number(item.importedRecords || 0);
  const skipped = Number(item.skippedRecords || 0);
  const failed = Number(item.failedRecords || 0);
  const duplicate = Number(item.duplicateRecords || 0);

  if (total === 0) return "No Valid Records Found";
  if (imported === total && skipped === 0 && failed === 0 && duplicate === 0) return "Success";
  if (imported === 0 && failed > 0) return "Failed";
  if (imported === 0 && (skipped > 0 || duplicate > 0)) return "No Records Imported";
  if (imported > 0 && (skipped > 0 || failed > 0 || duplicate > 0)) return "Partial Success";
  return item.importStatus || "Failed";
};

const normalizeLogStatus = (log) => {
  const item = log.dataValues || log;
  return { ...item, importStatus: computeImportStatus(item) };
};

const hydrateLegacyDetail = (detail) => {
  const item = detail.dataValues || detail;
  if (item.rowNumber || !item.rawReference) return item;

  try {
    const raw = JSON.parse(item.rawReference);
    return {
      ...item,
      rowNumber: raw.rowNumber || item.rowNumber,
      receiptNumber: raw.receiptNumber || item.receiptNumber,
      authorityNumber: raw.authorityNumber || item.authorityNumber,
      uniqueReference: raw.uniqueReference || item.uniqueReference,
      pageSource: raw.pageSource || item.pageSource,
      workflowActivity: raw.workflowActivity || item.workflowActivity,
      fileStatus: raw.fileStatus || item.fileStatus,
      importResult: raw.importResult || item.importResult || item.status,
      createdCaseId: raw.createdCaseId || item.createdCaseId,
      importedBy: raw.importedBy || item.importedBy,
      importedAt: raw.importedAt || item.importedAt,
      columnName: item.columnName || raw.columnName || null,
      currentValue: item.currentValue || raw.currentValue || null,
      expectedValue: item.expectedValue || raw.expectedValue || null,
      correctionRequired: item.correctionRequired || raw.correctionRequired || null,
      errorCategory: item.errorCategory || raw.errorCategory || null,
      errorSeverity: item.errorSeverity || raw.errorSeverity || null,
      validationStage: item.validationStage || raw.validationStage || null,
      allocationAttempted: item.allocationAttempted ?? raw.allocationAttempted ?? false,
      allocationFailReason: item.allocationFailReason || raw.allocationFailReason || null
    };
  } catch (error) {
    return item;
  }
};
