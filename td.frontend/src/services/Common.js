import { formattedIST, parseExcelDate } from "../Utility";
import { toast } from 'react-toastify';
import { fetchBookInCases, getEmployees } from "./API";
import { getUserName } from "./FetchUsersByGraphApi";

export const mapCaseToApiFormat = (item, id, users) => ({
  project_id: parseInt(id),
  casesOpen: item["Cases open"] || item["Days open"] ||  item["Days Open"] || item["Cases Open"] || 0,
  caseNumber: item["Case Number"] || item["Case ID"] || item["Case Num"] || item['Argus ID'] || "",
  inital_fup: item["Initial/FUP/FUP to Open (FUOP)"] || item["Initial/FUP"] || item['Initial/Follow-up'] || "",
  ird_frd: item["IRD/FRD"] ? parseExcelDate(item["IRD/FRD"]) : parseExcelDate(item["Case Initial Receipt Date"]) || parseExcelDate(item["ird/frd"]) || null,
  frd: item["frd"] ? parseExcelDate(item["frd"]) : parseExcelDate(item["Case Followup Receipt Date"]) || null,
  assignedDateDe: item["Assigned Date (DE)"] ? parseExcelDate(item["Assigned Date (DE)"]) : null,
  completedDateDE: parseExcelDate(item["Completed Date (DE)"]) || null,
  de: getUserName( item["DE"] || item['de'] || "", users) ,
  assignedDateQr: item["Assigned Date (QR)"] ? parseExcelDate(item["Assigned Date (QR)"]) : null,
  completedDateQR: parseExcelDate(item["Completed Date (QR)"]) || null,
  qr: getUserName(item["QR"] || item["qr"] || "",users),
  assignedDateMr: item["Assigned Date (MR)"] ? parseExcelDate(item["Assigned Date (MR)"]) : null,
  completedDateMr: parseExcelDate(item["Completed Date (MR)"]) || null,
  mr: getUserName(item["MR"] || item["mr"] || "", users),
  caseStatus: item["Case Status"] || item["Case status"] || item["case status"] || "",
  reportability: item["Reportability"] || "",
  seriousness: item["Seriousness"] || "",
  live_backlog: item["Live/backlog"] || "",
  comments: item["Comments"] || item["Comments_1"] || item['Comment'] || "",
  Comment2: item["Comment2"] || item["Comments2"] || "",
  isCaseOpen: true,
  DestinationForReporting: item["Destination for Reporting"] || item["Destination for reporting"] || "",
  ReportingComment: item["Reporting Comment"] || "",
  SDEAObligation: item["SDEA Obligation"] || item["SDEA obligation"] || "",
  Source: item["Source"] || "",
  ReportType: item["Report Type"] || item["Report type"] || item['Type of report'] || item['Type of Report'] || item['Type Of Report'] ||  "",
  XML_Non_XML: item["XML/Non-XML"] || "",
  ORD: item["ORD"] || null,
  Country: item["Country"] || "",
  Partner: item["Partner"] || "",
  createdOn: formattedIST(),
  createdBy: localStorage.getItem("userName") || "",
  authorityNumber: item["Authority number"] || item["Authority Number"] || "",
  safetyReportId: item["Safety Report ID"] || item['Safety report ID'] || item['Safety reportID'] || item["Safety reportid"] || "",
  validity: item["Validity"] || item["validity"] || "",
  literatureCitation: item["Literature Citation"] || item["literature citation"]|| item["Literature citation"]|| item["Literaturecitation"] || "",
  linkedDeactivations: item["Linked Deactivations"] || item["Linked deactivations"] || item["linked deactivations"] || item["Linkeddeactivations"] || item["linkeddeactivations"] || "",
  bookInDate: item["Bookin Date"] ? parseExcelDate(item["Bookin Date"]) : null,
  bookInReceivedDate: parseExcelDate(item["Book In Received Date"]) || parseExcelDate(item['Receive Date']) || parseExcelDate(item["Receive date"]) || parseExcelDate(item["receive date"]) || null,
  manualBookIn: item["Manual Book In"] || item["Manual bookin"] || item["Manual Bookin"] || item["Manual BookIn"] || null,
  bookInAssignedDate: item["Book In Assigned Date"] ? parseExcelDate(item["Book In Assigned Date"]) : null,
  bookInStartedAt: item["Book In Started At"] ? parseExcelDate(item["Book In Started At"]) : null,
  bookInCompletedAt: item["Book In Completed At"] ? parseExcelDate(item["Book In Completed At"]) : null,
  bookInWorkStatus: item["Book In Work Status"] || "",
  bookInType: item["Book In Type"] || "",
  OM_ID: item["OM_ID"] || "",
  case_is_from: item["case_is_from"] || "",
  subjectLine: item["subjectLine"] || "",
  title_of_the_article: item["title_of_the_article"] || "",
  bookInAssignedTo: item["Associate"] || "",
  bookInReceiptDate: item["bookInReceiptDate"] ? parseExcelDate(item["bookInReceiptDate"]) : null,
  bookInDueDate: item["bookInDueDate"] ? parseExcelDate(item["bookInDueDate"]) : null,
  bookInStatus: item["bookInStatus"] || "",
  no_of_cases_created: item["no_of_cases_created"] || 0,
  TAT_date: item["TAT_date"] || null,
  allocation_Received_on: item["allocation_Received_on"] || null,
  COI: item["COI"] ||  item["coi"] ||"",
  suspect_drug: item["suspect_drug"] || item['suspect'] || item['Suspect'] || "",
  event: item["event"] || "",
  LOE: item["LOE"] || item["loe"] || item['LOE'] || null,
  PQC: item["PQC"] || item["pqc"] || item['PQC'] || null,
  openWorkflow: item["openWorkflow"] || item["Open workflow"] || item["Open Workflow"] || item["open workflow"] || null,
  deStatus: users && users.length && (item["Case Status"] === "Data Entry" || item["Case status"] === "Data Entry") ? "Assigned" :  "",
  qrStatus: users && users.length && (item["Case Status"] === "Quality Review" || item["Case status"] === "Quality Review") ? "Assigned" :  "",
  mrStatus: users && users.length && (item["Case Status"] === "Medical Review" || item["Case status"] === "Medical Review") ? "Assigned" :  "",
  significance : item['Significance'] || item['significance']
});

