import { createdNameDate, formattedIST, getDaysOpen, mapCaseToApiFormat, userAssignedCasesCount } from "./common.js";
import { bulkUpdateClientWorkFlowCases } from "./controllers/clientWorkFlowCases.controller.js";
import { fetchAllClientWFCases, fetchAvailableEmployees, fetchOpenCases, postNewCases, sortedCasesOnPriority, updateCase } from "./services.js";

const xmlSources = ['L2A', 'MLM', 'MHRA', 'China HA', 'China HA (R3 XML files)']
const nonXmlSources = ['Clinical trials','Canada MHPD', 'MHPD', 'Literature', 'NAG', 'NAG/MICC', 'MICC','I&EM, EU','Amgen', 'TGA-Australia DAEN']

const isBlankRowItem = (row) =>
  !row["Receipt#"] && !row["Safety Report ID"] && !row["AER#"]
  && !row["Case Number"] && !row["Case Num"] && !row["WorkFlow Activity"] && !row["Case Status"];

const assignRoundRobin = (assignees, cases, config) => {
  if(!cases || cases.length === 0) return [];
  let index = 0;

  return cases.map(c => {
    let assignedUser = null;

    for (let i = 0; i < assignees.length; i++) {
      const a = assignees[index];
      index = (index + 1) % assignees.length;

      if (a?.count < a?.maxCount) {
        a.count++;
        assignedUser = a.username;
        break;
      }
    }

    return {
      ...c,
      [config.userField]: assignedUser || "",
      [config.statusField]: assignedUser ? "Assigned" : "",
      [config.assignedDateField]: assignedUser ? formattedIST() : null,
    };
  });
};

export const normalize = (s) => s?.toLowerCase().trim();

export const rules = [
  {
    key: "dataEntry",
    match: (s) => s === "data entry" || s === "full data entry"
  },
  {
    key: "qualityReview",
    match: (s) => s === "quality review"
  },
  {
    key: "medicalReview",
    match: (s) => s === "medical review"
  },
  {
    key: "reporting",
    match: (s, row) => s === "reporting" || ["Supplemental Review", "Translation", "Final Review" ,"Distribute Transit", "Distribute"].includes(row.caseStatus)
  },
  {
    key: "triage",
    match: (s, row) => s?.includes("triage") || row.caseStatus?.trim() === "Review"
  },
  {
    key: 'xml',
    match:(s, row) => s === 'intake and assessment' && row.bookInType === 'xml'
  },
  {
    key:'nonXml',
    match: (s, row) => s === 'intake and assessment' && row.bookInType === 'non-xml'
  }
];

export const classifyCases = (mappedCases) =>  {
  const result = Object.fromEntries([
    ...rules.map(r => [r.key, []]),
    ["remaining", []]
  ]);

  for (const item of mappedCases) {
    const status = normalize(item.caseStatus);
    let matched = false;

    for (const rule of rules) {
      if (rule.match(status, item)) {
        result[rule.key].push(item);
        matched = true;
        break;
      }
    }

    if (!matched) {
      result.remaining.push(item);
    }
  }

  return result || {};
}

export const assignBookInCases = (unAssignedCases, availableEmps) => {
  let bookInAssignedCases = []
  let bookInCount = 0;
  for (let i = 0; i < unAssignedCases.length; i++) {
    const currentCase = unAssignedCases[i];
    let assigned = false;
    let attempts = 0;
    while (!assigned && attempts < 20) {
    const assignee = availableEmps[bookInCount];
      if(assignee?.count < assignee?.maxCount) {
        bookInAssignedCases.push({
          ...currentCase,
          bookInAssignedTo: assignee.username,
          bookInWorkStatus: "Assigned",
          bookInAssignedDate: formattedIST(),
        });
        assignee.count++;
        assigned = true;
      }
      bookInCount = (bookInCount + 1) % availableEmps.length;
      attempts++;
    }

    if(!assigned){
      bookInAssignedCases.push(currentCase);
      bookInCount = (bookInCount + 1) % availableEmps.length;
    }
  }
  return bookInAssignedCases
}

export const fetchBookInAvailability = (clientAssignees, existingAllCases, role) => { 
  const today = new Date();

  const bookInAssignees = clientAssignees.filter((item) => !item.onLeave && item.level === role);
  let bookInAvailable = [];
  if (bookInAssignees && bookInAssignees.length > 0){
    bookInAssignees.forEach(assignee => {
      const bookInMax = assignee.target || 20
      const count = existingAllCases?.filter(item => 
        item.bookInAssignedTo === assignee.username 
        && !item.bookInCompletedAt 
        && item.bookInAssignedDate && item.bookInAssignedDate?.toISOString().split("T")[0] === today.toISOString().split("T")[0]).length;
      count ? bookInAvailable.push({ username: assignee.username, count, maxCount: bookInMax }) : bookInAvailable.push({ username: assignee.username, count:0, maxCount: bookInMax });
    })
  }  
  return bookInAvailable;
}

