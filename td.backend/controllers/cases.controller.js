import { Op, Sequelize } from "sequelize";
import dB from "../models/index.js";
import fs from 'fs';
import csv from "csv-parser";
import XLSX from "xlsx";
import { processCaseData } from "../utility.js";

const Clients = dB.clients;

const Cases = dB.cases;
const ImportLog = dB.importLogs;
const ImportLogDetail = dB.importLogDetails;

const isBlankRow = (row) =>
  !row["Receipt#"] && !row["Safety Report ID"] && !row["AER#"]
  && !row["Case Number"] && !row["Case Num"] && !row["WorkFlow Activity"] && !row["Case Status"];

export async function create(req, res) {
  try {
    const requestCases = req.body?.cases || req.body;
    const importMeta = req.body?.importMeta || null;
    const importDetails = req.body?.importDetails || [];
    const {applyFilters, sortField, sortOrder, 
      filtersToApply, project_id, status, isOpen, bookInType, 
      isAll, bookInAssignedTo} = req.body;
    
    if((applyFilters && filtersToApply) || (sortField && sortOrder)){
      const { page, sizePerPage } = req.body;
      const offset = page && sizePerPage ? (parseInt(page) - 1) * parseInt(sizePerPage) : 0;
      const limit = sizePerPage ? parseInt(sizePerPage) : 100;
      
      let whereClause = {project_id : project_id};
      if (status) {
        const statusArray = status.includes(',')
          ? status.split(',').map(s => s.trim())
          : status;        
        whereClause.caseStatus = statusArray
      }
      if(isOpen){
        whereClause.isCaseOpen = true;
      }
      if(bookInType){
        whereClause.bookInType = bookInType;
      }
      if(bookInAssignedTo){
        whereClause.bookInAssignedTo = bookInAssignedTo;
        whereClause.bookInCompletedAt = { [Op.is]: null };
      }
      // Apply filters
      const filters = filtersToApply ? filtersToApply : {};
      const allowedFields = new Set(Object.keys(Cases.rawAttributes || {}));
      Object.keys(filters).forEach((field) => {
        if (field !== 'casesOpen' && !allowedFields.has(field)) {
          return;
        }
        const { value, comparator, type } = filters[field];        
        if (value === undefined || value === null || String(value).trim() === '' || value === 'none') {          
           whereClause[field] = {
            [Op.or]: [
              { [Op.is]: null},
              { [Op.eq]: '' },
              { [Op.eq]: 'none'}
            ]
          };
        }else if(type === 'DATE'){
          let start = null;
          let end = null;
          if(value.date?.from){
            const startParsed = new Date(value.date.from);
            const endParsed = value.date.to ? new Date(value.date.to) : new Date();

            if (isNaN(startParsed.getTime()) || !value.date.from) return;
            start = new Date(startParsed);
            start.setHours(0, 0, 0, 0);

            end = new Date(endParsed);
            end.setHours(23, 59, 59, 999);

          }else{          
            const parsedDate = new Date(value.date);
            
            if (isNaN(parsedDate.getTime()) || !value.date) return;
            start = new Date(parsedDate);
            start.setHours(0, 0, 0, 0);

            end = new Date(parsedDate);
            end.setHours(23, 59, 59, 999);
          }
          if(comparator === 'LIKE'){
            whereClause[field] = { 
              [Op.between]: [start, end]
            };
          }
        }else if(field === 'casesOpen'){            
            // casesOpen is calculated from ird and today's date
            whereClause[field] = Sequelize.where(
              Sequelize.cast(
                Sequelize.fn(
                  'DATEDIFF',
                  Sequelize.fn('CURDATE'),
                  Sequelize.fn('DATE', Sequelize.col('ird_frd'))
                ),
                'CHAR'
              ),
              { [Op.like]: `%${value}%` }
            );
        }else if(Array.isArray(value) && value && value.length){
          if(value.includes('none')){
            whereClause[field] = {
              [Op.or]: [
                { [Op.in]: [...value, ''] },
                { [Op.is]: null }
              ]
            };
          }else{
            whereClause[field] = {
              [Op.in]: value
            }
          }
        }else if(field === 'validity'){
          whereClause[field] = {
            [Op.eq] : value
          }
        }else {
          whereClause[field] = {
            [Op.substring]: value === 'true' ? 1 : value// handle boolean fields
          }
        }
      });
      let order = [];
      if (sortField && sortOrder) {
        order = [[sortField, sortOrder === 'desc' ? 'DESC' : 'ASC']];
      }else{
        order = [['createdAt', 'ASC']]
      }
      const { count, rows } = await Cases.findAndCountAll({
        where: whereClause,
        order: order,
        ...(!isAll ? { limit: limit } : {}),
        ...(!isAll ? { offset: offset } : {})
      });
      console.log("filtered/sorted rows fetched", count);
      res.status(201).json({
        total: count,
        page: page || 1,
        pageSize: limit,
        data: rows,
      });
      return;
    }else if (Array.isArray(requestCases)) {
      if (requestCases.length === 0) {
        if (importMeta) {
          const importSummary = await createImportLogSafe(importMeta, importDetails, []);
          return res.status(201).json({ cases: [], importSummary });
        }
        return res.status(400).json({ error: 'Cases array is required' });
      }
      try {
        const cases = await Cases.bulkCreate(requestCases);
        const importSummary = importMeta
          ? await createImportLogSafe(importMeta, importDetails, cases, requestCases)
          : null;
        res.status(201).json(importSummary ? { cases, importSummary } : cases);
      } catch (bulkError) {
        if (!importMeta) throw bulkError;
        const failedDetails = buildFailedImportDetails(requestCases, importMeta, `Database validation error: ${bulkError.message}`);
        const importSummary = await createImportLogSafe({
          ...importMeta,
          importedRecords: 0,
          skippedRecords: 0,
          duplicateRecords: 0,
          failedRecords: failedDetails.length,
          errorSummary: `Database validation error: ${bulkError.message}`
        }, failedDetails, [], requestCases);
        res.status(201).json({ cases: [], importSummary });
      }
    } else {
      try {
        const createdCase = await Cases.create(requestCases);
        const importSummary = importMeta
          ? await createImportLogSafe(importMeta, importDetails, [createdCase], [requestCases])
          : null;
        res.status(201).json(importSummary ? { case: createdCase, importSummary } : createdCase);
      } catch (createError) {
        if (!importMeta) throw createError;
        const failedDetails = buildFailedImportDetails([requestCases], importMeta, `Database validation error: ${createError.message}`);
        const importSummary = await createImportLogSafe({
          ...importMeta,
          importedRecords: 0,
          skippedRecords: 0,
          duplicateRecords: 0,
          failedRecords: failedDetails.length,
          errorSummary: `Database validation error: ${createError.message}`
        }, failedDetails, [], [requestCases]);
        res.status(201).json({ case: null, importSummary });
      }
    }
  } catch (error) {
    console.error("Error creating case:", error);
    res.status(500).send(error.message);
  }
}

