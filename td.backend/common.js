export const formattedIST = (value) => {
  const date = value ? new Date(value) : new Date();
  const istDate = value ? date : new Date(date.getTime() + (5.5 * 60 * 60 * 1000)); // UTC + 5:30
  const formattedIST = istDate.toISOString()
  return formattedIST;
};

export const dateOnlyIST = (value) => {
  const date = value ? new Date(value) : new Date();
  const istDate = new Date(date.getTime() + (5.5 * 60 * 60 * 1000)); // UTC + 5:30
  const ist = istDate.toISOString();
  return ist;
};

export const mapCaseToApiFormat = (item, id) => ({
  project_id: parseInt(id),
  casesOpen: item["Cases open"] || item["Days open"] || 0,
  rctNumber: item["RCT Number"] || item["Receipt#"] || Object.entries(item).find(([key]) => key.includes('Receipt#'))?.[1] || null,//new
  caseNumber: item["AER#"] || item["Case Number"] || item["Case ID"] || item["Case Num"] || Object.entries(item).find(([key]) => key.includes('Case Num'))?.[1]|| null,
  inital_fup: item["Initial/FUP/FUP to Open (FUOP)"] || item["Initial/FUP"] || item["Assessed"] || null,
  ird_frd: item["IRD/FRD"] || item["IRD"] 
    ? parseExcelDate(item["IRD/FRD"] || item["IRD"]) 
    : parseExcelDate(item["Case Initial Receipt Date"]) || parseExcelDate(item["ird/frd"]) || parseExcelDate(item["Initial Received Date"]) || null,
  "frd": item["FRD"] ? parseExcelDate(item["FRD"]) : parseExcelDate(item["Case Followup Receipt Date"]) || parseExcelDate(item["Latest Received Date"])  || null,
  assignedDateDe: item["Assigned Date (DE)"] ? item["Assigned Date (DE)"] : null,
  completedDateDE: null,
  de: item["DE"] || item['de'] || null,
  assignedDateQr: item["Assigned Date (QR)"] ? item["Assigned Date (QR)"] : null,
  completedDateQR: null,
  qr: item["QR"] || item["qr"] || null,
  assignedDateMr: item["Assigned Date (MR)"] ? item["Assigned Date (MR)"] : null,
  completedDateMr: null,
  mr: item["MR"] || item["mr"] || null,
  caseStatus: item["Case Status"] || item["Case status"] || item["case status"] || item["WorkFlow Activity"] || null,
  reportability: item["Reportability"] || item["reportability"] || null,
  seriousness: item["Seriousness"] ||  item["Case seriousness"] || item["seriousness"] || item["Case Seriousness"] || item['Case Seriousness?'] || null,
  live_backlog: item["Live/backlog"] || null,
  comments: item["Comments"] || item["Comments_1"] || item['Comment'] || null,
  Comment2: item["Comment2"] || item["Comments2"] || null,
  isCaseOpen: true,
  DestinationForReporting: item["Destination for Reporting"] || item["Destination for reporting"] || null,
  ReportingComment: item["Reporting Comment"] || null,
  SDEAObligation: item["SDEA Obligation"] || item["SDEA obligation"] || null,
  Source: item["Source"] || null,
  ReportType: item["Case Report Type"] || item["Report Type"] || item["Report type"] || item['Type of report'] || item['Type of Report'] || item['Type Of Report'] ||  null,
  XML_Non_XML: item["XML/Non-XML"] || null,
  ORD: item["ORD"] || null,
  Country: item["Country"] || null,
  Partner: item["Partner"] || null,
  createdOn: item.createdOn || formattedIST(),
  authorityNumber: item["Authority number"] || null,
  safetyReportId: item["Safety Report ID"] || item['Safety report ID'] || item['Safety reportID'] || item["Safety reportid"] || null,
  validity: item["Validity"] || item["validity"] || null,
  literatureCitation: item["Literature Citation"] || item["literature citation"]|| item["Literature citation"]|| item["Literaturecitation"] || null,
  linkedDeactivations: item["Linked Deactivations"] || item["Linked deactivations"] || item["linked deactivations"] || item["Linkeddeactivations"] || item["linkeddeactivations"] || null,
  bookInDate: item["Bookin Date"] ? parseExcelDate(item["Bookin Date"]) : null,
  bookInReceivedDate: parseExcelDate(item["Book In Received Date"]) || parseExcelDate(item['Receive Date']) || parseExcelDate(item["Receive date"]) || parseExcelDate(item["receive date"]) || null,
  manualBookIn: item["Manual Book In"] || item["Manual bookin"] || item["Manual Bookin"] || item["Manual BookIn"] || null,
  bookInAssignedDate: item["Book In Assigned Date"] ? parseExcelDate(item["Book In Assigned Date"]) : null,
  bookInStartedAt: item["Book In Started At"] ? parseExcelDate(item["Book In Started At"]) : null,
  bookInCompletedAt: item["Book In Completed At"] ? parseExcelDate(item["Book In Completed At"]) : null,
  bookInWorkStatus: item["Book In Work Status"] || null,
  bookInType: item["Book In Type"] || null,
  OM_ID: item["OM_ID"] || null,
  case_is_from: item["case_is_from"] || null,
  subjectLine: item["subjectLine"] || null,
  title_of_the_article: item["title_of_the_article"] || null,
  bookInAssignedTo: item["Associate"] || null,
  bookInReceiptDate: parseExcelDate(item["bookInReceiptDate"]),
  bookInDueDate: item["bookInDueDate"] ? parseExcelDate(item["bookInDueDate"]) : parseExcelDate(item["Case Due Date"]),
  activityDueDate: parseExcelDate(item["Activity Due Date"]),
  bookInStatus: item["bookInStatus"] || null,
  no_of_cases_created: item["no_of_cases_created"] || 0,
  TAT_date: item["TAT_date"] ? parseExcelDate(item["TAT_date"]) : null,
  allocation_Received_on: item["allocation_Received_on"] ? parseExcelDate(item["allocation_Received_on"]) : null,
  COI: item["COI"] ||  item["coi"] || item["Reporter Country"] || null,
  suspect_drug: item["suspect_drug"] || item['suspect'] || item['Suspect'] || null,
  event: item["event"] || null,
  LOE: item["LOE"] || item["loe"] || item['LOE'] || null,
  PQC: item["PQC"] || item["pqc"] || item['PQC'] || null,
  openWorkflow: item["openWorkflow"] || item["Open workflow"] || item["Open Workflow"] || item["open workflow"] || null,
  submissionDueDate: parseExcelDate(item["Submission Due Date"]),
  senderOrganizationCode: item["Sender Organization as Coded"] || null,
  studyType: item["Study Type"] || null,
});