export const processCaseData = async (dataFromLL, createdBy, client) => {
  let casesToCreate = [];
  let casesToUpdate = []
  const importDetails = [];
  let blankRowsSkipped = 0;
  const seenIdentifiers = { receiptNumbers: new Set(), safetyReportIds: new Set(), caseNumbers: new Set() };

  const clientId = client.id;
  const hasTriage = client.showTriage;
  const hasBookIn = client.showBookIn;
  const toSkipClientCases = client.toSkipClientCases;

  const [openCasesRes, employeesRes, clientWfRes] = await Promise.all([
    fetchOpenCases(clientId, true),
    fetchAvailableEmployees(clientId),
    client.toSkipClientCases ? fetchAllClientWFCases(clientId) : []
  ]);

  const allEmployees = employeesRes.map(e => e?.dataValues) || []
  if(!allEmployees || allEmployees.length === 0){
    return {
      status: 400,
      error: 'No employees found for case assignment. Please add employees.',
      blankRowsSkipped: 0,
      importDetails: dataFromLL
        .filter(item => !isBlankRowItem(item))
        .map((item, index) => buildImportDetail(item, index + 2, clientId, "Skipped", `No employee allocation found for project/client ${client.name}`, createdBy, null, {}, {
          columnName: "Employee Tracker",
          currentValue: "(no employees configured)",
          correctionRequired: `Configure at least one active employee in Employee Tracker for project '${client.name}', then import again.`,
          expectedValue: "At least one active employee with an appropriate role in Employee Tracker",
          errorCategory: "ALLOCATION",
          errorSeverity: "Critical",
          validationStage: "EMPLOYEE_ALLOCATION",
          allocationAttempted: true
        }))
    };
  }

  let allOpenCases = openCasesRes?.map(cas => cas.dataValues)?.map(o => ({...o, casesOpen: getDaysOpen(o)})) || [];
  
  let [deAvailable, qrAvailabe, mrAvailable, triageesAvailable, reportingAvailable] = userAssignedCasesCount(allEmployees, allOpenCases, hasBookIn);

  let clientWorkFlowCasesMap = new Map();
  if(toSkipClientCases){   
    clientWorkFlowCasesMap = new Map(clientWfRes.map(cas => cas.dataValues)
      .map(item => [normalize(item.caseNumber), item]));
  }
  
  let newTriageCases = [];
  let triageCasesToUpdate = [];
  let unAssignedTriageCases = [];
  let activeCasesToClose = [];
  let clientWorkFlowCasesToUpdate = []

  let workFlowCasesFromLL = [];
  let workFlowCasesToUpdate = [];
  let workFlowCasesToCreate = [];

  let xml_NonXmlCasesToUpdate = new Map()
  let xmlCasesToCreate = new Map();
  let nonXMlCasesToCreate = new Map();

  for (const [index, item] of dataFromLL.entries()) {
  // dataFromLL.forEach(item => {
    const rowNumber = index + 2;

    if (isBlankRowItem(item)) {
      blankRowsSkipped++;
      continue;
    }

    let llCase = mapCaseToApiFormat(item, clientId);
    llCase.__importRowNumber = rowNumber;
    llCase.__rawImportRow = item;
    const caseStatusLL = llCase.caseStatus
    const normalizedCaseStatus = normalize(caseStatusLL)
    llCase.casesOpen = getDaysOpen(llCase);
    const caseNumber = normalize(llCase.caseNumber);
    console.log("[ImportLogs] row", rowNumber, {
      safetyReportId: llCase.safetyReportId,
      receiptNumber: llCase.rctNumber,
      workflow: caseStatusLL
    });

    // In-file duplicate detection — check before any Map or array processing
    const inFileReceipt = normalize(llCase.rctNumber);
    const inFileSafetyId = normalize(llCase.safetyReportId);
    const inFileCaseNum = normalize(llCase.caseNumber);
    let inFileDupColumn = null;
    let inFileDupValue = null;
    if (inFileReceipt && seenIdentifiers.receiptNumbers.has(inFileReceipt)) {
      inFileDupColumn = "Receipt#"; inFileDupValue = llCase.rctNumber;
    } else if (inFileSafetyId && seenIdentifiers.safetyReportIds.has(inFileSafetyId)) {
      inFileDupColumn = "Safety Report ID"; inFileDupValue = llCase.safetyReportId;
    } else if (inFileCaseNum && seenIdentifiers.caseNumbers.has(inFileCaseNum)) {
      inFileDupColumn = "Case Number"; inFileDupValue = llCase.caseNumber;
    }
    if (inFileDupColumn) {
      pushImportDetail(importDetails, item, rowNumber, clientId, "Duplicate",
        `${inFileDupColumn} ${inFileDupValue} appears more than once in the uploaded file`,
        createdBy, llCase, {}, {
          columnName: inFileDupColumn,
          currentValue: inFileDupValue,
          correctionRequired: "Remove the duplicate row from the uploaded file and import again.",
          expectedValue: `A unique ${inFileDupColumn} not already present in this file`,
          errorCategory: "DUPLICATE_IN_FILE",
          errorSeverity: "Warning",
          validationStage: "DUPLICATE_CHECK"
        });
      continue;
    }
    if (inFileReceipt) seenIdentifiers.receiptNumbers.add(inFileReceipt);
    if (inFileSafetyId) seenIdentifiers.safetyReportIds.add(inFileSafetyId);
    if (inFileCaseNum) seenIdentifiers.caseNumbers.add(inFileCaseNum);

    if(!caseStatusLL) {
      pushImportDetail(importDetails, item, rowNumber, clientId, "Skipped", "Required field missing: Case Status", createdBy, llCase, {}, {
        columnName: "Case Status",
        currentValue: "(blank)",
        correctionRequired: "Fill in the Case Status (WorkFlow Activity) column before importing again.",
        expectedValue: "Data Entry, Quality Review, Medical Review, Reporting, Intake and Assessment, Triage",
        errorCategory: "MANDATORY_FIELD",
        errorSeverity: "Critical",
        validationStage: "MANDATORY_FIELD"
      });
      continue;
    }
    
    let existingCase = findExistingImportCase(allOpenCases, llCase);
    const sameCaseStatus = existingCase && normalize(existingCase.caseStatus) === normalizedCaseStatus; 
    // const classifiedCases = classifyCases(mappedCases);
    if(sameCaseStatus && !clientWorkFlowCasesMap?.has(caseNumber)) {
      const dupInfo = duplicateReason(existingCase, llCase);
      pushImportDetail(importDetails, item, rowNumber, clientId, "Duplicate", dupInfo.reason, createdBy, llCase, {}, dupInfo);
      continue; // if case status is same, no update needed, skip to next case
    }

    if(hasBookIn){
      llCase.code = sourceBasedClassification(llCase)
    }

    if(normalizedCaseStatus?.includes('triage') || normalizedCaseStatus === 'review'){
      if(hasTriage){
        if(existingCase){
          const wCase = updatedCaseFields(existingCase, caseStatusLL);
          wCase.__importRowNumber = rowNumber;
          wCase.__rawImportRow = item;
          if(!wCase.triageAssignedTo){
            unAssignedTriageCases.push(wCase);
          }else{
            triageCasesToUpdate.push(wCase);
          }
        }else{
          const caseToCreate = createdNameDate(llCase, createdBy);
           caseToCreate.__importRowNumber = rowNumber;
           caseToCreate.__rawImportRow = item;
           newTriageCases.push(caseToCreate);
        }
      } else {
        pushImportDetail(importDetails, item, rowNumber, clientId, "Skipped",
          "Triage workflow is not enabled for the selected client/project",
          createdBy, llCase, {}, {
            columnName: "WorkFlow Activity",
            currentValue: llCase.caseStatus,
            correctionRequired: "Contact your administrator to enable Triage for this project, or select a client/project that supports Triage workflow.",
            expectedValue: "A client/project with Triage workflow enabled",
            errorCategory: "CLIENT_CONFIG",
            errorSeverity: "Critical",
            validationStage: "WORKFLOW_VALIDATION"
          });
        continue;
      }
    }else if(normalizedCaseStatus === 'intake and assessment' && hasBookIn){

      processIntakeCases(llCase, xml_NonXmlCasesToUpdate, xmlCasesToCreate, nonXMlCasesToCreate, existingCase, createdBy, hasTriage)

    }else if(normalizedCaseStatus === 'intake and assessment'){
      pushImportDetail(importDetails, item, rowNumber, clientId, "Skipped", "Intake and Assessment workflow is not enabled for this client", createdBy, llCase, {}, {
        columnName: "WorkFlow Activity",
        currentValue: llCase.caseStatus,
        correctionRequired: "Contact your administrator to enable Book In for this project, or use a different workflow value.",
        expectedValue: "Data Entry, Quality Review, Medical Review, Reporting, Triage",
        errorCategory: "CLIENT_CONFIG",
        errorSeverity: "Critical",
        validationStage: "WORKFLOW_VALIDATION"
      });
      continue;

    }else if(!normalizedCaseStatus?.includes('triage')){
      const caseNumber = normalize(llCase.caseNumber);
      const clientWorkFlowCase = clientWorkFlowCasesMap?.get(caseNumber);
      if(existingCase){
        if(normalize(existingCase.caseStatus) === 'bookin') {
          pushImportDetail(importDetails, item, rowNumber, clientId, "Skipped", "Existing Book In case will be handled in Book In workflow", createdBy, llCase, {}, {
            columnName: "WorkFlow Activity",
            currentValue: llCase.caseStatus,
            correctionRequired: "No action needed — this case is already in the Book In workflow and will be processed from the Book In page.",
            expectedValue: "N/A",
            errorCategory: "DATA_QUALITY",
            errorSeverity: "Info",
            validationStage: "WORKFLOW_VALIDATION"
          });
          continue;
        }
          const wCase = updatedCaseFields(existingCase, caseStatusLL);
          wCase.__importRowNumber = rowNumber;
          wCase.__rawImportRow = item;
          if(!wCase.isCaseOpen){
            activeCasesToClose.push(wCase);
          }else if(toSkipClientCases && clientWorkFlowCasesMap.has(caseNumber)){
            const isDE_QR = ['data entry', 'quality review'].includes(normalizedCaseStatus);
              if(isDE_QR){
                console.log("Skipping assignment/Un-assigning for client case - ", caseNumber);
                wCase.de = null
                wCase.qr = null
                wCase.assignedDateDe = null
                wCase.assignedDateQr = null
                wCase.deStatus = null
                wCase.qrStatus = null
                casesToUpdate.push(wCase);
              }else{
                  clientWorkFlowCasesToUpdate.push({...clientWorkFlowCase, isCaseOpen: false});
              }
          }else {
            workFlowCasesToUpdate.push(wCase);
          }
      }else{
        if(caseStatusLL !== 'Closed' && caseStatusLL !== 'Archival' && caseStatusLL !== 'Case Archival' && caseStatusLL !== 'Exit') {
            const caseToCreate = createdNameDate(llCase, createdBy);
            caseToCreate.__importRowNumber = rowNumber;
            caseToCreate.__rawImportRow = item;
            workFlowCasesToCreate.push(caseToCreate);
        }else{
          pushImportDetail(importDetails, item, rowNumber, clientId, "Skipped", `Invalid status value: ${caseStatusLL}`, createdBy, llCase, {}, {
            columnName: "Case Status",
            currentValue: caseStatusLL,
            correctionRequired: "Remove rows with status Closed/Archival/Exit if you do not intend to import them, or change the Case Status to an active workflow value.",
            expectedValue: "Data Entry, Quality Review, Medical Review, Reporting, Intake and Assessment, Triage",
            errorCategory: "DATA_QUALITY",
            errorSeverity: "Info",
            validationStage: "WORKFLOW_VALIDATION"
          });
        }
      }
    }
  }
// );
  
  let unAssignedActiveCases = allOpenCases.length ? getUnAssignedCases(allOpenCases, toSkipClientCases, clientWorkFlowCasesMap) : [];

  if(hasTriage){
    const triageCasesToConsiderForAssignment = allOpenCases.filter(item => 
          (item.caseStatus === 'Review' || item.caseStatus?.toLowerCase().includes('triage')) 
          && !item.triageAssignedTo) || [];

    const triageLLIds = new Set([...unAssignedTriageCases].map(item => item?.id));
    const filteredToolTriageCasesForAssignment = triageCasesToConsiderForAssignment.length ? 
          triageCasesToConsiderForAssignment?.filter(item => !triageLLIds.has(item.id)) : [];

    const combinedTriageCasesForAssignment = [...filteredToolTriageCasesForAssignment, ...unAssignedTriageCases];
    
    const assignedTriageCases = assignRoundRobin(triageesAvailable, combinedTriageCasesForAssignment, {userField: 'triageAssignedTo', statusField: 'triageStatus', assignedDateField: 'triageAssignedAt'});


    const assignedNewTriageCases = assignRoundRobin(triageesAvailable, newTriageCases, {userField: 'triageAssignedTo', statusField: 'triageStatus', assignedDateField: 'triageAssignedAt'});

    casesToCreate = [...casesToCreate, ...assignedNewTriageCases];
    casesToUpdate = [...casesToUpdate, ...assignedTriageCases, ...triageCasesToUpdate];
  }

  if(hasBookIn){

    const bookInCasesToConsiderForAssignment = allOpenCases.length ? allOpenCases.filter(item => item.caseStatus === 'Intake and Assessment'
          && !item.bookInAssignedTo && item.bookInType && ['xml', 'non-xml'].includes(item.bookInType.toLowerCase())) : [];

    const xml_NonXmlCasesToUpdateLL = Array.from(xml_NonXmlCasesToUpdate.values())

    const bookInLLIds = new Set(xml_NonXmlCasesToUpdateLL.map(item => item.id));
    const filteredToolCasesForBookInAssignment = bookInCasesToConsiderForAssignment?.filter(item => !bookInLLIds.has(item.id)) || [];

    const combinedBookInCasesForAssignment = [...filteredToolCasesForBookInAssignment, ...xml_NonXmlCasesToUpdateLL];
    
    let bookInXmlAvailable = fetchBookInAvailability(allEmployees, allOpenCases,'Book In/XML')
    let bookInNonXmlAvailable = fetchBookInAvailability(allEmployees, allOpenCases,'Book In/Non-XML')

    const {xml_nonXmlUpdate, xml_nonXmlToCreate} = assignIntakeAssCases(combinedBookInCasesForAssignment, xmlCasesToCreate, 
          nonXMlCasesToCreate, bookInXmlAvailable, bookInNonXmlAvailable);
    casesToUpdate = [...casesToUpdate, ...xml_nonXmlUpdate];
    casesToCreate = [...casesToCreate, ...xml_nonXmlToCreate];
  }

  let unAssignedExistingCases = unAssignedActiveCases; //
  if(workFlowCasesToUpdate.length > 0){
      const unAssignedExistingCasesLL = getUnAssignedCases(workFlowCasesToUpdate, toSkipClientCases, clientWorkFlowCasesMap);

      if(unAssignedExistingCasesLL.length > 0){
        const llIds = new Set(unAssignedExistingCasesLL.map(item => item.id));

        const filteredToolCases = unAssignedActiveCases.filter(
          item => !llIds.has(item.id)
        );

        unAssignedExistingCases = [
          ...unAssignedExistingCasesLL,
          ...filteredToolCases
        ];

      }
  }

  if(unAssignedExistingCases.length > 0){
    const sortedUnAssignedExistingCases = sortedCasesOnPriority(unAssignedExistingCases, hasBookIn, hasTriage);

    const classifiedUnAssignedCasesToUpdate = classifyCases(sortedUnAssignedExistingCases || []);

    const assignedDECasesToUpdate = assignRoundRobin(deAvailable, classifiedUnAssignedCasesToUpdate?.dataEntry, {userField: 'de', statusField: 'deStatus', assignedDateField: 'assignedDateDe'});

    const assignedQRCasesToUpdate = assignRoundRobin(qrAvailabe, classifiedUnAssignedCasesToUpdate?.qualityReview, {userField: 'qr', statusField: 'qrStatus', assignedDateField: 'assignedDateQr'});

    const assignedMRCasesToUpdate = assignRoundRobin(mrAvailable, classifiedUnAssignedCasesToUpdate?.medicalReview, {userField: 'mr', statusField: 'mrStatus', assignedDateField: 'assignedDateMr'});

    const assignedReportingCasesToUpdate = assignRoundRobin(reportingAvailable, classifiedUnAssignedCasesToUpdate?.reporting, {userField: 'reportingAssignedTo', statusField: 'reportingStatus', assignedDateField: 'reportingAssignedAt'});

    const assignedExistingCasesToUpdate = workFlowCasesToUpdate.filter(wCase => !unAssignedExistingCases.some(u => normalize(u.caseNumber) === normalize(wCase.caseNumber)));

    casesToUpdate = [...casesToUpdate, ...assignedExistingCasesToUpdate, ...assignedDECasesToUpdate, ...assignedQRCasesToUpdate, ...assignedMRCasesToUpdate, ...assignedReportingCasesToUpdate]
  }

  if(hasBookIn && workFlowCasesToCreate?.length > 0){
    // const excludedCasesToCreate = workFlowCasesToCreate.filter(wCase => 
    //   toSkipClientCases && clientWorkFlowCasesMap.has(normalize(wCase.caseNumber)) ? !['data entry', 'quality review'].includes(normalize(wCase.caseStatus)) : true); //Not required for bookIn
    
    const sortedWorkFlowCasesToCreate = sortedCasesOnPriority(workFlowCasesToCreate, hasBookIn, hasTriage);

    const classifiedCasesToCreate = classifyCases(sortedWorkFlowCasesToCreate || []);

    const assignedDECasesToCreate = assignRoundRobin(deAvailable, classifiedCasesToCreate?.dataEntry, {userField: 'de', statusField: 'deStatus', assignedDateField: 'assignedDateDe'});

    const assignedQRCasesToCreate = assignRoundRobin(qrAvailabe, classifiedCasesToCreate?.qualityReview, {userField: 'qr', statusField: 'qrStatus', assignedDateField: 'assignedDateQr'});

    const assignedMRCasesToCreate = assignRoundRobin(mrAvailable, classifiedCasesToCreate?.medicalReview, {userField: 'mr', statusField: 'mrStatus', assignedDateField: 'assignedDateMr'});

    const assignedReportingCasesToCreate = assignRoundRobin(reportingAvailable, classifiedCasesToCreate?.reporting, {userField: 'reportingAssignedTo', statusField: 'reportingStatus', assignedDateField: 'reportingAssignedAt'});

    casesToCreate = [...casesToCreate, ...assignedDECasesToCreate, ...assignedQRCasesToCreate, ...assignedMRCasesToCreate, ...assignedReportingCasesToCreate];
  }

  const createdCasesCount = await postNewCases(casesToCreate);
  const updatedCasesCount = await updateCase([...casesToUpdate, ...activeCasesToClose]);

  if(toSkipClientCases && clientWorkFlowCasesToUpdate.length > 0){
    await bulkUpdateClientWorkFlowCases(clientWorkFlowCasesToUpdate, createdBy);
  }
  const importedFileRows = [...casesToCreate, ...casesToUpdate, ...activeCasesToClose]
    .filter((item) => item.__importRowNumber);
  importedFileRows.forEach((item) => {
    const assigned = getAssignedImportInfo(item);
    const norm = item.__statusNormalized;
    const baseReason = assigned.assignedTo ? "Imported and assigned" : "Imported without available assignee";
    const reason = norm ? `${baseReason}. Case Status normalized from '${norm.from}' to '${norm.to}'.` : baseReason;
    const errorInfo = norm
      ? { allocationAttempted: true, errorCategory: "CLIENT_CONFIG", errorSeverity: "Warning", validationStage: "STATUS_NORMALIZATION", columnName: "Case Status", currentValue: norm.from, expectedValue: norm.to, correctionRequired: `Update the CSV 'Case Status' column to '${norm.to}' for this client to avoid this warning in future imports.` }
      : { allocationAttempted: true };
    pushImportDetail(importDetails, item.__rawImportRow || item, item.__importRowNumber, clientId, "Imported", reason, createdBy, item, assigned, errorInfo);
  });
  console.log("[ImportLogs] processCaseData detail rows prepared:", importDetails.length);

  return { created: createdCasesCount, updated: updatedCasesCount, importDetails, blankRowsSkipped };
}

