import { CV } from "../commonVariables/Variables";
import { formattedIST } from "../Utility";
import { toast } from 'react-toastify';
import { updateCase } from "./API";
import { updateToNext } from "./Utills";

export const createdNameDate = (item) => {
  const loggedUserName = localStorage.getItem("userName");
  item.createdOn = formattedIST();
  item.createdBy = loggedUserName
  return item;
}

export const modifiedNameDate = (item) => {
  const loggedUserName = localStorage.getItem("userName");
  item.modifiedOn = formattedIST();
  item.modifiedBy = loggedUserName;
  return item;
}

export const getInitials = (name) => {
  if(name){
    let bits = name.split(' ');
    let initials = bits.reduce((acc, val) => {
      return acc + (val[0] || "");
    }, '').replace(/\W/g,'').toUpperCase();
    return initials;
  }else{
    return '';
  }
}

export const validateCaseNumber = (CaseNum, hasIntake_Review) => {
  if(hasIntake_Review) return true;
  if (!CaseNum || CaseNum.trim() === "") {
    toast.warn("Argus ID is mandatory to complete Book In. Please update the Argus ID.");
    return false;
  }
  const validRegex = /^[A-Za-z0-9]+$/; //allows number and alphabets
  const caseNumbers = CaseNum.split(',')
  let isValid = true;
  for (const caseNum of caseNumbers) {
    if (!validRegex.test(caseNum?.trim())) {    
      isValid = false;
      toast.warn(`No special characters allowed in Case ID - ${caseNum}`);
      break;
    }

    if (caseNum.trim().length > 11) {
      isValid = false;
      toast.warn(`Case ID - ${caseNum} should not be more than 11 characters.`);
      break;
    }
  }
  return isValid;
}

export const isAssignedToday = (assignedDate, completedDate) => {
  if (!assignedDate) return false;
  const assigned = new Date(assignedDate);
  const completed = new Date(completedDate);
  const today = new Date();
  const assignedToday = assigned.getDate() === today.getDate() && 
  assigned.getMonth() === today.getMonth() && 
  assigned.getFullYear() === today.getFullYear()

  const completedToday = !completedDate ? false : completed.getDate() === today.getDate() &&
  completed.getMonth() === today.getMonth() &&
  completed.getFullYear() === today.getFullYear()
  return assignedToday || completedToday;
}

export const statusUpdateFlow = async (caseItem, oldStatus, newStatus, isBookIn, toSkipClientCases) => {
  let updatedCase = { ...caseItem };
  const statusFlow = isBookIn ? CV.caseStatusOptionsCipla.map(option => option.value) : CV.caseStatusOptions.map(option => option.value);
  const oldIndex = statusFlow.indexOf(oldStatus);
  const newIndex = statusFlow.indexOf(newStatus);
  if (newIndex < oldIndex){ 
    if(newStatus === 'Data Entry' || newStatus === 'Full Data Entry'){
      updatedCase.qrStatus = null;
      updatedCase.mrStatus = null;
      updatedCase.reportingStatus = null;
      updatedCase.completedDateQR = null;
      updatedCase.completedDateMr = null;
      updatedCase.reportingCompletedAt = null;
      updatedCase.qr = null;
      updatedCase.mr = null;
      updatedCase.reportingAssignedTo = null;
      updatedCase.assignedDateQr = null;
      updatedCase.assignedDateMr = null;
      updatedCase.reportingAssignedAt = null;
      updatedCase.assignedDateDe = formattedIST();
      updatedCase.deStatus = 'Assigned';
      updatedCase.deStartedAt = null;
      updatedCase.completedDateDE = null;
    }
    if(newStatus === 'Quality Review'){
      updatedCase.mrStatus = null;
      updatedCase.reportingStatus = null;
      updatedCase.completedDateMr = null;
      updatedCase.reportingCompletedAt = null;
      updatedCase.mr = null;
      updatedCase.reportingAssignedTo = null;
      updatedCase.assignedDateMr = null;
      updatedCase.reportingAssignedAt = null;
      updatedCase.assignedDateQr = formattedIST();
      updatedCase.qrStatus = 'Assigned';
      updatedCase.qrStartedAt = null;
      updatedCase.completedDateQR = null;
    }
    if(newStatus === 'Medical Review'){
      updatedCase.reportingStatus = null;
      updatedCase.reportingCompletedAt = null;
      updatedCase.reportingAssignedTo = null;
      updatedCase.reportingAssignedAt = null;
      updatedCase.assignedDateMr = formattedIST();
      updatedCase.mrStatus = 'Assigned';
      updatedCase.mrStartedAt = null;
      updatedCase.completedDateMr = null;
    }
    if(newStatus === 'Reporting' || CV.reportingStatuses.includes(newStatus)){
      updatedCase.reportingAssignedAt = formattedIST();
      updatedCase.reportingStatus = 'Assigned';
    }
    updatedCase.isCaseOpen = true;
    if(newStatus === 'Case Archival' || newStatus === 'Closed'){
      updatedCase.isCaseOpen = false;
    }
    if(newStatus.toLowerCase().includes('triage')){
      updatedCase.de = null;
      updatedCase.deStatus = null;
      updatedCase.assignedDateDe = null;
      updatedCase.completedDateDE = null;
      updatedCase.deStartedAt = null;
      updatedCase.qr = null;
      updatedCase.qrStatus = null;
      updatedCase.assignedDateQr = null;
      updatedCase.completedDateQR = null;
      updatedCase.qrStartedAt = null;
      updatedCase.mr = null;
      updatedCase.mrStatus = null;
      updatedCase.assignedDateMr = null;
      updatedCase.completedDateMr = null;
      updatedCase.mrStartedAt = null;
      updatedCase.reportingAssignedTo = null;
      updatedCase.reportingAssignedAt = null;
      updatedCase.reportingStatus = null;
      updatedCase.reportingCompletedAt = null;
      updatedCase.triageAssignedAt = formattedIST();
      updatedCase.triageStatus = 'Assigned';
    }
    updatedCase = await updateToNext(updatedCase, toSkipClientCases);
    return updatedCase;
  }
  if(newIndex > oldIndex+1){
    toast.warn(`You cannot change the case status to ${newStatus} directly from ${oldStatus}. Please update it step by step.`);
    updatedCase.caseStatus = oldStatus;
  }else{
    updatedCase = await updateToNext(updatedCase, toSkipClientCases);
  }
  return updatedCase;
}

