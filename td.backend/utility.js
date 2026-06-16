import { createdNameDate, formattedIST, getDaysOpen, mapCaseToApiFormat, userAssignedCasesCount } from "./common.js";
import { bulkUpdateClientWorkFlowCases } from "./controllers/clientWorkFlowCases.controller.js";
import { fetchAllClientWFCases, fetchAvailableEmployees, fetchOpenCases, postNewCases, sortedCasesOnPriority, updateCase } from "./services.js";

const xmlSources = ['L2A', 'MLM', 'MHRA', 'China HA', 'China HA (R3 XML files)']
const nonXmlSources = ['Clinical trials','Canada MHPD', 'MHPD', 'Literature', 'NAG', 'NAG/MICC', 'MICC','I&EM, EU','Amgen', 'TGA-Australia DAEN']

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
    return {status: 400, error: 'No employees found for case assignment. Please add employees.'};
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

  for (const item of dataFromLL) {
  // dataFromLL.forEach(item => {
    let llCase = mapCaseToApiFormat(item, clientId);
    const caseStatusLL = llCase.caseStatus
    const normalizedCaseStatus = normalize(caseStatusLL)
    llCase.casesOpen = getDaysOpen(llCase);
    const caseNumber = normalize(llCase.caseNumber);
    if(!caseStatusLL) continue;
    
    let existingCase = allOpenCases?.find(c => normalize(c.caseNumber) === caseNumber);
    const sameCaseStatus = existingCase && normalize(existingCase.caseStatus) === normalizedCaseStatus; 
    // const classifiedCases = classifyCases(mappedCases);
    if(sameCaseStatus && !clientWorkFlowCasesMap?.has(caseNumber)) continue; // if case status is same, no update needed, skip to next case

    if(hasBookIn && hasTriage){
      llCase.code = sourceBasedClassification(llCase)
    }
    
    if(normalizedCaseStatus?.includes('triage') || normalizedCaseStatus === 'review'){
      if(hasTriage){
        if(existingCase){
          const wCase = updatedCaseFields(existingCase, caseStatusLL);
          if(!wCase.triageAssignedTo){
            unAssignedTriageCases.push(wCase);
          }else{
            triageCasesToUpdate.push(wCase);
          }
        }else{
          const caseToCreate = createdNameDate(llCase, createdBy);
           newTriageCases.push(caseToCreate);
        }       
      }
    }else if(normalizedCaseStatus === 'intake and assessment' && hasBookIn && hasTriage){
      
      processIntakeCases(llCase, xml_NonXmlCasesToUpdate, xmlCasesToCreate, nonXMlCasesToCreate, existingCase, createdBy)

    }else if(!normalizedCaseStatus?.includes('triage')){
      const caseNumber = normalize(llCase.caseNumber);
      const clientWorkFlowCase = clientWorkFlowCasesMap?.get(caseNumber);
      if(existingCase){
        if(normalize(existingCase.caseStatus) === 'bookin') continue; // if case is in bookin, skip processing as it will be handled in bookin section
          const wCase = updatedCaseFields(existingCase, caseStatusLL);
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
            workFlowCasesToCreate.push(caseToCreate);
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

  if(hasBookIn && hasTriage){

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
  return  {created: createdCasesCount, updated: updatedCasesCount};
}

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

const processIntakeCases = (intakeAssCase, xml_NonXmlCasesToUpdate, xmlCasesToCreate, nonXMlCasesToCreate, activeBookInCase, createdBy) => {
    if(intakeAssCase.caseStatus?.toLowerCase().trim() === 'intake and assessment'){
      const key = intakeAssCase.caseNumber || intakeAssCase.rctNumber      
      const code = sourceBasedClassification(intakeAssCase);

      if(activeBookInCase){
        xml_NonXmlCasesToUpdate.set(key, {...activeBookInCase, caseStatus: intakeAssCase.caseStatus, code : code})
      }else {
        if(code){
          if(xmlSources.includes(code)){
            const value = {...intakeAssCase, bookInType : 'xml', code: code, createdOn: formattedIST(), createdBy: createdBy || null}
            xmlCasesToCreate.set(key, value)
          }else if(nonXmlSources.includes(code)){
            const value = {...intakeAssCase, bookInType : 'non-xml', code: code, createdOn: formattedIST(), createdBy: createdBy || null}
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
      code = 'i&EM, EU';
    }
    if(!code) code = 'i&EM, EU';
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