const pushImportDetail = (importDetails, rawRow, rowNumber, clientId, status, reason, importedBy, mappedCase, assigned = {}, errorInfo = {}) => {
  const detail = buildImportDetail(rawRow, rowNumber, clientId, status, reason, importedBy, mappedCase, assigned, errorInfo);
  console.log("[ImportLogs] row decision", {
    rowNumber: detail.rowNumber,
    safetyReportId: detail.safetyReportId,
    receiptNumber: detail.receiptNumber,
    decision: detail.importResult,
    reason: detail.reason,
    columnName: detail.columnName,
    correctionRequired: detail.correctionRequired
  });
  importDetails.push(detail);
};

const findExistingImportCase = (allOpenCases, llCase) => {
  const caseNumber = normalize(llCase.caseNumber);
  const safetyReportId = normalize(llCase.safetyReportId);
  const receiptNumber = normalize(llCase.rctNumber);
  return allOpenCases?.find(c =>
    (caseNumber && normalize(c.caseNumber) === caseNumber)
    || (safetyReportId && normalize(c.safetyReportId) === safetyReportId)
    || (receiptNumber && normalize(c.rctNumber) === receiptNumber)
  );
};

const duplicateReason = (existingCase, llCase) => {
  const base = { errorCategory: "DUPLICATE", errorSeverity: "Info", validationStage: "DUPLICATE_CHECK" };
  if (llCase.safetyReportId && normalize(existingCase?.safetyReportId) === normalize(llCase.safetyReportId)) {
    return {
      ...base,
      reason: `Safety Report ID already exists: ${llCase.safetyReportId}`,
      columnName: "Safety Report ID",
      currentValue: llCase.safetyReportId,
      correctionRequired: "Remove this row from the file. The case already exists in SafeTrack. To update it, use the Edit function instead of importing again.",
      expectedValue: "A unique Safety Report ID not already present in SafeTrack"
    };
  }
  if (llCase.caseNumber && normalize(existingCase?.caseNumber) === normalize(llCase.caseNumber)) {
    return {
      ...base,
      reason: "Case already exists with same case number and active workflow",
      columnName: "Case Number",
      currentValue: llCase.caseNumber,
      correctionRequired: "Remove this row from the file. The case already exists in SafeTrack. To update it, use the Edit function instead of importing again.",
      expectedValue: "A unique Case Number not already present in SafeTrack"
    };
  }
  if (llCase.rctNumber && normalize(existingCase?.rctNumber) === normalize(llCase.rctNumber)) {
    return {
      ...base,
      reason: `Receipt number already exists: ${llCase.rctNumber}`,
      columnName: "Receipt#",
      currentValue: llCase.rctNumber,
      correctionRequired: "Remove this row from the file. The receipt number already exists in SafeTrack.",
      expectedValue: "A unique Receipt Number not already present in SafeTrack"
    };
  }
  return {
    ...base,
    reason: "Duplicate record already exists",
    columnName: "Case Number / Safety Report ID / Receipt#",
    currentValue: llCase.caseNumber || llCase.safetyReportId || llCase.rctNumber || "(unknown)",
    correctionRequired: "Remove this duplicate row from the file or update the existing case instead of importing again.",
    expectedValue: "Unique identifiers not already present in SafeTrack"
  };
};

