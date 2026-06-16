import * as XLSX from 'xlsx';
import { CV } from './commonVariables/Variables';
import { updateCase } from './services/API';
const loggedUserName = localStorage.getItem("userName");


const columnMapToExport = (data, page) => {
   let mappedData = []
  if(page === 'all'){
    mappedData = data.map((item) => {
      return {
        'Cases open': getDaysOpen(item),
        'Case Number' : item.caseNumber,
        'Initial/FUP/FUP to Open (FUOP)': item.inital_fup,
        'IRD/FRD': item.ird_frd,
        'Assigned Date (DE)': item.assignedDateDe,
        'DE' : item.de,
        'Assigned Date (QR': item.assignedDateQr,
        "QR": item.qr,
        'Assigned Date (MR)': item.mr,
        'Case Status' : item.caseStatus,
        'Reportability' : item.reportability,
        'Seriousness': item.seriousness,
        "Today's Date" : formattedIST(),
        'Live/Backlog' : item.live_backlog,
        'Destination for Reporting': item.DestinationForReporting,
        'Reporting Comment' : item.ReportingComment,
        'SDEA Obligation' : item.SDEAObligation,
        'Source' : item.Source,
        'Report Type' : item.ReportType,
        'XML/Non-XMLA' : item.bookInType,
        'Comments' : item.comments
      }
    })
  }

  if(page === 'xml'){
    let labels = CV.xmllabels 
    const keys = Object.keys(labels);
    mappedData = data.map((item) => {      
      const mappedItem = {};
      keys.forEach(key => {
        mappedItem[labels[key].label] = item[key]
      });
      return mappedItem
    })
  }

  if(page === 'non-xml'){
    let labels = CV.nonXmlLabels
    const keys = Object.keys(labels);
    mappedData = data.map((item) => {      
      const mappedItem = {};
      keys.forEach(key => {
        mappedItem[labels[key].label] = key === 'casesOpen' ? getDaysOpen(item) : key === "OM_ID" ? "OM_" + item.id : item[key]
      });
      return mappedItem
    }) 
  }
  if(page === 'triage'){
    
  }
  return mappedData
}

export const formattedIST = (value) => {
  const date = value ?  new Date(value) : new Date();  
  const istDate = new Date(date.getTime() + (5.5 * 60 * 60 * 1000)); // UTC + 5:30  
  const formattedIST = istDate.toISOString().slice(0, 19).replace("T", " ");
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
      return null;
};

export const getDaysOpen = (row) => {
  if (row.ird_frd) {
    const today = new Date();
    const irdFrdData = new Date(row.ird_frd);
    const numberOfDaysCaseOpen = Math.floor((today - irdFrdData) / (1000 * 60 * 60 * 24));
    return numberOfDaysCaseOpen;
  }
  return null;
};

export const jsonDataFromFile = async(file) =>{
  const fileExtension = file.name.split('.').pop().toLowerCase();
  const data = await file.arrayBuffer();
  let workbook;
  if(fileExtension === 'csv'){
    const text = new TextDecoder("utf-8").decode(data);
    workbook = XLSX.read(text, { type: "string" });
  }else{
    workbook = XLSX.read(data, { type: 'buffer' });  
  } 
  // const worksheet = workbook.Sheets["Open Cases"] || workbook.Sheets["Current Status"] || workbook.SheetNames[0];
  const sheetName = workbook.SheetNames.includes("Open Cases")
  ? "Open Cases"
  : workbook.SheetNames.includes("Current Status")
  ? "Current Status"
  : workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName]
  if(!worksheet){
    alert(`No sheet were found in the imported file. Please check the file content and try again.`);
    return
  }
  let jsonData = XLSX.utils.sheet_to_json(worksheet, {defval: "" });
  if(jsonData.length === 0){
    alert("No Cases found in selected file.")
    return
  }
  if(!jsonData || jsonData.length === 0) return
  // const isProbablyDate = (val) => typeof val === 'number' && val > 25569 && val < 60000; // Excel date serial range
  jsonData = jsonData.map(row => {
    return Object.fromEntries(
      Object.entries(row).map(([key, value]) => {
        // if (isProbablyDate(value)) {
        //   return [key, parseExcelDate(value)];
        // }
        return [key, value];
      })
    );
  });
  return jsonData
}