export const parseExcelDate = (value) => {
  if(!value) return null;
  if (typeof value === "number") {
    const date = XLSX.SSF.parse_date_code(value);
    if (!date) return null;
    const iso = formattedIST(Date.UTC(date.y, date.m - 1, date.d))
    return iso
  }
  if (value instanceof Date) {        
    return formattedIST(value)
  }
  
if (typeof value === "string") {
    // Check if string looks like a date
    const date = new Date(value);    
    const parsedDate = new Date(date.getTime() + (5.5 * 60 * 60 * 1000))
    if (!isNaN(parsedDate)) {
      return parsedDate.toISOString()
    }
  }
  return value;
};

export const getDaysOpen = (row) => {
  if (row.frd || row.ird_frd) {
    const today = new Date();
    const irdFrdData = new Date(row.frd || row.ird_frd);
    
    const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const ird_frdMidnight = new Date(irdFrdData.getFullYear(), irdFrdData.getMonth(), irdFrdData.getDate());

    const numberOfDaysCaseOpen = Math.floor((todayMidnight - ird_frdMidnight) / (1000 * 60 * 60 * 24));
    return numberOfDaysCaseOpen;
  }
  return null;
};

export const modifiedNameDate = (item, modifiedBy) => {
  item.modifiedOn = formattedIST();
  item.modifiedBy = modifiedBy;
  return item;
}

export const createdNameDate = (item, createdBy) => {
  item.createdOn = formattedIST();
  item.createdBy = createdBy;
  return item;
}