export async function findAll(req, res) {
  try {
    let where = {};
    if (req.query.isOpen) {
      where.isCaseOpen = true;
    }
    if(req.query.isClosed){
      where.isCaseOpen = false
    }
    if (req.query.project_id) {
      where.project_id = req.query.project_id;
    }
    if (req.query.status) {
      const statusArray = req.query.status.includes(',')
        ? req.query.status.split(',').map(s => s.trim())
        : req.query.status;        
      where.caseStatus = statusArray
    }

    if(req.query.bookInType){
      where.bookInType = req.query.bookInType;
    }
    if(req.query.bookInAssignedTo){
      where.bookInAssignedTo = req.query.bookInAssignedTo;
      where.bookInCompletedAt = {
        [Op.is]: null
      }
    }

    if(req.query.triage){
      where.caseStatus = req.query.triage;
    }
    if(req.query.triageAssignedTo){
      where.triageAssignedTo = req.query.triageAssignedTo;
    }
     if(req.query.assignedTo && req.query.key){
      where[req.query.key] = req.query.assignedTo;
    }
    if(req.query.page && req.query.size){
      const limit = parseInt(req.query.size) || 500;  // default 50 per page
      const page = parseInt(req.query.page) || 1;
      const offset = (page - 1) * limit;
      const { count, rows } = await Cases.findAndCountAll({
        where,
        limit,
        offset,
        order: [["createdAt", "ASC"]],
      });
     res.json({
      total: count,
      page,
      pageSize: limit,
      data: rows,
    });
  }else{
    const cases = await Cases.findAll({ where });
    res.json(cases);
  }
  } catch (error) {
    res.status(500).send(error);
  }
}

export async function findByProject(req, res) {
  try {
    const { project_id } = req.params;    
    let where = {
      project_id
    };

    if(req.query.me){
      const me = req.query.me;
      where.isCaseOpen = true;
      where.project_id = project_id;     
      where[Op.or] = [
        { reportingAssignedTo: me },
        { de: me },
        { qr: me },
        { mr: me },
        { triageAssignedTo: me },
        { bookInAssignedTo: me }
      ];
    }
    if (!project_id) {
      return res.status(400).json({ error: 'project_id is required' });
    }
    const cases = await Cases.findAll({ where });
    res.json(cases);
  } catch (error) {
    res.status(500).send(error.message);
  }
}