const buildImportDetail = (rawRow, rowNumber, clientId, status, reason, importedBy, mappedCase, assigned = {}, errorInfo = {}) => ({
  rowNumber,
  receiptNumber: mappedCase?.rctNumber || rawRow["Receipt#"] || rawRow["Receipt Number"] || null,
  caseNumber: mappedCase?.caseNumber || rawRow["AER#"] || rawRow["Case Number"] || rawRow["Case ID"] || rawRow["Case Num"] || null,
  authorityNumber: mappedCase?.authorityNumber || rawRow["Authority number"] || null,
  safetyReportId: mappedCase?.safetyReportId || rawRow["Safety Report ID"] || rawRow["Safety report ID"] || rawRow["Safety reportID"] || null,
  uniqueReference: mappedCase?.caseNumber || mappedCase?.authorityNumber || mappedCase?.safetyReportId || rawRow["Receipt#"] || null,
  projectId: clientId,
  clientId,
  source: mappedCase?.Source || rawRow.Source || null,
  pageSource: "All Cases",
  workflowActivity: rawRow["WorkFlow Activity"] || rawRow["Workflow Activity"] || mappedCase?.caseStatus || null,
  fileStatus: rawRow.Status || rawRow.status || null,
  importResult: status,
  status,
  assignedTo: assigned.assignedTo || null,
  assignedWorkflow: assigned.assignedWorkflow || null,
  reason,
  columnName: errorInfo.columnName || null,
  currentValue: errorInfo.currentValue !== undefined ? String(errorInfo.currentValue) : null,
  expectedValue: errorInfo.expectedValue || null,
  correctionRequired: errorInfo.correctionRequired || null,
  errorCategory: errorInfo.errorCategory || null,
  errorSeverity: errorInfo.errorSeverity || null,
  validationStage: errorInfo.validationStage || null,
  allocationAttempted: typeof errorInfo.allocationAttempted === 'boolean' ? errorInfo.allocationAttempted : false,
  allocationFailReason: errorInfo.allocationFailReason || null,
  errorMessage: status === "Failed" ? reason : null,
  createdCaseId: mappedCase?.id || null,
  rawReference: rawRow,
  importedBy,
  importedAt: formattedIST()
});