export const getClientAssigneesOfRole = (role, clientId, assignees) => {
  let clientAssigneesOfRole;
  let none = [{username:''}]
  if(role === "triage"){
    clientAssigneesOfRole = assignees?.filter((item) => 
    item.assignTriage
    && item.projectId.toString() === clientId.toString());
    clientAssigneesOfRole = [...none, ...clientAssigneesOfRole]
  }else {
    clientAssigneesOfRole = assignees?.filter((item) =>
    item.level?.toLowerCase() === role?.toLowerCase() 
    && item.projectId?.toString() === clientId?.toString());
    clientAssigneesOfRole = [ ...none,...clientAssigneesOfRole]
  }
  
  if (clientAssigneesOfRole.length === 0) {
    console.error("No assignees found for the client to assign cases  of role", role);
    return [];
  }

  return clientAssigneesOfRole || [];
}

export const userAssignedCasesCount = (clientAssignees, existingAllCases, target) => {
  
  const deAssignees = clientAssignees.filter((item) => item.level?.toLowerCase() === "data entry" && !item.onLeave);
  
  let deAvailable = [];
  const today = new Date().toISOString().split("T")[0];
  if(deAssignees && deAssignees.length > 0){
    deAssignees.forEach(assignee => {
      let maxCount = assignee.target === null ? 8 : assignee.target 
      const count = existingAllCases?.filter(item => item.de === assignee.username && item.assignedDateDe?.split("T")[0] === today).length;
      if(assignee.assignTriage){
        maxCount =  assignee.target === null ? 4 : assignee.target 
      }
      count ? deAvailable.push({ username: assignee.username, count, maxCount: maxCount }) : deAvailable.push({ username: assignee.username, count: 0, maxCount: maxCount });
    });
  }

  const qrAssignees = clientAssignees.filter((item) => item.level?.toLowerCase() === "quality review" && !item.onLeave);
  let qrAvailabe = [];

  if (qrAssignees && qrAssignees.length > 0){
    qrAssignees.forEach(assignee => {
      let qrMaxCount = assignee.target === null ? 12 : assignee.target
      const count = existingAllCases?.filter(item => item.qr === assignee.username && item.assignedDateQr?.split("T")[0] === today).length;
      count ? qrAvailabe.push({ username: assignee.username, count, maxCount: qrMaxCount }) : qrAvailabe.push({ username: assignee.username, count: 0, maxCount: qrMaxCount });
    });
  }

  const mrAssignees = clientAssignees.filter((item) => item.level?.toLowerCase() === "medical review" && !item.onLeave);
  let mrAvailable = [];
  if (mrAssignees && mrAssignees.length > 0){
    mrAssignees.forEach(assignee => {
      const count = existingAllCases?.filter(item => 
        item.mr === assignee.username 
        && !item.completedDateMR 
        && item.assignedDateMr?.split("T")[0] === today).length;
      count ? mrAvailable.push({ username: assignee.username, count }) : mrAvailable.push({ username: assignee.username, count: 0 });
    });
  }

  const triageAssignees = clientAssignees.filter((item) => item.assignTriage && !item.onLeave);    
  let triageesAvailable = [];

  if (triageAssignees && triageAssignees.length > 0){
    triageAssignees.forEach(assignee => {
      const triageMaxCount = assignee.triageTarget === null ? 40 : assignee.triageTarget 
      const count = existingAllCases?.filter(item => 
        item.triageAssignedTo === assignee.username 
        && !item.triageCompletedAt 
        && item.triageAssignedAt?.split("T")[0] === today).length;
      count ? triageesAvailable.push({ username: assignee.username, count, maxCount: triageMaxCount }) : triageesAvailable.push({ username: assignee.username, count: 0, maxCount: triageMaxCount });
    });
  }

  const bookInAssignies = clientAssignees.filter((item) => !item.onLeave && item.level === 'Book In/XML');
  let bookInAvailable = [];
  if (bookInAssignies && bookInAssignies.length > 0){
    bookInAssignies.forEach(assignee => {
      const bookInMax = assignee.target === null ? target ?? 60 : assignee.target
      const count = existingAllCases?.filter(item => 
        item.bookInAssignedTo === assignee.username 
        && !item.bookInCompletedAt 
        && item.bookInAssignedDate && item.bookInAssignedDate?.split("T")[0] === today).length;
      count ? bookInAvailable.push({ username: assignee.username, count, maxCount: bookInMax }) : bookInAvailable.push({ username: assignee.username, count:0, maxCount: bookInMax });
    })
  }

  const reportingAssignees = clientAssignees.filter((item) => item.level?.toLowerCase() === "reporting" && !item.onLeave);
  let reportingAvailable = [];
  if (reportingAssignees && reportingAssignees.length > 0){
    reportingAssignees.forEach(assignee => {
      const count = existingAllCases?.filter(item => item.reportingAssignedTo === assignee.username && !item.reportingCompletedAt && item.reportingAssignedAt?.split("T")[0] === today).length;
      count ? reportingAvailable.push({ username: assignee.username, count}) : reportingAvailable.push({ username: assignee.username, count: 0 });
    });
  }

  return [deAvailable, qrAvailabe, mrAvailable, triageesAvailable, bookInAvailable, reportingAvailable];
}

