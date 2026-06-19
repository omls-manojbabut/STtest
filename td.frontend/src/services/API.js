import axios from 'axios';
import { bookInCaseAllocation, mapCaseToApiFormat } from './Common';
import { formattedIST, formatToCases } from '../Utility';
import { getUsers } from './FetchUsersByGraphApi';
import { modifiedNameDate } from './Helpers';
import { CV } from '../commonVariables/Variables';

const API_URL = process.env.REACT_APP_SERVER_API ?`${process.env.REACT_APP_SERVER_API}/api` : 'http://localhost:5000/api';

export const fetchAllTraigeCases = async (client_id, status, page = 1, size = 100, triageAssignedTo) => {
  try {
    const response = await axios.get(`${API_URL}/cases`,
      { 
        params: { isOpen: true, 
          project_id : client_id, 
          triage: status, 
          page, size, 
        ...(triageAssignedTo ? { triageAssignedTo: triageAssignedTo } : {})
        }
      }
    );
    return response.data;
  } catch (error) {
    console.error('Error fetching all cases:', error);
    // throw error;
  }
};

export const fetchAllOpenCases = async (isOpen, client_id, hasStatus, page, size) => {
  try {
    const response = await axios.get(`${API_URL}/cases`, 
      { params: 
        {isOpen: isOpen, 
          project_id : client_id,
          ...(page && size ? { page: page, size: size } : {}),
         ...(hasStatus ? { status: CV.caseStatus} : {})
        }
        });
    return response.data;
  } catch (error) {
    console.error('Error fetching all open cases:', error);
    // throw error;
    return;
  }
};

const normalizeFilters = (filters) => {
  const result = {};

  Object.keys(filters || {}).forEach((key) => {
    const f = filters[key];

    if (!f?.filterVal) return;

    result[key] = {
      value: f.filterVal,
      type: f.filterType,
      comparator: f.comparator || 'LIKE'
    };
  });

  return result;
};

export const fetchFilteredCases = async (filters, page, sizePerPage, sortField, sortOrder, currentClientId, status, noPage, bookInType, bookInAssignedTo) => {
  const payload = {
        filtersToApply: normalizeFilters(filters), 
        page, sizePerPage, sortField, sortOrder, 
        isOpen: status ? true : false, // fetch all cases found on selected date rage open or close if status has no value
        applyFilters: true, 
        project_id: currentClientId,
        status: status,
        isAll: noPage,
       ...(bookInType ? { bookInType: bookInType } : {}),
       ...(bookInAssignedTo ? { bookInAssignedTo: bookInAssignedTo } : {})
      }
  try {
    const res = await axios.post(`${API_URL}/cases/`, payload)
    return res.data
  } catch (error) {
    console.error('error', error);
    return {
      total: 0,
      page: page || 1,
      pageSize: sizePerPage || 100,
      data: [],
      error: true,
    };
    // alert("Failed to fetch cases.")
  }
};

export const fetchClosedCases = async (isOpen,projectId) => {
  try {
    const response = await axios.get(`${API_URL}/cases`, 
      { 
        params: {
          isOpen: isOpen, 
          project_id : projectId,
          isClosed: true
      }})
    return response.data;
  } catch (error) {
    console.error('Error fetching all open cases:', error);
    // throw error;
  }
};

