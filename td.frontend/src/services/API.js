import axios from 'axios';
import { bookInCaseAllocation, caseAllocation, mapCaseToApiFormat, userAssignedCasesCount } from './Common';
import { formattedIST, formatToCases, getDaysOpen, modifiedNameDate, parseExcelDate } from '../Utility';

const API_URL = process.env.REACT_APP_SERVER_API ?`${process.env.REACT_APP_SERVER_API}/api` : 'http://localhost:5000/api';
export const fetchAllTraigeCases = async (client_id, cipla) => {
  const status = cipla ? 'Intake & Triage' : 'Triage'
  try {
    const response = await axios.get(`${API_URL}/cases`,
      { params: { isOpen: true, project_id : client_id, triage: status}}
    );
    return response.data;
  } catch (error) {
    console.error('Error fetching all cases:', error);
    // throw error;
  }
};

export const fetchAllOpenCases = async (isOpen, client_id) => {
  try {
    const response = await axios.get(`${API_URL}/cases`, 
      { params: {isOpen: isOpen, project_id : client_id}});
    return response.data;
  } catch (error) {
    console.error('Error fetching all open cases:', error);
    // throw error;
    return;
  }
};

export const fetchClientOpenCases = async (isOpen,projectId, page = 1, size = 500) => {
  try {
    const response = await axios.get(`${API_URL}/cases`, 
      { params: {isOpen: isOpen, 
        project_id : projectId, 
        page:page, size:size, 
        status: 'Data Entry, Quality Review, Medical Review, Reporting'}})
    return response.data;
  } catch (error) {
    console.error('Error fetching all open cases:', error);
    // throw error;
  }
};

export const fetchCaseById = async (id) => {
  try {
    const response = await axios.get(`${API_URL}/cases/${id}`);
    return response.data;
  } catch (error) {
    console.error('Error fetching all cases:', error);
    // throw error;
  }
};

export const fetchByCaseNumber = async (caseNumber, project_id) => {
  try {
    const response = await axios.get(`${API_URL}/cases/by-number/${caseNumber}`, { params: { project_id } });
    if (response.data.status === 404) {
      console.error('No case found with the given case number or id');
      return null;
    }      
    return response.data;
  } catch (error) {
    console.error('Error fetching all cases:', error);
  }
};

export const fetchCasesByClientId = async (project_id, username) => {
  try {
    const response = await axios.get(`${API_URL}/cases/by-project/${project_id}` , { params: { me: username } });
    return response.data;
  } catch (error) {
    console.error('Error fetching all cases of ',project_id, error);
    // throw error;
  }
};

export const createCases = async(data) => {
  try {
    await axios.post(`${API_URL}/cases/`, data)
  } catch (error) {
    console.error('error', error);
    alert("Failed to asign cases.")
  }
}