const getAssignedImportInfo = (item) => {
  if (item?.bookInAssignedTo) return { assignedTo: item.bookInAssignedTo, assignedWorkflow: "BookIn" };
  if (item?.triageAssignedTo) return { assignedTo: item.triageAssignedTo, assignedWorkflow: "Triage" };
  if (item?.de) return { assignedTo: item.de, assignedWorkflow: "DE" };
  if (item?.qr) return { assignedTo: item.qr, assignedWorkflow: "QR" };
  if (item?.mr) return { assignedTo: item.mr, assignedWorkflow: "MR" };
  if (item?.reportingAssignedTo) return { assignedTo: item.reportingAssignedTo, assignedWorkflow: "Reporting" };
  return { assignedTo: null, assignedWorkflow: null };
};

const assignIntakeAssCases = (xml_NonXmlCasesToUpdate, xmlCasesToCreate, nonXMlCasesToCreate, bookInXmlAvailable, bookInNonXmlAvailable) => {
    let xml_nonXmlUpdate = []
    let xml_nonXmlToCreate = [];
    if(xml_NonXmlCasesToUpdate.length > 0){
      const sortedCasesToUpdate = xml_NonXmlCasesToUpdate.sort((a, b) => b.casesOpen - a.casesOpen);
       const classifiedCases = classifyCases(sortedCasesToUpdate);
       const xmlCases = classifiedCases?.xml?.filter((xc) => !xc.bookInAssignedTo);       
       const nonXmlCases = classifiedCases?.nonXml?.filter((xc) => !xc.bookInAssignedTo);
       xml_nonXmlUpdate = [...assignBookInCases(xmlCases, bookInXmlAvailable), ...assignBookInCases(nonXmlCases, bookInNonXmlAvailable), ...classifiedCases?.xml?.filter((xc) => xc.bookInAssignedTo), ...classifiedCases?.nonXml?.filter((xc) => xc.bookInAssignedTo)]
    }

    if(xmlCasesToCreate.size > 0){
       xml_nonXmlToCreate = [
          ...xml_nonXmlToCreate, 
          ...assignBookInCases(Array.from(xmlCasesToCreate.values()).sort((a, b) => b.casesOpen - a.casesOpen), bookInXmlAvailable)]
    }
    if(nonXMlCasesToCreate.size > 0){
       xml_nonXmlToCreate = [
          ...xml_nonXmlToCreate, 
          ...assignBookInCases(Array.from(nonXMlCasesToCreate.values()).sort((a, b) => b.casesOpen - a.casesOpen), bookInNonXmlAvailable)]
    }
    return {xml_nonXmlUpdate, xml_nonXmlToCreate};
}