export const fetchByCaseNumberAll = async (caseNumber, project_id) => {
  try {
    const response = await axios.get(`${API_URL}/cases/by-number/${encodeURIComponent(caseNumber)}`, { params: { project_id, isOpen: true } });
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

export const postFile = async(formData, clientId, hasBookInFeature, hasTriageFeature) => {
  try {
    formData.append("clientId", clientId);
    formData.append("bookInFeature", hasBookInFeature);
    formData.append("triageFeature", hasTriageFeature);
    formData.append("createdBy", localStorage.getItem("userName"));

    const response = await axios.post(`${API_URL}/cases/upload-csv`, formData,{
      headers : {"Content-Type": "multipart/form-data"},
    })    
    return response;
  } catch (error) {
    console.error("Error uploading file", error);
    return {error: "Error uploading file"}
  }
}

export const postCases = async (dataFromLL, clientId) => {
  let deQrMrCases = dataFromLL.filter(item => !item["Case Status"]?.toLowerCase().trim().includes('triage'))

  const activeWorkFlowCases = await fetchAllOpenCases(true, clientId);

  if(deQrMrCases && deQrMrCases.length){
    const fromMasterTracker = deQrMrCases.filter((item) => item["IRD/FRD"] || item['DE'] || item['de'] 
      || item['QR'] || item['qr'] || item['MR'] || item['mr'] || item['Reporting'] || item['reporting'])

    if(fromMasterTracker && fromMasterTracker.length){
      let newWorkFlowCases = deQrMrCases.filter((item) => !activeWorkFlowCases?.find((activeCase) => findIsActiveCase(item, activeCase)));
      if(newWorkFlowCases && newWorkFlowCases.length){
        const graphUsers = await getUsers();
        newWorkFlowCases = await Promise.all(
          newWorkFlowCases.map(async (item) => {
            let formattedItem = mapCaseToApiFormat(item, clientId, graphUsers);
            return formattedItem;
          })
        );
        await createNewCases(newWorkFlowCases);
      }
    }
  }
}

const findIsActiveCase = (llCase, activeCase) => {
  if(llCase && activeCase){
    let llCaseNumber = llCase["Case Number"] || llCase["Case ID"] || llCase["Case Num"] || ""    
    let isActive = llCaseNumber?.toString().toLowerCase().trim() === activeCase.caseNumber?.toLowerCase().trim()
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
    alert("Failed to update case(s). Please refresh and try again.")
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

export const addClient = async(client) => {
 try {
    const res = await axios.post(`${API_URL}/clients/`, client);
    return res.data;
  } catch (error) {
    console.error('Error posting client:', error);
    throw error.response;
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
    alert("Deletion failed: The selected client(s) are associated with other records. Remove or update those dependencies before proceeding.");
  }
}

export const postBookInCase = async (cases, clientId, xml_nonXmlTab, currentData, status) => {
  let existingData = currentData;
  const existingBookInCases = await fetchBookInCases(clientId, xml_nonXmlTab)
   if(existingBookInCases && existingBookInCases.length > 0){
    existingData = existingBookInCases
   }
  let bookInCases = []
  if (!Array.isArray(cases) || !clientId) {
    bookInCases = { ...cases, 
      caseStatus: status, 
      project_id: clientId, 
      bookInAssignedDate : cases.bookInAssignedTo ? formattedIST() : null, 
      bookInWorkStatus: cases.bookInAssignedTo ? "Assigned" : null, 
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
        formattedItem.caseStatus = status;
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
    const assignees = await getEmployees()
    assignedBookInCases = bookInCaseAllocation(bookInCases, existingData, assignees, clientId) 
  }
  return await createNewCases(assignedBookInCases);
}

export const fetchBookInCases = async (clientId, type, page, size, status, bookInAssignedTo) => {
  try {
    const res = await axios.get(`${API_URL}/cases/`,{params:{ 
      status: status ? 'Intake and Assessment' : 'BookIn', 
      bookInType : type, 
      project_id : clientId,
      page: page, size: size,
      bookInAssignedTo : bookInAssignedTo,
      isOpen: true
    }});
    return res.data;
  } catch (error) {
    console.error('Error fetching book-in cases:', error);
    throw error.response;
  }
}

export const fetchAllAssignedCases = async (clientId, to, value) => {
  try {
    const res = await axios.get(`${API_URL}/cases/`,{params:{ assignedTo: value, key: to, project_id : clientId}});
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

export const createNewCases = async(data)=>{
    try {
    const res = await axios.post(`${API_URL}/cases/`, data);
    return res.data;
  } catch (error) {
    console.error('Error posting case(s):', error);
    throw error.response;
  }
}

export const createNewClientWorkFlowCase = async(data)=>{
  try {
    const res = await axios.post(`${API_URL}/clientWorkFlowCases/`, data);
    return res.data;
  } catch (error) {
    console.error('Error posting case(s):', error);
    throw error.response;
  }
}

export const fetchClientWorkFlowCases = async(clientId, isCaseOpen, dateRange) => {
  try {
    const res = await axios.get(`${API_URL}/clientWorkFlowCases/`, { params:
      { projectId : clientId, isCaseOpen,  ...(dateRange ? { casePullDateFrom: dateRange.from, casePullDateTo: dateRange.to } : {})}
    });
    return res.data;
  } catch (error) {
    console.error('Error fetching client workflow cases:', error);
    throw error.response;
  }
}

export const updateClientWorkFlowCase = async(data) => {
  try {
    const res = await axios.put(`${API_URL}/clientWorkFlowCases/${data.id}`, data);
    return res.data;
  }
    catch (error) { 
    console.error('Error updating client workflow case:', error);
    throw error.response;
  }
}

export const deleteClientWorkFlowCases = async(ids) => {
  const caseIds = {"ids": ids};
  try {
    const res = await axios.delete(`${API_URL}/clientWorkFlowCases/`, {
      data: caseIds,
      headers: {
        'Content-Type': 'application/json'      }
    });
    return res.data;
  } catch (error) {
    console.error('Error deleting client workflow cases:', error);
    throw error.response;
  }
};