export const postCases = async (dataFromLL, clientId, hasTriage) => {
  let importedTriageCases = dataFromLL.filter((item) => item["Case Status"]?.toLowerCase().trim().includes('triage'))
  let deQrMrCases = dataFromLL.filter(item => !item["Case Status"]?.toLowerCase().trim().includes('triage'))

  const allOpenCases = await fetchAllOpenCases(true, clientId);

  let allOpenCasesMapDays = [];
  if(allOpenCases && allOpenCases.length){
    allOpenCasesMapDays = allOpenCases.map((ongoingCase) => {return{...ongoingCase, casesOpen: getDaysOpen(ongoingCase)}})
  }
  const assignies = await getEmployees();

  if(!assignies || assignies.length === 0){
    alert('No employees found for case assignment. Please add employees.');
    return;
  }

  if(importedTriageCases && importedTriageCases.length && hasTriage){
    //only new triage cases are assigned and created, existing unassigned triage cases are updated with latest status from LL and also existing triage cases has to be assigned and updated
    const existingTriageCases = allOpenCasesMapDays?.filter((item) => item.caseStatus?.toLowerCase().trim().includes('triage'));
    const assignedTriageCases = caseAllocation(importedTriageCases, existingTriageCases, assignies, clientId);
    console.log(assignedTriageCases);
    
    if(assignedTriageCases && assignedTriageCases.length){
      let newTriageCases = []
      for (let i = 0; i < assignedTriageCases.length; i++) {
        const triageCase = assignedTriageCases[i];
        const activeTriageCase = allOpenCasesMapDays?.find((item) => item.caseNumber === triageCase.caseNumber)
        if(activeTriageCase){
          activeTriageCase.caseStatus = triageCase.caseStatus
          activeTriageCase.triageStatus = activeTriageCase.triageStatus?.toLowerCase()?.trim() === 'completed' ? 'Assigned' : activeTriageCase.triageStatus
          activeTriageCase.triageAssignedAt = activeTriageCase.triageStatus?.toLowerCase()?.trim() === 'completed' ? formattedIST() : activeTriageCase.triageAssignedAt
          modifiedNameDate(activeTriageCase)
          await updateCase(activeTriageCase)
        }else{
          newTriageCases.push(triageCase)
        }
      }
      if(newTriageCases && newTriageCases.length){
        try {
          await axios.post(`${API_URL}/cases/`, newTriageCases)        
        } catch (error) {
          console.error('error', error);
          alert("Failed to asign cases.")
        }
      }
    }
  }

  if(deQrMrCases && deQrMrCases.length){ //all open cases in workflow are asigned and updated with status as well as assigned
    const activeWorkFlowCases = allOpenCasesMapDays?.filter((item) => 
      ["data entry", "quality review", "medical review", "reporting"].includes(item.caseStatus?.toLowerCase().trim()))
    
    if(activeWorkFlowCases && activeWorkFlowCases.length){
      //vlookup - updating the status corresponding to ll status
      let openCasesWithUpdatedStatus = activeWorkFlowCases.map((activeCase) => {
        let caseFromLL = deQrMrCases?.find((item) => findIsActiveCase(item, activeCase))
        if(findIsActiveCase(caseFromLL, activeCase)){
          activeCase.caseStatus = caseFromLL["Case Status"]        
          return activeCase
        }else{
          return activeCase
        }
      })

      let unAssignedCases = openCasesWithUpdatedStatus?.filter(
        (unAssignedCase) => (unAssignedCase.caseStatus?.toLowerCase().trim() === "data entry" && !unAssignedCase.de) 
        || (unAssignedCase.caseStatus?.toLowerCase().trim() === "quality review" && !unAssignedCase.qr) 
        || (unAssignedCase.caseStatus?.toLowerCase().trim() === "medical review" && !unAssignedCase.mr) 
        || (unAssignedCase.caseStatus?.toLowerCase().trim() === "reporting" && !unAssignedCase.reportingAssignedTo))
      .sort((a, b) => a.casesOpen - b.casesOpen);

      // Assign unassigned cases from existing open cases
      if(unAssignedCases && unAssignedCases.length){ 
        const assignUnAssignedCases = caseAllocation(unAssignedCases, openCasesWithUpdatedStatus, assignies, clientId)?.filter((unAssignedCase) => (unAssignedCase.caseStatus?.toLowerCase().trim() === "data entry" && unAssignedCase.de) 
        || (unAssignedCase.caseStatus?.toLowerCase().trim() === "quality review" && unAssignedCase.qr) 
        || (unAssignedCase.caseStatus?.toLowerCase().trim() === "medical review" && unAssignedCase.mr)
        || (unAssignedCase.caseStatus?.toLowerCase().trim() === "reporting" && unAssignedCase.reportingAssignedTo))
        if(assignUnAssignedCases && assignUnAssignedCases.length){
          await updateCase(assignUnAssignedCases);
        }
      }

      let assignedCases = openCasesWithUpdatedStatus?.filter(
        (unAssignedCase) => (unAssignedCase.caseStatus?.toLowerCase().trim() === "data entry" && unAssignedCase.de) 
        || (unAssignedCase.caseStatus?.toLowerCase().trim() === "quality review" && unAssignedCase.qr) 
        || (unAssignedCase.caseStatus?.toLowerCase().trim() === "medical review" && unAssignedCase.mr)
        || (unAssignedCase.caseStatus?.toLowerCase().trim() === "reporting" && unAssignedCase.reportingAssignedTo));

      if (assignedCases && assignedCases.length){
        for (let i = 0; i < assignedCases.length; i++) {
        const workFlowCase = assignedCases[i];
        let LLWorkFlowCase = deQrMrCases?.find((item) => findIsActiveCase(item, workFlowCase))
        if(LLWorkFlowCase){
           workFlowCase.caseStatus = LLWorkFlowCase["Case Status"]
          await updateCase(workFlowCase)
        }
      }
      }

      let newWorkFlowCases = ''//deQrMrCases?.filter((item) => !openCasesWithUpdatedStatus?.find((activeCase) => findIsActiveCase(item, activeCase)));
      if(newWorkFlowCases && newWorkFlowCases.length){
        newWorkFlowCases = await Promise.all(
          newWorkFlowCases.map(async (item) => {
            let formattedItem = mapCaseToApiFormat(item, clientId);
            const response = await fetchByCaseNumber(formattedItem.caseNumber, formattedItem.project_id);
            if (response && response.id) {
              formattedItem.isCaseOpen = true;
              formattedItem.ird_frd = parseExcelDate(item["Case Followup Receipt Date"]) || parseExcelDate(item["Case Initial Receipt Date"]);
              formattedItem.Country = response.Country;
              formattedItem.Partner = response.Partner;
              formattedItem.DestinationForReporting = response.DestinationForReporting;
              formattedItem.Source = response.Source;
              formattedItem.ReportType = response.ReportType;
              formattedItem.SDEAObligation = response.SDEAObligation;
              formattedItem.ReportingComment = response.ReportingComment;
              formattedItem.XML_Non_XML = response.XML_Non_XML;
              formattedItem.comments = response.comments;
              formattedItem.inital_fup = "Follow-up";
              formattedItem.live_backlog = response.live_backlog;
              formattedItem.reportability = response.reportability;
              formattedItem.seriousness = response.seriousness;
              formattedItem.ORD = response.ORD;
            }
            return formattedItem;
          })
        );
         //Case Followup Receipt Date, Case Initial Receipt Date -- cipla
        // const allOpenCases = await fetchAllOpenCases(true, clientId);
        // const assignNewWorkFlowCases = caseAllocation(newWorkFlowCases, allOpenCases, assignies, clientId);
        if(newWorkFlowCases && newWorkFlowCases.length){
        try {
          await axios.post(`${API_URL}/cases/`, newWorkFlowCases)
        } catch (error) {
          console.error('error', error);
          alert("Failed to asign cases.")
        }
      }
      }

    }
    
  }

}