export const bookInCaseAllocation = (newBookInCases, existingAllCases, assignees, clientId) => {
    const clientAssignees = assignees.filter((item) => item.projectId?.toString() === clientId.toString() && !item.onLeave);
    if(!clientAssignees || clientAssignees.length === 0) {
      console.error("No assignees found for the client to assign cases", clientId)
      toast.error('No assignees found for the client to assign cases.')
      return [];
    }

  const [, , , , bookInAvailable] = userAssignedCasesCount(clientAssignees, existingAllCases,60);

  if(!bookInAvailable || bookInAvailable.length === 0) {
    console.error("No assignees found for the client to assign cases", clientId)
    toast.error('No available assignees found for the client to assign cases.')
    return [];
  }
  const bookInAssignedCases = assignBookInCases(newBookInCases, bookInAvailable, 60)
    return bookInAssignedCases
}

export const assignNonXmlCases = async(fetched_non_xmlCases, clientId, non_xml) => {
  const assignees = await getEmployees()
  const clientAssignees = assignees?.filter((item) => item.projectId.toString() === clientId.toString() && !item.onLeave);
  
  if(clientAssignees && clientAssignees.length===0){
    console.error("No assignees found for the client to assign cases", clientId)
    toast.error('No assignees found for the client to assign cases.')
    return [];
  }
  const existingBookInCases = await fetchBookInCases(clientId, non_xml);
  const [, , , , bookInAvailable] = userAssignedCasesCount(clientAssignees, existingBookInCases, 25);

  if(!bookInAvailable || bookInAvailable.length === 0) {
    console.error("No assignees found for the client to assign cases", clientId)
    toast.error('No available assignees found for the client to assign cases.')
    return [];
  }
  let newCases = fetched_non_xmlCases;
  if(existingBookInCases && existingBookInCases.length){
    newCases = fetched_non_xmlCases?.filter(nonXmlCase => 
      !existingBookInCases.find(item => item.bookInReceiptDate?.toString() === nonXmlCase.bookInReceiptDate?.toString()))
  }
  const assignedBookInCases = assignBookInCases(newCases, bookInAvailable, 25)
  
  return assignedBookInCases
}