export const createdNameDate = (item) => {
  item.createdOn = formattedIST();
  item.createdBy = loggedUserName
  return item;
}

export const modifiedNameDate = (item) => {
  item.modifiedOn = formattedIST();
  item.modifiedBy = loggedUserName;
  return item;
}

export const getInitials = (name) => {
  if(name){
    let bits = name.split(' ');
    let initails = bits.reduce((acc, val) => {
      return acc + (val[0] || "");
    }, '').replace(/\W/g,'').toUpperCase();
    return initails;
  }else{
    return '';
  }
}

export const exportToCSV = (data, filename, page) => {
  let mappedData = columnMapToExport(data, page);//data.map((item) => {return{...item,casesOpen: getDaysOpen(item)} })
  const ws = XLSX.utils.json_to_sheet(mappedData)
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Cases");
  XLSX.writeFile(wb, filename);
}

export const formatToCases = (item) => {
  const formatDate = (date) => date ? formattedIST(date) : null;
  const formatedCase ={
    ...item,
    project_id: item.project_id,
    casesOpen: item.casesOpen,
    caseNumber: item.caseNumber,
    inital_fup: item.inital_fup,
    ird_frd: formatDate(item.ird_frd),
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
    id: item.id
  }
  return formatedCase
}

export const inputTypes = ( type ) => {
  switch(type) {
    case "text":
      return 'input';
    case "textarea":
      return 'textarea';
    case "date":
      return "date";
    case "checkbox":
      return "checkbox";
    case "dropdown":
      return "select";
    default:
      return "text";
  }
}

export const calculateDaysDifference = (startDate, endDate) => {
  if (!startDate || !endDate) return '';
  const start = new Date(startDate);
  const end = new Date(endDate);
  const diffTime = end - start;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
}

export const updateAssignementFields = async (allcases, assignee, CaseStatus, hasTriageFeature, selectedCases,setMasterData,setDupMasterData,setSelectedCases,setModalShow) => {
    let columnToUpdate = '';
    let dateColumnToUpdate = '';
    let statusToUpdate = '';
    if(CaseStatus.includes('Triage') && hasTriageFeature){
      columnToUpdate = 'triageAssignedTo';
      dateColumnToUpdate = 'triageAssignedAt';
      statusToUpdate = 'triageStatus';
    }else if(CaseStatus === 'Data Entry'){
      columnToUpdate = 'de';
      dateColumnToUpdate = 'assignedDateDe';
      statusToUpdate = 'deStatus';
    }else if(CaseStatus === 'Quality Review'){
      columnToUpdate = 'qr';
      dateColumnToUpdate = 'assignedDateQr';
      statusToUpdate = 'qrStatus';
    }else if(CaseStatus === 'Medical Review'){
      columnToUpdate = 'mr';
      dateColumnToUpdate = 'assignedDateMr';
      statusToUpdate = 'mrStatus';
    }else if(CaseStatus === 'Reporting'){
      columnToUpdate = 'reportingAssignedTo';
      dateColumnToUpdate = 'reportingAssignedAt';
      statusToUpdate = 'reportingStatus';
    }
    const updatedData = allcases.filter(item => selectedCases.includes(item.id))
    .map(item => ({ ...item, [columnToUpdate]: assignee, [dateColumnToUpdate]: formattedIST(), [statusToUpdate]: 'Assigned' }));
    try {
      await updateCase(updatedData);
      setMasterData(prev => {
        const nonUpdatedData = prev.filter(item => !selectedCases.includes(item.id));
        return [...nonUpdatedData, ...updatedData];
      });
      setDupMasterData(prev => {
        const nonUpdatedData = prev.filter(item => !selectedCases.includes(item.id));
        return [...nonUpdatedData, ...updatedData];
      });
      setSelectedCases([]);
      setModalShow(false);
      alert("Assigniee updated successfully.");
    } catch (error) {
      console.error("Error updating assignment fields:", error);
    }
    return updatedData;
}