const findIsActiveCase = (llCase, activeCase) => {
  if(llCase && activeCase){
    let llCaseNumber = llCase["Case Number"] || llCase["Case ID"] || llCase["Case Num"] || ""
    let isActive = llCaseNumber?.toLowerCase().trim() === activeCase.caseNumber?.toLowerCase().trim()
    return isActive
  }else{
    return false
  }  
}

export const getEmployees = async () => {
  try {
    const response = await axios.get(`${API_URL}/employee`);
    return response.data;
  } catch (error) {
    console.error('Error fetching employees:', error);
    // throw error;
  }
};

export const deleteCases = async (ids) => {
  let caseIds;
  if (!ids || ids.length === 0) {
    console.error('No case IDs provided for deletion');
    return;
  }
  if (Array.isArray(ids) && ids.length === 1) {
    caseIds = {"id" : ids[0]}; // Ensure ids is an array
  } else {
    caseIds = {"ids" : ids}; // Convert to the expected format
  }
  try {
    const response = await axios.delete(`${API_URL}/cases`, {
      data: caseIds, // Use the data property for DELETE requests with a body
      headers: {
        'Content-Type': 'application/json'
      }
    });
    return response.data;
  } catch (error) {
    console.error('Error deleting cases:', error);
    // throw error;
  }
}

export const postEmployee = async (employee) => {
  try {
    const res = await axios.post(`${API_URL}/employee/addEmployee`, employee);
    return res.data;
  } catch (error) {
    console.error('Error posting employee:', error);
    throw error; // Always good to throw it for error handling on frontend
  }
};

export const getClients = async () => {
  try {
    const response = await axios.get(`${API_URL}/clients`);
    return response.data;
  } catch (error) {
    console.error('Error fetching clients:', error);
    // throw error;
  }
}