export const userAssignedCasesCount = (clientAssignees, existingAllCases, target, hasBookIn) => {
  
  const deAssignees = clientAssignees.filter((item) => item.level?.toLowerCase() === "data entry" && !item.onLeave);
  
  let deAvailable = [];
  const today = new Date().toISOString().split("T")[0];
  const someCase = [existingAllCases?.find(item => item.assignedDateDe)?.assignedDateDe, 
    existingAllCases?.find(item => item.assignedDateDe)?.assignedDateDe.toISOString().split("T")[0]]
  if(deAssignees && deAssignees.length > 0){
    deAssignees.forEach(assignee => {
      let maxCount = assignee.target === null ? 8 : assignee.target 
      const count = existingAllCases?.filter(item => item.de === assignee.username && item.assignedDateDe?.toISOString().split("T")[0] === today).length;
      if(assignee.assignTriage){
        maxCount = assignee.target === null ? 4 : assignee.target
      }
      count ? 
          deAvailable.push({ username: assignee.username, count, maxCount: maxCount }) 
          : deAvailable.push({ username: assignee.username, count: 0, maxCount: maxCount });
    });
  }

  const qrAssignees = clientAssignees.filter((item) => item.level?.toLowerCase() === "quality review" && !item.onLeave);
  let qrAvailabe = [];

  if (qrAssignees && qrAssignees.length > 0){
    
    qrAssignees.forEach(assignee => {
      let qrMaxCount = assignee.target === null ? hasBookIn ? 12 : 15 : assignee.target
      const count = existingAllCases?.filter(item => item.qr === assignee.username && item.assignedDateQr?.toISOString().split("T")[0] === today).length;
      count 
        ? qrAvailabe.push({ username: assignee.username, count, maxCount: qrMaxCount }) 
        : qrAvailabe.push({ username: assignee.username, count: 0, maxCount: qrMaxCount });
    });
  }

  const mrAssignees = clientAssignees.filter((item) => item.level?.toLowerCase() === "medical review" && !item.onLeave);
  let mrAvailable = [];
  if (mrAssignees && mrAssignees.length > 0){
    mrAssignees.forEach(assignee => {
      let mrMaxCount = assignee.target ? assignee.target : Infinity
      const count = existingAllCases?.filter(item => 
        item.mr === assignee.username 
        && !item.completedDateMR 
        && item.assignedDateMr?.toISOString().split("T")[0] === today).length;
      count 
        ? mrAvailable.push({ username: assignee.username, count, maxCount: mrMaxCount }) 
        : mrAvailable.push({ username: assignee.username, count: 0, maxCount: mrMaxCount });
    });
  }

  const triageAssignees = clientAssignees.filter((item) => item.assignTriage && !item.onLeave);    
  let triageesAvailable = [];

  if (triageAssignees && triageAssignees.length > 0){
    triageAssignees.forEach(assignee => {
      const triageMax = assignee.triageTarget === null ? 40 : assignee.triageTarget 
      const count = existingAllCases?.filter(item => 
        item.triageAssignedTo === assignee.username 
        && !item.triageCompletedAt 
        && item.triageAssignedAt?.toISOString().split("T")[0] === today).length;
      count 
        ? triageesAvailable.push({ username: assignee.username, count, maxCount: triageMax }) 
        : triageesAvailable.push({ username: assignee.username, count: 0, maxCount: triageMax });
    });
  }

  const reportingAssignees = clientAssignees.filter((item) => item.level?.toLowerCase() === "reporting" && !item.onLeave);
  let reportingAvailable = [];
  if (reportingAssignees && reportingAssignees.length > 0){
    reportingAssignees.forEach(assignee => {
      const reportingMax = assignee.target ? assignee.target : Infinity
      const count = existingAllCases?.filter(item => item.reportingAssignedTo === assignee.username && !item.reportingCompletedAt && item.reportingAssignedAt?.toISOString().split("T")[0] === today).length;
      count ? 
        reportingAvailable.push({ username: assignee.username, count, maxCount: reportingMax }) 
        : reportingAvailable.push({ username: assignee.username, count: 0, maxCount: reportingMax });
    });
  }

  return [deAvailable, qrAvailabe, mrAvailable, triageesAvailable, reportingAvailable];
}
