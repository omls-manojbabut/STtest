import * as XLSX from 'xlsx';
import { toast } from 'react-toastify';
import { CV } from './commonVariables/Variables';
import { ddMonthYYYY, formateDateToDDMMYYYY } from './services/Common';

const columnMapToExport = (data, page, cols, hasTriageFeature) => {
    const dataMap = new Map();
    if(cols?.length){

      let keys = cols.filter(col => col.hidden !== true && col.dataField !== 'triageStatus')
      .map(col =>({ label: col.text, key: col.dataField, type: col?.type ? col.type : col.editor?.type }));
      
      for(let i=0; i< data.length; i++) {
        const item = data[i];
        const mappedItem = {}
        if(page === 'sop-triage' || page === 'clientCases'){
          mappedItem['Sr.No'] = i + 1
        }

        if(page === 'all'){
          keys.push({label: 'Today', key: 'today', type: 'date'})
        }

        for(let col of keys){
          const key = col.key;
          const label = col.label;
          const type = col.type;
          if(key === 'casesOpen'){
            mappedItem[label] = getDaysOpen(item);
          }else if(key === 'ird_frd'){
            mappedItem[page === 'bookInAll' ? label : 'IRD/FRD'] = ddMonthYYYY(item.frd || item[key]);
          }else if(key === 'id'){
            mappedItem[label] = `OM_${item[key]}`
          }else if(key === 'inital_fup'){
            const labelH = label === 'Assessed' || page.includes('xml')  ? label :  'Initial/FUP/FUP to Open (FUOP)'
            mappedItem[labelH] = item[key]
          }else if(!hasTriageFeature && key === 'id'){
              mappedItem[label] = `OM_${item[key]}`
          }else if(type === 'date'){
              mappedItem[label] = label === 'Today' ? ddMonthYYYY(formattedIST()) : ddMonthYYYY(item[key]);
          }else{
             mappedItem[label] = item[key]
          }
        }

        if(page === 'xml'){
          const key = item.OM_ID ? String(item.OM_ID) : String(item.id);
          if(dataMap.has(key)){
            const existing = dataMap.get(key);
            existing['Argus ID'] = existing['Argus ID'] + ", " + item.caseNumber || '';
          }else{
            dataMap.set(key, mappedItem);
          }
        }else if(page === 'non-xml'){
          const key = item.outlookId;
          if(dataMap.has(key)){
            const existing = dataMap.get(key);
            existing['Case ID'] = existing['Case ID'] + ", " + item.caseNumber || '';
          }else{
              dataMap.set(key, mappedItem);
          }
        }else{
          dataMap.set(item.id, mappedItem);
        }
      }
    }

    return dataMap.size > 0 ? Array.from(dataMap.values()) : [];
}

export const formattedIST = (value) => {
  const date = value ?  new Date(value) : new Date();  
  const istDate = value ? date : new Date(date.getTime() + (5.5 * 60 * 60 * 1000)); // UTC + 5:30  
  const formattedIST = istDate.toISOString()
  return formattedIST;
}