export const updateCase = async (item) => {
  let formattedItems;
  let id;
  if(Array.isArray(item)){
    formattedItems = item.map(value => formatToCases(value));
    id = 'bulk-update'
  }else{
    formattedItems = formatToCases(item);
    id = item.id;
  }
  try {
    const response = await axios.put(`${API_URL}/cases/${id}`, formattedItems);
    return response.data;
  } catch (error) {
    console.error('Error updating cases:', error);
  }
}

export const updateEmployee = async(employee) => {
try {
    const response = await axios.put(`${API_URL}/employee/${employee.id}`, employee);
    return response.data;
  } catch (error) {
    console.error('Error fetching employees:', error);
    // throw error;
  }
}

export const deleteEmployees = async(ids) => {
  const deleteIds = {"ids": ids}

  try {
    const response = await axios.delete(`${API_URL}/employee`, {
      data: deleteIds,
      headers: {
        'Content-Type': 'application/json'
      }
    });
    return response
  } catch (error) {
    console.error("Error deleting Employee(s) ", error)
  }
}


export const updateToNext = async (updatedCase) => {
  const assignies = await getEmployees();
  const clientAssignies = assignies.filter((item) => item.projectId.toString() === updatedCase.project_id.toString() && !item.onLeave);
  const allOpenCases = await fetchAllOpenCases(true, updatedCase.project_id);
  const selectedClientOpenCases = allOpenCases.filter(
    (item) => item.project_id.toString() === updatedCase.project_id.toString());
  const [deAvailabe, qrAvailabe, mrAvailable, triageesAvailable, reportingAvailable] = userAssignedCasesCount(clientAssignies, selectedClientOpenCases);

   if(updatedCase.caseStatus?.toLowerCase().trim().includes('triage')){
      const nextAvailableUserName = triageesAvailable.sort((a,b) => a.count - b.count)[0]
      updatedCase.isCaseOpen = true
      if(nextAvailableUserName.maxCount > nextAvailableUserName.count){
      updatedCase.triageAssignedTo = nextAvailableUserName.username
      updatedCase.triageAssignedAt = formattedIST()      
      updatedCase.triageStatus = "Assigned";
      }
    }

    if(updatedCase.caseStatus?.toLowerCase().trim() === "data entry"){
      const nextAvailableUserName = deAvailabe.sort((a,b) => a.count - b.count)[0]
      if(nextAvailableUserName.maxCount > nextAvailableUserName.count){
        updatedCase.de = nextAvailableUserName.username;
        updatedCase.assignedDateDe = formattedIST()
        updatedCase.deStatus = "Assigned";
        updatedCase.isCaseOpen = true
        updatedCase.triageCompletedAt = formattedIST()
      }
    }
     if(updatedCase.caseStatus?.toLowerCase().trim() === "quality review"){
      const nextAvailableUserName = qrAvailabe.sort((a,b) => a.count - b.count)[0]
      if(nextAvailableUserName.maxCount > nextAvailableUserName.count){
      updatedCase.qr = nextAvailableUserName.username
      updatedCase.assignedDateQr = formattedIST()
      updatedCase.completedDateDE = formattedIST()      
      updatedCase.isCaseOpen = true
      updatedCase.qrStatus = "Assigned";
      }
    }
    if(updatedCase.caseStatus?.toLowerCase().trim() === "medical review"){
      const nextAvailableUserName = mrAvailable.sort((a,b) => a.count - b.count)[0]?.username
      updatedCase.mr = nextAvailableUserName
      updatedCase.assignedDateMr = formattedIST()
      updatedCase.completedDateQR = formattedIST()
      updatedCase.isCaseOpen = true
      updatedCase.mrStatus = "Assigned";
    }
   
    if(updatedCase.caseStatus?.toLowerCase().trim() === "reporting"){
      const nextAvailableUserName = reportingAvailable.sort((a,b) => a.count - b.count)[0]?.username      
      updatedCase.completedDateMr = formattedIST()
      updatedCase.reportingAssignedAt = formattedIST()
      updatedCase.isCaseOpen = true
      updatedCase.reportingStatus = "Assigned";
      updatedCase.reportingAssignedTo = nextAvailableUserName
    }
    if(updatedCase.caseStatus?.toLowerCase().trim() === "case archival" || updatedCase.caseStatus?.toLowerCase().trim() === "archival"){
      updatedCase.reportingCompletedAt = formattedIST()
      updatedCase.isCaseOpen = false
    }
    modifiedNameDate(updatedCase)
    await updateCase(updatedCase)
    return updatedCase;
}