const processIntakeCases = (intakeAssCase, xml_NonXmlCasesToUpdate, xmlCasesToCreate, nonXMlCasesToCreate, activeBookInCase, createdBy, hasTriage) => {
    if(intakeAssCase.caseStatus?.toLowerCase().trim() === 'intake and assessment'){
      const key = intakeAssCase.caseNumber || intakeAssCase.rctNumber
      const code = sourceBasedClassification(intakeAssCase);
      const caseStatus = hasTriage ? 'Intake and Assessment' : 'BookIn';
      const normalized = caseStatus !== intakeAssCase.caseStatus
        ? { __statusNormalized: { from: intakeAssCase.caseStatus, to: caseStatus } }
        : {};

      if(activeBookInCase){
        xml_NonXmlCasesToUpdate.set(key, {
          ...activeBookInCase,
          caseStatus,
          code,
          __importRowNumber: intakeAssCase.__importRowNumber,
          __rawImportRow: intakeAssCase.__rawImportRow,
          ...normalized
        })
      }else {
        if(code){
          if(xmlSources.includes(code)){
            const value = {...intakeAssCase, caseStatus, bookInType : 'xml', code, createdOn: formattedIST(), createdBy: createdBy || null, ...normalized}
            xmlCasesToCreate.set(key, value)
          }else if(nonXmlSources.includes(code)){
            const value = {...intakeAssCase, caseStatus, bookInType : 'non-xml', code, createdOn: formattedIST(), createdBy: createdBy || null, ...normalized}
            nonXMlCasesToCreate.set(key, value)
          }
        }
      }
    }
}

