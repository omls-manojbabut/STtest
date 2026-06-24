import { formattedIST } from "../Utility";
import { fetchAllOpenCases, fetchClientWorkFlowCases, getEmployees, updateCase } from "./API";
import { userAssignedCasesCount } from "./Common";
import { modifiedNameDate } from "./Helpers";

export const updateCaseFields = (caseItem, field, newValue, hasBookInFeature, hasTriageFeature) => {
    let updatedCase = { ...caseItem };
    const now = formattedIST();
    const statusConfig = {
        deStatus: {
          startKey: "deStartedAt",
          nextStatus: "Quality Review",
        },
        qrStatus: {
          startKey: "qrStartedAt",
          nextStatus: "Medical Review",
        },
        mrStatus: {
          startKey: "mrStartedAt",
          nextStatus: "Reporting",
        },
        triageStatus: {
          startKey: "triageStartedAt",
          nextStatus:  hasBookInFeature && hasTriageFeature ? 'Full Data Entry' : "Data Entry",
          openOnComplete: true,
        },
        reportingStatus: {
          startKey: "reportingStartedAt",
          nextStatus: hasBookInFeature && hasTriageFeature ? 'Exit' : hasBookInFeature ? "Archival" : "Case Archival",
          closeOnComplete: true,
          setReportingCompleted: true,
        },
        bookInWorkStatus: {
          startKey: "bookInWorkStartedAt",
          nextStatus:  hasBookInFeature && hasTriageFeature ? 'Review' : "Data Entry",
         }
    };
    const fieldConfig = statusConfig[field]
    if(newValue === "In Progress"){
      updatedCase[fieldConfig.startKey] = updatedCase[fieldConfig.startKey] ?? now
    }
    if(newValue === "Completed"){
      // Special handling for QR status when case is Non-Significant and has follow-up in initial FUP.
      if(field === "qrStatus" && updatedCase.significance?.trim() === "Non-Significant" 
          && hasTriageFeature && !hasBookInFeature && updatedCase.inital_fup?.trim().toLowerCase().includes('follow-up')){
        updatedCase.caseStatus = "Reporting"
        updatedCase.completedDateQR = now;
      }else{
        updatedCase.caseStatus = fieldConfig?.nextStatus;
      }
      if(fieldConfig.openOnComplete) updatedCase.isCaseOpen = true;
      if(fieldConfig.closeOnComplete) updatedCase.isCaseOpen = false;
      if(fieldConfig.setReportingCompleted) updatedCase.reportingCompletedAt = now;
    }
    return updatedCase;
}

export const updateToNext = async (updatedCase, toSkipClientCases, noUpdate) => {
  const assignees = await getEmployees();
  const clientAssignees = assignees.filter((item) => item.projectId.toString() === updatedCase.project_id.toString() && !item.onLeave);
  const allOpenCases = await fetchAllOpenCases(true, updatedCase.project_id);
  let toSkipAssignment = false
  if(toSkipClientCases){
    const clientCases = await fetchClientWorkFlowCases(updatedCase.project_id, true);
    const caseInClientCases = clientCases?.find(item => item.caseNumber?.trim()  === updatedCase.caseNumber?.trim() )
    if(updatedCase.caseNumber?.trim() === caseInClientCases?.caseNumber?.trim() ){
      toSkipAssignment = true
    }
  }

  const selectedClientOpenCases = allOpenCases.filter(
    (item) => item.project_id.toString() === updatedCase.project_id.toString());
  const [deAvailable, qrAvailabe, mrAvailable, triageesAvailable, ,reportingAvailable] = userAssignedCasesCount(clientAssignees, selectedClientOpenCases);
  const updatedCaseStatus = updatedCase.caseStatus?.toLowerCase().trim()
  
  if(updatedCaseStatus === "case archival" || updatedCaseStatus === "archival"){
    updatedCase.reportingCompletedAt = formattedIST()
    updatedCase.isCaseOpen = false
  }

   if(updatedCaseStatus.includes('triage') || updatedCaseStatus === 'review'){
      const nextAvailableUserName = triageesAvailable.sort((a,b) => a.count - b.count)[0]
      updatedCase.isCaseOpen = true
      if(nextAvailableUserName?.maxCount > nextAvailableUserName?.count){
        updatedCase.triageAssignedTo = nextAvailableUserName.username
        updatedCase.triageAssignedAt = formattedIST()      
        updatedCase.triageStatus = "Assigned";
      }
      if(updatedCase.bookInWorkStatus?.toLowerCase().trim() === "completed"){
        updatedCase.bookInCompletedAt = formattedIST()
      }
    }

    if(updatedCaseStatus === "data entry" || updatedCaseStatus === "full data entry"){
      const nextAvailableUserName = deAvailable.sort((a,b) => a.count - b.count)[0]
      if(nextAvailableUserName?.maxCount > nextAvailableUserName?.count && !toSkipAssignment){
        updatedCase.de = nextAvailableUserName.username;
        updatedCase.assignedDateDe = formattedIST()
        updatedCase.deStatus = "Assigned";
        updatedCase.isCaseOpen = true
      }
      if(updatedCase.triageStatus?.toLowerCase().trim() === "completed"){
        updatedCase.triageCompletedAt = formattedIST()
      }
      if(updatedCase.bookInWorkStatus?.toLowerCase().trim() === "completed"){
        updatedCase.bookInCompletedAt =  updatedCase.bookInCompletedAt || formattedIST()
      }
    }

     if(updatedCaseStatus === "quality review"){
      const nextAvailableUserName = qrAvailabe.sort((a,b) => a.count - b.count)[0]
      if(nextAvailableUserName?.maxCount > nextAvailableUserName?.count && !toSkipAssignment){
      updatedCase.qr = nextAvailableUserName.username
      updatedCase.assignedDateQr = formattedIST()
      updatedCase.isCaseOpen = true
      updatedCase.qrStatus = "Assigned";
      }
      updatedCase.completedDateDE = formattedIST()
    }

    if(updatedCaseStatus === "medical review"){
      if(updatedCase.QRComment?.toLowerCase().replace(/\s+/g, '').includes('nomrneeded')){
        updatedCase.caseStatus = "Quality Review";
        updatedCase.isCaseOpen = true;
        updatedCase.assignedDateMr = null;
      }else{
        const nextAvailableUserName = mrAvailable.sort((a,b) => a.count - b.count)[0]?.username
        updatedCase.mr = nextAvailableUserName || null
        updatedCase.assignedDateMr = nextAvailableUserName ? formattedIST() : null
        updatedCase.isCaseOpen = true
        updatedCase.mrStatus = nextAvailableUserName ? "Assigned" : null;
      }      
      updatedCase.completedDateQR = formattedIST()
    }
   
    if(updatedCaseStatus === "reporting"){
      const nextAvailableUserName = reportingAvailable.sort((a,b) => a.count - b.count)[0]?.username      
      updatedCase.completedDateMr = formattedIST()
      updatedCase.reportingAssignedAt = nextAvailableUserName ? formattedIST() : null
      updatedCase.isCaseOpen = true
      updatedCase.reportingStatus =  "Assigned";
      updatedCase.reportingAssignedTo = nextAvailableUserName || null;
    }
    if(noUpdate){
      return updatedCase
    }
    modifiedNameDate(updatedCase)
    await updateCase(updatedCase)
    return updatedCase;
}