export async function findOne(req, res) {
  try {
    const id = req.params.id;
    const foundCase = await Cases.findByPk(id);
    if (foundCase) {
      res.json(foundCase);
    } else {
      res.status(404).json({ error: 'Case not found' });
    }
  } catch (error) {
    res.status(500).send(error.message);
  }
}

export async function findByCaseNumber(req, res) { 
  try {
    const {caseNumber} = req.params
    let where = { caseNumber }
    if(req.query.project_id){
      where.project_id = req.query.project_id;
    }
    if(req.query.isOpen){
      where.isCaseOpen = true;
    }

    const foundCases = await Cases.findAll({ where });
    if (foundCases) {
      res.json(foundCases);
    } else {
      res.json({ message: 'Case not found', status: 404});
    }
  } catch (error) {
    res.status(500).send(error.message);
  }
}

export async function update(req, res) {
  if (Array.isArray(req.body)) {
    await bulkUpdate(req, res);
  }else{
  try {
    const id = req.params.id;
    const [updated] = await Cases.update(req.body, { where: { id } });
    const updatedCase = await Cases.findByPk(id);
    if (updatedCase) {
      res.json(updatedCase);
    } else {
      res.status(404).json({ error: 'Case not found' });
    }
  } catch (error) {
    res.status(500).send(error.message);
  }
}
}

export async function deleteMany(req, res) {
  try {
    if (Array.isArray(req.body.ids)) {
      const ids = req.body.ids;
      if (!ids.length) {
        return res.status(400).json({ error: 'No ids provided' });
      }
      const deleted = await Cases.destroy({ where: { id: ids }, force: true  });
      if (deleted === 0) {
        return res.status(404).json({ error: 'No cases found for deletion' });
      }
      res.json({ deleted });
    } else {
      const id = req.body.id;
      if (!id) {
        return res.status(400).json({ error: 'ID is required for deletion' });
      }
      const deleted = await Cases.destroy({ where: { id }, force: true  });
      if (deleted === 0) {
        return res.status(404).json({ error: 'Case not found' });
      }
      res.json({ deleted });
    }
  } catch (error) {
    res.status(500).send(error.message);
  }
}


export const bulkUpdate = async (req, res) => {
  const casesToUpdate = req.body;  
  if (!Array.isArray(casesToUpdate) && res) {
    return res.status(400).json({ error: 'Request body must be an array of cases' });
  }

  try {
    const results = [];

    for (const caseData of casesToUpdate) {
      const { id, ...updateFields } = caseData;

      if (!id) {
        results.push({ error: 'Missing ID', caseData });
        continue;
      }

      const [updated] = await Cases.update(updateFields, { where: { id } });
      const updatedCase = await Cases.findByPk(id);

      if (updatedCase) {
        results.push(updatedCase);
      } else {
        results.push({ error: 'Case not found for', id });
      }
    }
    if(res){
      res.status(200).json(results);
    }else{
      return results
    }
  } catch (error) {
    console.error('Bulk update error:', error);
    res.status(500).send(error);
  }
};