const sourceBasedClassification = (intakeAssCase) => {
    let code =  null;
    const studyType = intakeAssCase.studyType?.toLowerCase().trim();
    const senderOrgCode = intakeAssCase.senderOrganizationCode?.toLowerCase().trim();
    const safetyReportId = intakeAssCase.safetyReportId?.toLowerCase().trim();
    const coi = intakeAssCase.COI?.toLowerCase().trim(); //COI - Reporter Country field

    // Determine code
    if (studyType === 'clinical trials') {
      code = 'Clinical trials'
    } else if (senderOrgCode === 'ev human') {
      code = 'L2A';
    } else if (senderOrgCode === 'mlm') {
      code = 'MLM';
    } else if (senderOrgCode === 'mhpd') {
      code = 'MHPD';
    } else if (safetyReportId?.startsWith('gb-')) {
      code = 'MHRA';
    } else if (safetyReportId?.startsWith('lslp')) {
      code = 'Literature';
    } else if (coi === 'china') {
      code = 'China HA';
    } else if (coi === 'usa' || coi === 'united states of america' || coi === 'canada') {
      code = 'NAG/MICC';
    } else if (safetyReportId?.includes('amgen')) {
      code = 'Amgen';
    } else if (safetyReportId?.includes('drl-usa') || safetyReportId?.includes('drl-canada')) {
      code = 'NAG';
    } else if (coi) {
      code = 'I&EM, EU';
    }
    if(!code) code = 'I&EM, EU';
    return code?.trim();
}