export const addClient = async(client) => {
 try {
    const res = await axios.post(`${API_URL}/clients/`, client);
    return res.data;
  } catch (error) {
    console.error('Error posting client:', error);
    throw error.response; // Always good to throw it for error handling on frontend
  }
}

export const deleteClients = async (clientIds) =>{
  const client_Ids = {"ids": clientIds};

  try {
    const res = await axios.delete(`${API_URL}/clients/`, {
      data: client_Ids,
      headers:{
        'Content-Type' : 'application/json'
      }
    })
    return res;
  } catch (error) {
    console.error("Error deleting client(s)", error);
  }
}

export const postBookInCase = async (cases, clientId, xml_nonXmlTab, currectData) => {
  let existingData = currectData;
  const existingBookInCases = await fetchBookInCases(clientId)
   if(existingBookInCases && existingBookInCases.length > 0){
    existingData = existingBookInCases
   }
  let bookInCases = []
  if (!Array.isArray(cases) || !clientId) {
    if(xml_nonXmlTab?.toLowerCase() === 'xml') {
      const existingCase = existingData?.find(item => item.safetyReportId === cases.safetyReportId);
      if(existingCase) {
        alert("Case already exists with Safety Report ID: (" + existingCase.safetyReportId + ")");
        return [];
      }
    }
    if(xml_nonXmlTab?.toLowerCase() === 'non-xml') {
      const existingCase = existingData?.find(item => item.OM_ID === cases.OM_ID);
      if(existingCase) {
        alert("Case already exists with OM ID: (" + existingCase.OM_ID + ")");
        return [];
      }
    }
    bookInCases = { ...cases, 
      caseStatus: "BookIn", 
      project_id: clientId, 
      bookInAssignedDate : formattedIST(), 
      bookInWorkStatus: "Assigned", 
      bookInType: xml_nonXmlTab
    };
  }else{
   
    bookInCases = cases.reduce((acc, item) => {
      const formattedItem = mapCaseToApiFormat(item, clientId);
      const exists = existingData?.some(
        (existing) => existing.safetyReportId === formattedItem.safetyReportId
      );

      if (!exists) {
        formattedItem.isCaseOpen = true;
        formattedItem.bookInType = xml_nonXmlTab;
        formattedItem.caseStatus = "BookIn";
        formattedItem.project_id = clientId;
        // formattedItem.bookInWorkStatus = "Assigned";
        // formattedItem.bookInAssignedDate = formattedIST()
        acc.push(formattedItem);
      }
      return acc;
    }, []);
  }
  
  if(!bookInCases || (Array.isArray(bookInCases) && bookInCases.length === 0)) {
    return [];
  }
  let assignedBookInCases = bookInCases;
  if(bookInCases.length > 0){
     const assignies = await getEmployees()
    assignedBookInCases = bookInCaseAllocation(bookInCases, existingData, assignies, clientId) 
  }
  try {
    const res = await axios.post(`${API_URL}/cases/`, assignedBookInCases);
    return res.data;
  } catch (error) {
    console.error('Error posting book-in case(s):', error);
    throw error.response;
  }
}

export const fetchBookInCases = async (clientId, type) => {
  try {
    const res = await axios.get(`${API_URL}/cases/`,{params:{ status: "BookIn", bookInType : type, project_id : clientId}});
    return res.data;
  } catch (error) {
    console.error('Error fetching book-in cases:', error);
    throw error.response;
  }
}

export const updateClient = async(data) => {
  const client = modifiedNameDate(data)
  try {
    const res = await axios.put(`${API_URL}/clients/${client.id}`,client);
    return res.data;
  } catch (error) {
    console.error('Error fetching book-in cases:', error);
    throw error.response;
  }
}