export const parseExcelDate = (value) => {
  if (typeof value === "number") {
    const date = XLSX.SSF.parse_date_code(value);
    if (!date) return "";
    const iso = formattedIST(Date.UTC(date.y, date.m - 1, date.d))
    //new Date(Date.UTC(date.y, date.m - 1, date.d)).toISOString().slice(0, 19).replace("T", " ");
    return iso
  }
  if (value instanceof Date) {        
    return formattedIST(value) //value.toISOString().slice(0, 19).replace("T", " ")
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

export const jsonDataFromFile = async(file, isXMLFile) =>{
  const fileExtension = file.name.split('.').pop().toLowerCase();
  const data = await file.arrayBuffer();
  let workbook;
  let isMasterTracker = false
  let jsonData = []
  if(fileExtension === 'csv'){
    const text = new TextDecoder("utf-8").decode(data);
    workbook = XLSX.read(text, { type: "string" });
  }else{
    workbook = XLSX.read(data, { type: 'buffer' });  
  } 
  // const worksheet = workbook.Sheets["Open Cases"] || workbook.Sheets["Current Status"] || workbook.SheetNames[0];
  let sheetName = ''
  if(workbook.SheetNames?.length){
    sheetName = workbook.SheetNames?.find(sheet => sheet?.toLowerCase()?.trim() === 'open cases')
  }
  if(workbook.SheetNames?.length){
    sheetName = workbook.SheetNames?.find(sheet => sheet?.toLowerCase()?.trim() === 'current status')
  }
  
  sheetName = sheetName ? sheetName
  : workbook.SheetNames.includes("Current Status")
  ? "Current Status"
  : workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName]
  if(!worksheet){
    toast.error(`No sheet were found in the imported file. Please check the file content and try again.`);
    return 
  }
  if(sheetName?.toLocaleLowerCase() === "open cases" || sheetName?.toLocaleLowerCase() === "current status" || isXMLFile){
    isMasterTracker = true
    if(!isXMLFile){
      toast.warn(`You are trying to import ${sheetName} from master tracker are you sure want to import and continue?`)
    }
  }else{
     return {jsonData, isMasterTracker}
  }
  jsonData = XLSX.utils.sheet_to_json(worksheet, {defval: "" });
  if(jsonData.length === 0){
    toast.warn("No Cases found in selected file.")
    return
  }
  if(!jsonData || jsonData.length === 0) return
  const isProbablyDate = (val) => typeof val === 'number' && val > 25569 && val < 60000; // Excel date serial range
  jsonData = jsonData.map(row => {
    return Object.fromEntries(
      Object.entries(row).map(([key, value]) => {
        if (isProbablyDate(value)) {
          return [key, parseExcelDate(value)];
        }
        return [key, value];
      })
    );
  });
  return {jsonData, isMasterTracker}
}

export const exportToCSV = (data, filename, page, keys, hasTriageFeature) => {
  if(data && data.length){
    let mappedData = columnMapToExport(data, page, keys, hasTriageFeature);
    const ws = XLSX.utils.json_to_sheet(mappedData)
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Cases");
    XLSX.writeFile(wb, filename);
  }else{
    toast.warn('No data found to download.')
  }
}

export const formatToCases = (item) => {
  const formatDate = (date) => date ? formattedIST(date) : null;
  const formattedCase ={
    ...item,
    project_id: item.project_id,
    casesOpen: item.casesOpen,
    caseNumber: item.caseNumber,
    inital_fup: item.inital_fup,
    ird_frd: formatDate(item.ird_frd),
    frd: formatDate(item.frd),
    assignedDateDe: formatDate(item.assignedDateDe),
    completedDateDE: formatDate(item.completedDateDE),
    de: item.de,
    deStatus: item.deStatus,
    deStartedAt: formatDate(item.deStartedAt),
    assignedDateQr: formatDate(item.assignedDateQr),
    completedDateQR: formatDate(item.completedDateQR),
    qr: item.qr,
    qrStartedAt: formatDate(item.qrStartedAt),
    qrStatus: item.qrStatus,
    assignedDateMr: formatDate(item.assignedDateMr),
    completedDateMr: formatDate(item.completedDateMr),
    mr: item.mr,
    mrStatus: item.mrStatus,
    mrStartedAt: formatDate(item.mrStartedAt),
    caseStatus: item.caseStatus,
    reportability: item.reportability,
    seriousness: item.seriousness,
    live_backlog: item.live_backlog,
    comments: item.comments,
    Country: item.Country,
    Partner: item.Partner,
    modifiedOn: formattedIST(),
    modifiedBy: localStorage.getItem("userName") || "",
    triageAssignedTo: item.triageAssignedTo,
    triageAssignedAt: formatDate(item.triageAssignedAt),
    triageStatus: item.triageStatus,
    triageStartedAt: formatDate(item.triageStartedAt),
    triageCompletedAt: formatDate(item.triageCompletedAt),
    ORD: formatDate(item.ORD),
    Source: item?.Source,
    ReportType: item?.ReportType,
    isCaseOpen: item.isCaseOpen,
    XML_Non_XML : item.XML_Non_XML,
    DestinationForReporting: item.DestinationForReporting,
    SDEAObligation: item.SDEAObligation,
    ReportingComment: item.ReportingComment,
    id: item.id,
    bookInDueDate: formatDate(item.bookInDueDate),
    submissionDueDate: formatDate(item.submissionDueDate),
    submissionDate: formatDate(item.submissionDate),
    bookInCompletedAt: item.bookInCompletedAt ? formatDate(item.bookInCompletedAt) : item.isCaseOpen ? formatDate(item.bookInCompletedAt) : formattedIST(),
  }
  return formattedCase
}

export const calculateDaysDifference = (startDate, endDate) => {
  if (!startDate || !endDate) return null;
  let endD = endDate.split('T')[0]
  const start = new Date(startDate);
  const end = new Date(endD);
  const startMidnight = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const endMidnight = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  const diffDays = Math.floor((endMidnight - startMidnight) / (1000 * 60 * 60 * 24));
  return diffDays;
}

export const fetchDuplicateCases = (existingCases, caseStatus) => {
  let casesToClose = []
  const order = CV.seriousnessOptionsCipla.filter(item => item.value).map(value => value.value)
  const sortedOnSeriousness = existingCases.sort((x, y) => {
    const xSeriousness = x.seriousness;
    const ySeriousness = y.seriousness;

    const xi = order.indexOf(xSeriousness)
    const yi = order.indexOf(ySeriousness)
    const xMissing = xi === -1 || !xSeriousness;
    const yMissing = yi === -1 || !ySeriousness;
    if (xMissing && !yMissing) return 1;   // x goes last
    if (!xMissing && yMissing) return -1;  // y goes last
    if (xMissing && yMissing) return 0;    // both missing, keep equal
    return xi - yi
  });
  const sortedOnDaysOpen =  existingCases.map((item) =>({...item, casesOpen : getDaysOpen(item)})).sort((a,b) => b.casesOpen - a.casesOpen);
  let caseUpdated = sortedOnDaysOpen[0]
  const seriousCase = sortedOnSeriousness[0]
  caseUpdated.seriousness = seriousCase?.seriousness
  caseUpdated.isCaseOpen = true;
  caseUpdated.caseStatus = caseStatus || caseUpdated.caseStatus;

  for (let index = 0; index < existingCases.length; index++) {
    const existingCase = existingCases[index];
    if(existingCase?.id.toString() !== caseUpdated?.id.toString()){
      existingCase.isCaseOpen = existingCase.caseNumber?.toLowerCase().trim() === 'na';
      existingCase.comments = "Duplicate case - " + existingCase.comments
      casesToClose.push(existingCase);
    }
  }
  return {casesToClose, caseUpdated}
}

export const toolTipFormatter = (cell, row, label) => {

    if(label?.label === 'TAT date'){
      return calculateDaysDifference(row.bookInReceiptDate, row.bookInCompletedAt);
    }
    
    if(label?.type === "checkbox"){      
      return cell && (cell === 'true' || cell !== 'false') ? "Yes" : "No"
    }
    if(label?.label === "Days Open"){ 
      return getDaysOpen(row);      
    }    
    if(cell && label?.type === 'date'){
      return formateDateToDDMMYYYY(cell);
    }
    if(label?.label === 'OM ID'){
      return "OM_" + row.id
    }
    
    return (
      <span title={cell}
      style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'inline-block', maxWidth: label?.width ? label.width - 5 + 'px' : '100%'  }}>
        {cell || ''}
      </span>
    )
  }