const updatedCaseFields = (activeCase, statusFromLL) => {
  activeCase.casesOpen = getDaysOpen(activeCase)
   if(statusFromLL === 'Data Entry' || statusFromLL === 'Full Data Entry'){
      activeCase.triageCompletedAt = activeCase.triageCompletedAt || formattedIST()
    }else if(statusFromLL === 'Quality Review'){
      activeCase.completedDateDE =  activeCase.completedDateDE || formattedIST()
    }else if(statusFromLL === 'Medical Review'){
      activeCase.completedDateQR = activeCase.completedDateQR || formattedIST()
    }else if(aboveReporting.includes(statusFromLL)){
      activeCase.completedDateMr = activeCase.completedDateMr || formattedIST()
    }else if(statusFromLL === 'Closed' || statusFromLL === 'Archival' || statusFromLL === 'Case Archival' || statusFromLL === 'Exit'){            
      activeCase.reportingCompletedAt = activeCase.caseStatus === 'Quality Review' ? activeCase.reportingCompletedAt : activeCase.reportingCompletedAt || formattedIST()
      activeCase.isCaseOpen = false
    }
    
  activeCase.caseStatus = statusFromLL
  return activeCase
}

const aboveReporting = ['Reporting', 'Distribute', 'Distribute Transit', 'Final Review', 'Minor Change', 'Supplemental Review', 'Translation', 'Case Deletion']

const getUnAssignedCases = (cases, toSkipClientCases, clientWorkFlowCasesMap) => {
  if(!cases || cases.length === 0) return [];
  return cases.filter(wCase => {
        if(toSkipClientCases && clientWorkFlowCasesMap.has(normalize(wCase.caseNumber)) && ['data entry', 'quality review'].includes(normalize(wCase.caseStatus))){
          return false;
        }else if(
                (normalize(wCase.caseStatus)?.includes("data entry") && !wCase.de)
                || (normalize(wCase.caseStatus) === "quality review" && !wCase.qr) 
                || (normalize(wCase.caseStatus) === "medical review" && !wCase.mr) 
                || (["Supplemental Review", "Translation", "Final Review" ,"Distribute Transit", "Distribute", "Reporting"].includes(wCase.caseStatus) 
                    && !wCase.reportingAssignedTo) 
              ) {
                return true;
              }
        return false;
      }) || [];

}