const assignBookInCases = (newBookInCases, bookInAvailable, target)=>{
    let bookInAssignedCases = [];
    let bookInCount = 0;

     for (let i = 0; i < newBookInCases.length; i++) {
      const currentCase = newBookInCases[i];
      let assigned = false;
      let attempts = 0;
      while (!assigned && attempts < target) {
        const assignee = bookInAvailable[bookInCount];
        if( assignee.count < assignee.maxCount) {
          bookInAssignedCases.push({
            ...currentCase,
            bookInAssignedTo: assignee.username,
            bookInWorkStatus: "Assigned",
            bookInAssignedDate: formattedIST(),
          });
          assignee.count++;
          assigned = true;
        }
        bookInCount = (bookInCount + 1) % bookInAvailable.length;
        attempts++;

      }
      if(!assigned){
        bookInAssignedCases.push({
          ...currentCase,
          bookInAssignedTo: "",
          bookInWorkStatus: "",
          bookInAssignedDate: null,
        });
        bookInCount = (bookInCount + 1) % bookInAvailable.length;
      }      
    }
    return bookInAssignedCases
}

export const formateDateToDDMMYYYY = (date) => {
  if (!date) return '';
  const d = new Date(date);

  const day = String(d.getUTCDate()).padStart(2, '0');
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const year = d.getUTCFullYear();

  return `${day}-${month}-${year}`;
}
export const ddMonthYYYY = (d) => {
  if (!d) return '';
  const date = new Date(d);
  const formatted = date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).replace(/ /g, "-");
  return formatted;
}

export const availableAssigneesOptions = (assignees) => {
  return assignees && assignees.length ? assignees.filter(assignee => !assignee.onLeave)?.map(item => ({
    value: item.username,
    label: item.username ? item.username : 'None'
  })) : []
}