export const updateAssignmentFields = async (allCases, assignee, CaseStatus, hasTriageFeature, selectedCases,setMasterData) => {
    let columnToUpdate = '';
    let dateColumnToUpdate = '';
    let statusToUpdate = '';
    let completionDate = ''
    if(CaseStatus.includes('Triage') && hasTriageFeature){
      columnToUpdate = 'triageAssignedTo';
      dateColumnToUpdate = 'triageAssignedAt';
      statusToUpdate = 'triageStatus';
      completionDate = 'triageCompletedAt'
    }else if(CaseStatus === 'Data Entry'){
      columnToUpdate = 'de';
      dateColumnToUpdate = 'assignedDateDe';
      statusToUpdate = 'deStatus';
       completionDate = 'completedDateDE'
    }else if(CaseStatus === 'Quality Review'){
      columnToUpdate = 'qr';
      dateColumnToUpdate = 'assignedDateQr';
      statusToUpdate = 'qrStatus';
       completionDate = 'completedDateQR'
    }else if(CaseStatus === 'Medical Review'){
      columnToUpdate = 'mr';
      dateColumnToUpdate = 'assignedDateMr';
      statusToUpdate = 'mrStatus';
       completionDate = 'completedDateMr'
    }else if(CaseStatus === 'Reporting'){
      columnToUpdate = 'reportingAssignedTo';
      dateColumnToUpdate = 'reportingAssignedAt';
      statusToUpdate = 'reportingStatus';
      completionDate = 'reportingCompletedAt'
    }
    const updatedData = allCases.filter(item => selectedCases.includes(item.id))
    .map(item => ({ ...item, 
        [columnToUpdate]: assignee, 
        [dateColumnToUpdate]: assignee ? formattedIST() : null, 
        [statusToUpdate]:  assignee ? 'Assigned' : null,
        ...(assignee ? {} : { [completionDate]: null })
      }
    ));
    try {
      await updateCase(updatedData);
      setMasterData(prev => {
        const nonUpdatedData = prev.filter(item => !selectedCases.includes(item.id));
        return [...nonUpdatedData, ...updatedData];
      });
      toast.success("Assignee updated successfully.");
    } catch (error) {
      console.error("Error updating assignment fields:", error);
    }
    return updatedData;
}


const toMySQLDateTime = (isoString) => {
  if (!isoString) return null;

  const date = new Date(isoString);

  return date.toISOString()
};

const normalizeKey = (str) =>  str?.toLowerCase().replace(/[^a-z0-9]/g, '');

const buildNormalizedObject = (obj) => {
  const normalized = {};

  for (const key in obj) {
    normalized[normalizeKey(key)] = obj[key];
  }
  return normalized;
};

export const mapClientCasesToApiFormate = (cases) => {
  const loggedUserName = localStorage.getItem("userName");
  const currentClientId = localStorage.getItem("currentClient");
  return cases.map(c => {
    const normalizedCase = buildNormalizedObject(c);
    if(!normalizedCase) return null;
    return ({
      caseNumber: normalizedCase.arguscaseid || normalizedCase.caseNumber || null,
      caseType: normalizedCase.casetype || normalizedCase.caseType || null,
      caseStatus: normalizedCase.casestatus || normalizedCase.caseStatus || null,
      casePullDate: toMySQLDateTime(normalizedCase.crescentcasepulldate) || toMySQLDateTime(normalizedCase.casePullDate) || null,
      ird_frd: toMySQLDateTime(normalizedCase.irdfrd) || toMySQLDateTime(normalizedCase.ird_frd) || null,
      initial_followUp: normalizedCase.initialfollowupfollowupno  || normalizedCase.initial_followUp || null,
      comments: normalizedCase.comments  || normalizedCase.comments || null,
      createdBy: loggedUserName,
      createdOn: formattedIST(),
      projectId: Number(currentClientId),
      isCaseOpen: true,
    })
  });
}