export const uploadFileData = async (req, res) =>{
  try {
    // const file = req.file
    const { clientId, createdBy, importedByEmail } = req.body;

    if(!clientId)return res.status(400).json({ message: "Client Id is not found" });
    if(!req.file)return res.status(400).json({ message: "CSV file required" });

    const client = await Clients.findByPk(clientId);
    if(!client)return res.status(404).json({ message: "Client not found" });

    const file = req.file;
    parseUploadedFileRows(file, async(error, results) => {
      if (error) {
        console.error("Error reading uploaded file", error);
        cleanupUploadedFile(file.path);
        return res.status(400).json({ message: "Error reading uploaded file", error: error.message });
      }
       try {
        cleanupUploadedFile(file.path);
        console.log("[ImportLogs] parsed rows count:", results.length);

        const headerCheck = validateApplicationHeaders(results);
        if (!headerCheck.valid) {
          const nonBlankCount = results.filter(r => !isBlankRow(r)).length;
          const importSummary = await createImportLogSafe({
            importType: getImportTypeFromFile(file.originalname),
            sourceName: "All Cases",
            fileName: file.originalname || null,
            pageSource: "All Cases",
            projectId: client.id,
            clientId: client.id,
            importedBy: createdBy,
            importedByEmail,
            importStatus: "Rejected",
            totalRecordsInFile: nonBlankCount,
            blankRowsSkipped: results.length - nonBlankCount,
            validRowsProcessed: 0,
            remarks: `File rejected: ${headerCheck.reason}. ${headerCheck.correctionRequired}`,
            errorSummary: headerCheck.reason
          }, [], []);
          return res.status(200).json({ message: "File rejected", rows: results.length, importSummary });
        }

        const compatCheck = assessWorkflowCompatibility(results, client);
        if (!compatCheck.compatible) {
          const nonBlankCount = results.filter(r => !isBlankRow(r)).length;
          const importSummary = await createImportLogSafe({
            importType: getImportTypeFromFile(file.originalname),
            sourceName: "All Cases",
            fileName: file.originalname || null,
            pageSource: "All Cases",
            projectId: client.id,
            clientId: client.id,
            importedBy: createdBy,
            importedByEmail,
            importStatus: "Rejected",
            totalRecordsInFile: nonBlankCount,
            blankRowsSkipped: results.length - nonBlankCount,
            validRowsProcessed: 0,
            remarks: `${compatCheck.reason} Detected workflows: ${compatCheck.detectedWorkflows}. Client features: ${compatCheck.clientFeatures}. ${compatCheck.correctionRequired}`,
            errorSummary: compatCheck.reason
          }, [], []);
          return res.status(200).json({ message: "File rejected", rows: results.length, importSummary });
        }

        const response = await processCaseData(results, createdBy, client);
        console.log("response of posted cases", response);
        const detailRows = normalizeDetailCoverage(response?.importDetails || [], results, client.id, createdBy, client);
        const importType = getImportTypeFromFile(file.originalname);
        const importSummary = await createImportLogSafe({
          importType,
          sourceName: "All Cases",
          fileName: file.originalname || null,
          pageSource: "All Cases",
          projectId: client.id,
          clientId: client.id,
          importedBy: createdBy,
          importedByEmail,
          blankRowsSkipped: response?.blankRowsSkipped || 0,
          validRowsProcessed: results.length - (response?.blankRowsSkipped || 0),
          remarks: "Line listing upload processed through backend import.",
          errorSummary: response?.error || null
        }, detailRows, []);

        if (!importSummary || Number(importSummary.detailCount || 0) !== detailRows.length) {
          console.error("[ImportLogs] Import detail persistence failed", {
            expectedDetails: detailRows.length,
            savedDetails: importSummary?.detailCount || 0
          });
          return res.status(500).json({
            message: "File processed, but import log details were not saved",
            rows: results.length,
            data: response,
            importSummary
          });
        }
        
        res.status(200).json({ message: "File processed", rows: results.length, data : response, importSummary });
      } catch (error) {
        console.error("Error processing CSV", error)
        res.status(500).json({ message: "Error processing CSV", error: error.message })
      }
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal server error", error: error.message });
  }
}

const cleanupUploadedFile = (path) => {
  try {
    if (path && fs.existsSync(path)) fs.unlinkSync(path);
  } catch (error) {
    console.error("Failed to delete uploaded temp file:", error);
  }
};

const getImportTypeFromFile = (fileName = "") => {
  const ext = fileName.split(".").pop()?.toLowerCase();
  if (ext === "csv") return "CSV";
  if (ext === "xls" || ext === "xlsx") return "Excel";
  if (ext === "xml") return "XML";
  return ext ? ext.toUpperCase() : "Unknown";
};

const parseUploadedFileRows = (file, callback) => {
  const ext = file.originalname?.split(".").pop()?.toLowerCase();
  if (ext === "xls" || ext === "xlsx") {
    try {
      const workbook = XLSX.readFile(file.path);
      const sheetName = workbook.SheetNames?.find((sheet) => sheet?.toLowerCase().trim() === "open cases")
        || workbook.SheetNames?.find((sheet) => sheet?.toLowerCase().trim() === "current status")
        || workbook.SheetNames?.[0];
      const worksheet = workbook.Sheets[sheetName];
      const rows = worksheet ? XLSX.utils.sheet_to_json(worksheet, { defval: "" }) : [];
      callback(null, rows);
    } catch (error) {
      callback(error);
    }
    return;
  }

  const results = [];
  fs.createReadStream(file.path).pipe(csv({ mapHeaders: ({ header }) => header.replace(/^﻿/, '') }))
    .on("data", (row) => results.push(row))
    .on("error", callback)
    .on("end", () => callback(null, results));
};

const WORKFLOW_COLUMNS = ["WorkFlow Activity", "Workflow Activity", "Case Status"];
const IDENTIFIER_COLUMNS = ["Receipt#", "Receipt Number", "Safety Report ID", "AER#", "Case Number", "Case ID", "Case Num", "Authority number"];

const validateApplicationHeaders = (parsedRows) => {
  const firstNonBlankRow = parsedRows.find(row => !isBlankRow(row));
  if (!firstNonBlankRow) return { valid: true };
  const fileHeaders = Object.keys(firstNonBlankRow);
  if (!WORKFLOW_COLUMNS.some(col => fileHeaders.includes(col))) {
    return {
      valid: false,
      errorCode: "MISSING_WORKFLOW_COLUMN",
      reason: "Required column missing: WorkFlow Activity (or Case Status)",
      correctionRequired: "Upload a file that contains a WorkFlow Activity or Case Status column. This column is required for import processing."
    };
  }
  if (!IDENTIFIER_COLUMNS.some(col => fileHeaders.includes(col))) {
    return {
      valid: false,
      errorCode: "MISSING_IDENTIFIER_COLUMN",
      reason: "Required identifier column missing. File must contain at least one of: Receipt#, Safety Report ID, Case Number, or AER#",
      correctionRequired: "Upload a file that contains at least one identifier column: Receipt#, Safety Report ID, Case Number, or AER#."
    };
  }
  return { valid: true };
};

const assessWorkflowCompatibility = (parsedRows, client) => {
  const hasBookIn = client.showBookIn;
  const hasTriage = client.showTriage;
  let nonBlankCount = 0;
  let incompatibleCount = 0;
  const detectedWorkflows = new Set();
  const incompatibleWorkflows = new Set();
  for (const row of parsedRows) {
    if (isBlankRow(row)) continue;
    nonBlankCount++;
    const wf = (row["WorkFlow Activity"] || row["Workflow Activity"] || row["Case Status"] || "").toLowerCase().trim();
    if (wf) detectedWorkflows.add(wf);
    const isIntakeRow = wf === "intake and assessment";
    const isTriageRow = wf.includes("triage") || wf === "review";
    if (isIntakeRow && !hasBookIn) { incompatibleCount++; incompatibleWorkflows.add(wf); }
    else if (isTriageRow && !hasTriage) { incompatibleCount++; incompatibleWorkflows.add(wf); }
  }
  if (nonBlankCount === 0 || incompatibleCount < nonBlankCount) return { compatible: true };
  const capitalize = (w) => w.split(' ').map(s => s.charAt(0).toUpperCase() + s.slice(1)).join(' ');
  const detectedList = [...detectedWorkflows].map(capitalize).join(", ");
  const featureList = [
    `Book-in/Intake: ${hasBookIn ? "Enabled" : "Not Enabled"}`,
    `Triage: ${hasTriage ? "Enabled" : "Not Enabled"}`
  ].join("; ");
  const isAllIntake = [...incompatibleWorkflows].every(w => w === "intake and assessment");
  const isAllTriage = [...incompatibleWorkflows].every(w => w.includes("triage") || w === "review");
  let reason;
  if (isAllIntake) {
    reason = "Uploaded file contains Intake and Assessment workflow, but Book-in/Intake workflow is not enabled for the selected client/project.";
  } else if (isAllTriage) {
    reason = "Uploaded file contains Triage workflow, but Triage is not enabled for the selected client/project.";
  } else {
    reason = `Uploaded file contains workflows (${detectedList}) that are not enabled for the selected client/project.`;
  }
  return {
    compatible: false,
    reason,
    detectedWorkflows: detectedList,
    clientFeatures: featureList,
    correctionRequired: "Select a project/client where these workflows are enabled, or enable the required feature for this project, or upload a file with workflows supported by the selected project."
  };
};

const getAssignedInfo = (item) => {
  if (item?.bookInAssignedTo) return { assignedTo: item.bookInAssignedTo, assignedWorkflow: "BookIn" };
  if (item?.triageAssignedTo) return { assignedTo: item.triageAssignedTo, assignedWorkflow: "Triage" };
  if (item?.de) return { assignedTo: item.de, assignedWorkflow: "DE" };
  if (item?.qr) return { assignedTo: item.qr, assignedWorkflow: "QR" };
  if (item?.mr) return { assignedTo: item.mr, assignedWorkflow: "MR" };
  if (item?.reportingAssignedTo) return { assignedTo: item.reportingAssignedTo, assignedWorkflow: "Reporting" };
  return { assignedTo: null, assignedWorkflow: null };
};

const buildImportedDetails = (createdCases, meta, sourceRows = []) => {
  return (createdCases || []).map((caseInstance, index) => {
    const item = caseInstance?.dataValues || caseInstance;
    const sourceRow = sourceRows[index] || {};
    const assigned = getAssignedInfo(item);
    return {
      rowNumber: sourceRow.__importRowNumber || item?.__importRowNumber || null,
      receiptNumber: item?.rctNumber || sourceRow["Receipt#"] || null,
      caseNumber: item?.caseNumber || null,
      authorityNumber: item?.authorityNumber || null,
      safetyReportId: item?.safetyReportId || null,
      uniqueReference: getUniqueReference(item),
      projectId: item?.project_id || meta?.projectId || meta?.clientId || null,
      clientId: item?.project_id || meta?.clientId || meta?.projectId || null,
      source: item?.Source || meta?.sourceName || null,
      pageSource: meta?.pageSource || meta?.sourceName || null,
      workflowActivity: sourceRow["WorkFlow Activity"] || item?.caseStatus || null,
      fileStatus: sourceRow.Status || sourceRow.status || null,
      importResult: "Imported",
      status: "Imported",
      assignedTo: assigned.assignedTo,
      assignedWorkflow: assigned.assignedWorkflow,
      reason: assigned.assignedTo ? "Imported and assigned" : "Imported without available assignee",
      rawReference: item?.id ? `masterCases:${item.id}` : null,
      createdCaseId: item?.id || null,
      importedBy: meta?.importedBy || null,
      importedAt: meta?.importedAt || new Date()
    };
  });
};

const getUniqueReference = (item) => item?.caseNumber || item?.authorityNumber || item?.safetyReportId || item?.rctNumber || null;

const normalizeImportDetailStatus = (status) => {
  if (status === "Assigned" || status === "Unassigned" || status === "Success") return "Imported";
  return status || "Imported";
};

const getCountsFromDetails = (details = [], fallbackTotal = 0, forceError) => {
  const totalRecordsInFile = details.length || fallbackTotal || 0;
  const getResult = (item) => normalizeImportDetailStatus(item.importResult || item.status);
  const importedRecords = details.filter((item) => getResult(item) === "Imported").length;
  const duplicateRecords = details.filter((item) => getResult(item) === "Duplicate").length;
  const failedRecords = forceError ? totalRecordsInFile : details.filter((item) => getResult(item) === "Failed").length;
  const skippedRecords = details.filter((item) => getResult(item) === "Skipped").length;
  return { totalRecordsInFile, importedRecords, skippedRecords, duplicateRecords, failedRecords };
};

const computeAssignmentSummary = (details) => {
  const map = {};
  details.forEach(d => {
    const result = normalizeImportDetailStatus(d.importResult || d.status);
    if (result === "Imported" && d.assignedTo) {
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
    const result = normalizeImportDetailStatus(d.importResult || d.status);
    if (result === "Imported") return;
    const key = `${d.errorCategory || result}||${d.columnName || ""}`;
    if (!map[key]) {
      map[key] = {
        errorCategory: d.errorCategory || result,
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

const normalizeDetailCoverage = (details = [], rows = [], clientId, importedBy, client = null) => {
  const detailByRow = new Set(details.map((detail) => Number(detail.rowNumber)).filter(Boolean));
  const missingDetails = rows.reduce((acc, row, index) => {
    const rowNumber = index + 2;
    if (isBlankRow(row)) return acc;
    if (!detailByRow.has(rowNumber)) {
      const workflowActivity = row["WorkFlow Activity"] || row["Workflow Activity"] || null;
      const normalizedWf = workflowActivity?.toLowerCase().trim();
      const isTriageWf = normalizedWf?.includes("triage") || normalizedWf === "review";
      const isIntakeWf = normalizedWf === "intake and assessment";

      let reason, correctionRequired, errorCategory, errorSeverity, expectedValue;

      if (!workflowActivity || normalizedWf === "") {
        reason = "Required field missing: WorkFlow Activity";
        correctionRequired = "Fill in the WorkFlow Activity (or Case Status) column before importing again.";
        errorCategory = "MANDATORY_FIELD";
        errorSeverity = "Critical";
        expectedValue = "Data Entry, Quality Review, Medical Review, Reporting, Intake and Assessment, Triage";
      } else if (client && isTriageWf && !client.showTriage) {
        reason = "Triage workflow is not enabled for the selected client/project";
        correctionRequired = "Contact your administrator to enable Triage for this project, or select a client/project that supports Triage workflow.";
        errorCategory = "CLIENT_CONFIG";
        errorSeverity = "Critical";
        expectedValue = "A client/project with Triage workflow enabled";
      } else if (client && isIntakeWf && !client.showBookIn) {
        reason = "Intake and Assessment workflow is not enabled for the selected client/project";
        correctionRequired = "Contact your administrator to enable Book-in/Intake for this project, or select a client/project that supports Intake and Assessment.";
        errorCategory = "CLIENT_CONFIG";
        errorSeverity = "Critical";
        expectedValue = "A client/project with Intake and Assessment workflow enabled";
      } else {
        reason = `Workflow value '${workflowActivity}' is not recognised. Verify the WorkFlow Activity value matches one of the allowed values for this client/project.`;
        correctionRequired = "Check the WorkFlow Activity column for spelling errors. Use one of the supported workflow values for this project.";
        errorCategory = "DATA_QUALITY";
        errorSeverity = "Warning";
        expectedValue = "Data Entry, Quality Review, Medical Review, Reporting, Intake and Assessment, Triage";
      }

      const fallbackDetail = {
        rowNumber,
        receiptNumber: row["Receipt#"] || row["Receipt Number"] || null,
        caseNumber: row["AER#"] || row["Case Number"] || row["Case ID"] || row["Case Num"] || null,
        authorityNumber: row["Authority number"] || null,
        safetyReportId: row["Safety Report ID"] || row["Safety report ID"] || row["Safety reportID"] || null,
        uniqueReference: row["Case Number"] || row["Case ID"] || row["Authority number"] || row["Safety Report ID"] || row["Receipt#"] || null,
        projectId: clientId,
        clientId,
        source: row.Source || null,
        pageSource: "All Cases",
        workflowActivity,
        fileStatus: row.Status || row.status || null,
        importResult: "Skipped",
        status: "Skipped",
        reason,
        columnName: "WorkFlow Activity",
        currentValue: workflowActivity || "(blank)",
        correctionRequired,
        expectedValue,
        errorCategory,
        errorSeverity,
        validationStage: "WORKFLOW_VALIDATION",
        allocationAttempted: false,
        allocationFailReason: null,
        createdCaseId: null,
        rawReference: row,
        importedBy,
        importedAt: new Date()
      };
      console.log("[ImportLogs] fallback row decision", {
        rowNumber: fallbackDetail.rowNumber,
        safetyReportId: fallbackDetail.safetyReportId,
        receiptNumber: fallbackDetail.receiptNumber,
        decision: fallbackDetail.importResult,
        reason: fallbackDetail.reason,
        columnName: fallbackDetail.columnName
      });
      acc.push(fallbackDetail);
    }
    return acc;
  }, []);
  return [...details, ...missingDetails].sort((a, b) => (a.rowNumber || 0) - (b.rowNumber || 0));
};

const buildFailedImportDetails = (rows = [], meta = {}, errorMessage) => rows.map((row, index) => ({
  rowNumber: row.__importRowNumber || index + 2,
  receiptNumber: row.rctNumber || row["Receipt#"] || null,
  caseNumber: row.caseNumber || null,
  authorityNumber: row.authorityNumber || null,
  safetyReportId: row.safetyReportId || null,
  uniqueReference: row.caseNumber || row.authorityNumber || row.safetyReportId || row.rctNumber || null,
  projectId: row.project_id || meta.projectId || meta.clientId || null,
  clientId: row.project_id || meta.clientId || meta.projectId || null,
  source: row.Source || meta.sourceName || null,
  pageSource: meta.pageSource || meta.sourceName || null,
  workflowActivity: row.caseStatus || row["WorkFlow Activity"] || null,
  fileStatus: row.Status || row.status || null,
  importResult: "Failed",
  status: "Failed",
  assignedTo: null,
  assignedWorkflow: null,
  reason: "Database validation error",
  columnName: null,
  currentValue: null,
  expectedValue: null,
  correctionRequired: "Correct the field values that failed database validation and import again. Check the Error Message column for the specific field that failed.",
  errorMessage,
  createdCaseId: null,
  rawReference: row,
  importedBy: meta.importedBy || null,
  importedAt: meta.importedAt || new Date()
}));

const getImportStatus = ({ importedRecords, failedRecords, skippedRecords, duplicateRecords = 0, totalRecordsInFile }) => {
  if (totalRecordsInFile === 0) return "No Valid Records Found";
  if (importedRecords === totalRecordsInFile && skippedRecords === 0 && failedRecords === 0 && duplicateRecords === 0) return "Success";
  if (importedRecords === 0 && failedRecords > 0) return "Failed";
  if (importedRecords === 0 && (skippedRecords > 0 || duplicateRecords > 0)) return "No Records Imported";
  if (importedRecords > 0 && (skippedRecords > 0 || failedRecords > 0 || duplicateRecords > 0)) return "Partial Success";
  return "Failed";
};

const createImportLogSafe = async (meta, detailRows = [], createdCases = [], sourceRows = []) => {
  try {
    const importedDetails = buildImportedDetails(createdCases, meta, sourceRows);
    const allDetails = [...importedDetails, ...(Array.isArray(detailRows) ? detailRows : [])]
      .map((detail) => {
        const importResult = normalizeImportDetailStatus(detail.importResult || detail.status);
        return { ...detail, importResult, status: importResult };
      });
    const detailCounts = getCountsFromDetails(allDetails, allDetails.length);
    const assignedRecords = importedDetails.filter((item) => item.assignedTo).length;
    const unassignedRecords = importedDetails.filter((item) => !item.assignedTo).length;
    const totalRecordsInFile = meta?.totalRecordsInFile ?? detailCounts.totalRecordsInFile;
    const importedRecords = detailCounts.importedRecords;
    const duplicateRecords = detailCounts.duplicateRecords;
    const failedRecords = detailCounts.failedRecords;
    const skippedRecords = detailCounts.skippedRecords;

    const importLog = await ImportLog.create({
      importType: meta?.importType || "XML",
      sourceName: meta?.sourceName || meta?.fileName || null,
      pageSource: meta?.pageSource || meta?.sourceName || null,
      fileName: meta?.fileName || null,
      projectId: meta?.projectId || meta?.clientId || null,
      clientId: meta?.clientId || meta?.projectId || null,
      totalRecordsInFile,
      importedRecords,
      skippedRecords,
      duplicateRecords,
      failedRecords,
      assignedRecords: Number(meta?.assignedRecords ?? assignedRecords),
      unassignedRecords: Number(meta?.unassignedRecords ?? unassignedRecords),
      validRowsProcessed: Number(meta?.validRowsProcessed ?? totalRecordsInFile),
      updatedRecords: Number(meta?.updatedRecords ?? 0),
      blankRowsSkipped: Number(meta?.blankRowsSkipped ?? 0),
      importStatus: meta?.importStatus || getImportStatus({ importedRecords, failedRecords, skippedRecords, duplicateRecords, totalRecordsInFile }),
      importedBy: meta?.importedBy || null,
      importedByEmail: meta?.importedByEmail || null,
      importedAt: meta?.importedAt || new Date(),
      remarks: meta?.remarks || null,
      errorSummary: meta?.errorSummary || null
    });
    console.log("[ImportLogs] importLogId created:", importLog.id);

    const detailPayload = allDetails.map((detail) => ({
      importLogId: importLog.id,
      rowNumber: detail.rowNumber || null,
      receiptNumber: detail.receiptNumber || null,
      caseNumber: detail.caseNumber || null,
      authorityNumber: detail.authorityNumber || null,
      safetyReportId: detail.safetyReportId || null,
      uniqueReference: detail.uniqueReference || detail.caseNumber || detail.authorityNumber || detail.safetyReportId || null,
      projectId: detail.projectId || meta?.projectId || meta?.clientId || null,
      clientId: detail.clientId || meta?.clientId || meta?.projectId || null,
      source: detail.source || meta?.sourceName || null,
      pageSource: detail.pageSource || meta?.pageSource || meta?.sourceName || null,
      workflowActivity: detail.workflowActivity || null,
      fileStatus: detail.fileStatus || null,
      importResult: detail.importResult || detail.status || "Imported",
      status: detail.importResult || detail.status || "Imported",
      assignedTo: detail.assignedTo || null,
      assignedWorkflow: detail.assignedWorkflow || null,
      reason: detail.reason || null,
      columnName: detail.columnName || null,
      currentValue: detail.currentValue || null,
      expectedValue: detail.expectedValue || null,
      correctionRequired: detail.correctionRequired || null,
      errorCategory: detail.errorCategory || null,
      errorSeverity: detail.errorSeverity || null,
      validationStage: detail.validationStage || null,
      allocationAttempted: typeof detail.allocationAttempted === 'boolean' ? detail.allocationAttempted : false,
      allocationFailReason: detail.allocationFailReason || null,
      errorMessage: detail.errorMessage || null,
      createdCaseId: detail.createdCaseId || null,
      rawReference: typeof detail.rawReference === "string" ? detail.rawReference : JSON.stringify(detail.rawReference || ""),
      importedBy: detail.importedBy || meta?.importedBy || null,
      importedAt: detail.importedAt || meta?.importedAt || importLog.importedAt
    }));

    console.log("[ImportLogs] details array length before saving:", detailPayload.length);
    let savedDetailCount = 0;
    let dbDetailCount = 0;
    if (detailPayload.length > 0) {
      try {
        const savedDetails = await ImportLogDetail.bulkCreate(detailPayload, { validate: true });
        savedDetailCount = savedDetails.length;
        dbDetailCount = await ImportLogDetail.count({ where: { importLogId: importLog.id } });
        if (dbDetailCount !== detailPayload.length) {
          throw new Error(`ImportLogDetail count mismatch. Expected ${detailPayload.length}, saved ${dbDetailCount}`);
        }
      } catch (detailError) {
        console.error("[ImportLogs] ImportLogDetail save failed:", detailError);
        throw detailError;
      }
    }
    console.log("[ImportLogs] saved ImportLogDetail count:", savedDetailCount);
    console.log("[ImportLogs] DB ImportLogDetail count after insert:", dbDetailCount);

    const assignmentSummary = computeAssignmentSummary(allDetails);
    const errorGroupSummary = computeErrorGroupSummary(allDetails);

    return {
      ...importLog.dataValues,
      importStatus: meta?.importStatus || getImportStatus({ importedRecords, failedRecords, skippedRecords, duplicateRecords, totalRecordsInFile }),
      errorSummary: importLog.errorSummary,
      detailCount: dbDetailCount || savedDetailCount,
      assignmentSummary,
      errorGroupSummary
    };
  } catch (error) {
    console.error("Import log creation failed:", error);
    return null;
  }
};
