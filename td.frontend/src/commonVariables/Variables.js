export const Intake_Review = {
  significanceOptions: [
    { value: '', label: '' },
    { value: 'Significant', label: 'Significant' },
    { value: 'Non-Significant', label: 'Non-Significant' },
  ],
  caseStatus: [
    { value: 'Intake and Assessment', label: 'Intake and Assessment' },
    { value: 'Review', label: 'Review' },
    { value: 'Full Data Entry', label: 'Full Data Entry' },
    { value: 'Initial', label: 'Initial' },
    { value: 'Medical Review', label: 'Medical Review' },
    { value: 'Quality Review', label: 'Quality Review' },
    { value: 'Supplemental Review', label: 'Supplemental Review' },
    { value: 'Distribute Transit', label: 'Distribute Transit' },
    { value: 'Distribute', label: 'Distribute' },
    { value: 'Final Review', label: 'Final Review' },
    { value: 'Translation', label: 'Translation' },
    { value: 'Exit', label: 'Exit'},
    { value: 'Case Deletion', label: 'Case Deletion' },
    { value: 'Non Case', label: 'Non Case' },
    { value: 'Minor Change', label: 'Minor Change' },
  ],
  seriousness : [
    { value: '', label: '' },
    { value: 'Serious', label: 'Serious' },
    { value: 'Not Serious', label: 'Not Serious' }
  ],
  xmlSources: [
    'EVHUMAN (L2A)',
    'MLM',
    'MHRA',
    'China HA (R3 XML files)'
  ],
  nonXmlSources:  [
    'Clinical trials',
    'Canada MHPD',
    'Literature',
    'MICC',
    'I&EM, EU spontaneous cases',
    'Amgen cases',
    'TGA-Australia DAEN cases'
  ]
}
export const GlobalBooleanOptions = [{ value: true, label: "Yes" }, { value: false, label: "No" }]
export const Yes_NO_Options = [{ value: '', label: '' }, {value: "Yes", label: "Yes"}, {value: "No", label: "No"}];
export const BookIn = {
validityOptions : [
  { value: '', label: '' },
  { value: 'Valid', label: 'Valid' },
  { value: 'Invalid', label: 'Invalid' },
],
bookInStatusOptions: [
  { value: '', label: '' },
  { value: 'Appended', label: 'Appended' },
  { value: 'Completed', label: 'Completed' },
  { value: 'Ignored', label: 'Ignored' },
  { value: 'Invalid', label: 'Invalid' },
  { value: 'Pending', label: 'Pending' }
],
caseIsFromOptions: [
  { value: '', label: '' },
  { value: 'DSD', label: 'DSD' },
  { value: 'Embase', label: 'Embase' },
],
initial_fupOptionsBookIn : [
  { value: '', label: '' },
  {value: "Initial", label: "Initial"}, 
  {value: "Follow-up", label: "Follow-up"}, 
  {value: "NA", label: "NA"},
],
seriousnessOptionsCipla: [
  { value: '', label: '' },  
  { value: "Serious (Fatal)", label: "Serious (Fatal)" },
  { value: "Serious (LT)", label: "Serious (LT)" },
  { value: "Serious", label: "Serious" },
  { value: "Non-Serious", label: "Non-Serious" },
],
reportTypeNXOptions : [
  { value: '', label: '' },
  { value: "Spontaneous", label: "Spontaneous" },
  { value: "Spontaneous Literature", label: "Spontaneous Literature" },
  { value: "Clinical Literature", label: "Clinical Literature" },
  { value: "Clinical Trail", label: "Clinical Trail" },
  { value: "Solicited", label: "Solicited" }
], 
yesNoNaOptions :[  { value: '', label: '' },{ value: "Yes", label: "Yes" }, { value: "No", label: "No" },{ value: "NA", label: "NA" }],
significanceOptions: [
  { value: '', label: '' },
  { value: 'NA', label: 'NA' },
  { value: 'SFU', label: 'SFU' },
  { value: 'NSFU', label: 'NSFU' },
  { value: 'Invalid', label: 'Invalid' },
  { value: 'Invalid-SFU', label: 'Invalid-SFU' },
  { value: 'Invalid-NSFU', label: 'Invalid-NSFU' },
]
}
export const CV = {
initial_fupOptions : [
  { value: '', label: '' },
  {value: "Initial", label: "Initial"}, 
  {value: "Follow-up", label: "Follow-up"}, 
  {value: "Follow-up open", label: "Follow-up Open"},
  {value:'Amendment',label:"Amendment"}],
caseStatusOptions : [
  // { value: '', label: '' },
  {value: "Triage", label: "Triage"},
  { value: 'Data Entry', label: 'Data Entry' },
  { value: 'Quality Review', label: 'Quality Review' },
  { value: 'Medical Review', label: 'Medical Review' },
  { value: 'Reporting', label: 'Reporting' },
  { value: 'Case Archival', label: 'Case Archival' }
],
caseStatusOptionsCipla : [
  // { value: '', label: '' },
  // {value: "Intake & Triage", label: "Intake & Triage"},
  { value: 'Data Entry', label: 'Data Entry' },
  { value: 'Quality Review', label: 'Quality Review' },
  { value: 'Medical Review', label: 'Medical Review' },
  { value: 'Reporting', label: 'Reporting' },
  { value: 'Case Archival', label: 'Case Archival' }
], 
reportTypeOptions : [
  { value: '', label: '' },
  { value: "Spontaneous", label: "Spontaneous" },
  { value: "True Spontaneous", label: "True Spontaneous" },
  { value: "Spontaneous Literature", label: "Spontaneous Literature" },
  { value: "Regulatory Authority", label: "Regulatory Authority" }
],
live_backlogOptions : [
  { value: '', label: '' },
  { value: "Live case", label: "Live case"},
  {value: "Backlog case", label: "Backlog case"}
],
destinationForReportingOptions : [
  { value: '', label: '' },
  { value: "EMA", label: "EMA" },
  { value: "MHRA", label: "MHRA" },
  { value: "Kosovo", label: "Kosovo" },
  { value: "EMA & MHRA", label: "EMA & MHRA" },
  { value: "EMA & Kosovo", label: "EMA & Kosovo" },
  { value: "MHRA & Kosovo", label: "MHRA & Kosovo" },
  { value: "EMA, MHRA & Kosovo", label: "EMA, MHRA & Kosovo" },
  { value: "Not Applicable (Non-Reportable)", label: "Not Applicable (Non-Reportable)" }
],
reportabilityOptions: [
  { value: '', label: '' },
  { value: "7-day Reportable", label: "7-Day Reportable" },
  { value: "15-day Reportable", label: "15-Day Reportable" },
  { value: "90-day Reportable", label: "90-Day Reportable" },
  { value: "Non-reportable", label: "Non-Reportable" }
],
reportabilityTriage: [
  { value: '', label: '' },
  { value: "15-day Reportable", label: "15-Day Reportable" },
  { value: "90-day Reportable", label: "90-Day Reportable" },
  { value: "Non-reportable", label: "Non-Reportable" }
],
eventSeriousnessOptions: [
  { value: '', label: '' },
  { value: "Death", label: "Death" },
  { value: "Life Threatening", label: "Life Threatening" },
  { value: "Hospitalized", label: "Hospitalized" },
  { value: "Disability", label: "Disability" },
  { value: "Intervention Required", label: "Intervention Required" },
  { value: "Medically Significant", label: "Medically Significant" },
  { value: "Congenital Anomaly", label: "Congenital Anomaly" },
  { value: "Other", label: "Other" },
  {value: 'NA', label: 'NA'}
],
partnerAsOptions : [
  { value: '', label: '' },
  {value: "Crescent as MAH" ,label: "Crescent as MAH"},
  {value: "Crescent as Distributor" ,label: "Crescent as Distributor"},
  {value: 'NA', label: 'NA'},
],
rolesOptionsCipla : [
  { value: 'None', label: 'None' },
  { value: 'Data Entry', label: 'Data Entry' },
  { value: 'Quality Review', label: 'Quality Review' },
  { value: 'Medical Review', label: 'Medical Review' },
  {value: 'Reporting', label: 'Reporting' },
  { value: 'Book In/XML', label: 'Book In/XML' },
  { value: 'Book In/Non-XML', label: 'Book In/Non-XML' }
],
rolesOptions : [
  { value: 'None', label: 'None' },
  { value: 'Data Entry', label: 'Data Entry' },
  { value: 'Quality Review', label: 'Quality Review' },
  { value: 'Medical Review', label: 'Medical Review' },
  {value: 'Reporting', label: 'Reporting' }
],
validityOptions : [
  { value: '', label: '' },
  { value: 'Valid', label: 'Valid' },
  { value: 'Invalid', label: 'Invalid' },
],
caseIsFromOptions: [
  { value: '', label: '' },
  { value: 'DSD', label: 'DSD' },
  { value: 'Embase', label: 'Embase' },
],
initial_fupOptionsBookIn : [
  { value: '', label: '' },
  {value: "Initial", label: "Initial"}, 
  {value: "Follow-up", label: "Follow-up"}, 
  {value: "NA", label: "NA"},
],
seriousnessOptionsCipla: [
  { value: '', label: '' },  
  { value: "Serious (Fatal)", label: "Serious (Fatal)" },
  { value: "Serious (LT)", label: "Serious (LT)" },
  { value: "Serious", label: "Serious" },
  { value: "Non-Serious", label: "Non-Serious" },
],
xmllabels : {  
"id": {type:"number", label: "ID", width: "100",  hide:true, isEditable: false},
"authorityNumber": {type:"text", label: "Authority Number", width: "200", isEditable: true},
"safetyReportId": {type:"text", label: "Safety Report ID", width: "200", isEditable: true}, 
"ReportType": {type:"text", label: "Type of Report", width: "130", isEditable: true},
"ird_frd": {type:"date", label: "IRD", width: "130", isEditable: true},
"frd": {type:"date", label: "FRD", width: "130", isEditable: true},
"inital_fup": {type:"select", label: "Initial/Follow-up", width: "130", options: BookIn.initial_fupOptionsBookIn, isEditable: true},
"suspect_drug": {type:"text", label: "Suspect", width: "140", isEditable: true},
"validity": {type:"select", label: "Validity", width: "120", options: BookIn.validityOptions, isEditable: true},
"caseNumber": {type:"text", label: "Argus ID", width: "140", isEditable: true},
"comments": {type:"textarea", label: "Comment", width: "200", isEditable: true},
"literatureCitation": {type:"textarea", label: "Literature Citation", width: "200", isEditable: true},
"linkedDeactivations": {type:"text", label: "Linked Deactivations", width: "130", isEditable: true},
"bookInAssignedTo": {type:"select", label: "Associate", width: "150", isEditable: false},
"bookInDate": {type:"date", label: "Bookin Date", width: "130", isEditable: true},
"bookInReceivedDate": {type:"date", label: "Receive Date", width: "130", isEditable: true},
"COI": {type:"text", label: "COI", width: "150", isEditable: true},
"SDEAObligation": {type:"text", label: "SDEA Obligation", width: "200", isEditable: true},
"seriousness": {type:"select", label: "Seriousness (fatal/Life threatening)", width: "150", options: BookIn.seriousnessOptionsCipla, isEditable: true},
"comment2": {type:"textarea", label: "Comment2", width: "200", isEditable: true},
"manualBookIn": {type:"select", label: "Manual Bookin", width:"100", options: Yes_NO_Options, isEditable: true},
"openWorkflow": {type:"select", label: "Open Workflow", width:"100", options: BookIn.yesNoNaOptions, isEditable: true},
"significance": {type:"select", label: "Significance", width: "200", options: BookIn.significanceOptions, isEditable: true}
},
nonXmlLabels : {
"id": {type:"number", label: "OM ID", width: "100", isEditable: false},
"ird_frd": {type:"date", label: "IRD", width: "130", isEditable: true},
"frd": {type:"date", label: "FRD", width: "130", isEditable: true},
"case_is_from": {type:"select", label: "CASE IS FROM", width: "100", options: BookIn.caseIsFromOptions, isEditable: true},
"subjectLine": {type:"textarea", label: "Subject Line", width: "200", isEditable: true},
"ReportType": {type:"select", label: "Report Type", width: "130", options: BookIn.reportTypeNXOptions, isEditable: true},
"title_of_the_article": { type:"textarea", label: "Title of the Article", width: "200", isEditable: true},
"bookInAssignedTo": {type:"select", label: "Assigned To", width: "150", isEditable: false},
// "bookInAssignedDate": {type:"date", label: "Assigned Date", width: "150"},
"bookInReceiptDate": {type:"date", label: "Book in Receipt Date", width: "130", isEditable: false},
"bookInDueDate": {type:"date", label: "Due Date", width: "130", isEditable: true},
"bookInCompletedAt": {type:"date", label: "Completed Date", width: "130", isEditable: false},//bookInCompletedAt
"inital_fup": {type:"select", label: "Initial/Follow-up", width: "130", options: BookIn.initial_fupOptionsBookIn, isEditable: true},
"bookInStatus": {type:"select", label: "Book-in status", width: "130", options: BookIn.bookInStatusOptions, isEditable: true},
"no_of_cases_created": {type:"number", label: "No. of cases created", width: "100", isEditable: true},
"casesOpen": {type:"number", label: "Days Open", width: "100", isEditable: false},
"TAT_date": {type:"text", label: "TAT date", width: "130", isEditable: false},
"allocation_Received_on": {type:"text", label: "Allocation Received on", width: "130", isEditable: false},
"caseNumber": {type:"text", label: "Case ID", width: "150", isEditable: true},
"COI": {type:"text", label: "COI", width: "150", isEditable: true},
"SDEAObligation": {type:"text", label: "SDEA Obligation", width: "200", isEditable: true},
"suspect_drug": {type:"text", label: "Suspect drug", width: "150", isEditable: true},
"event": {type:"textarea", label: "Event", width: "200", isEditable: true},
"comments": {type:"textarea", label: "Comment", width: "200", isEditable: true},
"seriousness": {type:"select", label: "Seriousness (fatal/Life threatening)", width: "150", options: BookIn.seriousnessOptionsCipla, isEditable: true},
"LOE": {type:"select", label: "LOE", width: "80", options: BookIn.yesNoNaOptions, isEditable: true},
"PQC": {type:"select", label: "PQC", width: "80",options: BookIn.yesNoNaOptions, isEditable: true},
"openWorkflow": { type: "select", label: "Open Workflow", width: "100", options: BookIn.yesNoNaOptions, isEditable: true},
"significance": {type:"select", label: "Significance", width: "200", options: BookIn.significanceOptions, isEditable: true},
},
xml_NonXmlLabels: {
  // "id": { type: "number", label: "", width: "100", hide: true, isEditable: false },
  "safetyReportId": { type: "text", label: "Safety Report ID / PC Number / Reference ID / XML Name", width: "200", isEditable: true },
  "ReportType": { type: "text", label: "Report Type", width: "100", options: BookIn.caseIsFromOptions, isEditable: true },
  "caseNumber": { type: "text", label: "AER#", width: "200", isEditable: true },
  "seriousness": { type: "text", label: "Case Seriousness", width: "150", isEditable: true },
  "rctNumber": { type: "text", label: "Receipt#", width: "200", isEditable: true }, //new
  "activityDueDate": {type:"date", label: "Activity Due Date", width: "130", isEditable: true},
  "bookInDueDate": {type:"date", label: "Case Due Date", width: "130", isEditable: true},
  "submissionDueDate": {type:"date", label: "Submission Due Date", width: "130", isEditable: true},
  "caseStatus": { type: "select", label: "WorkFlow Activity", options: Intake_Review.caseStatus, width: "220", isEditable: true },
  'regulatoryTimeLines': { type: "text", label: "Regulatory Time Lines", width: "150", isEditable: true }, //new
  "senderOrganizationCode": { type: "text", label: "Sender Organization as Coded", width: "200", isEditable: true }, //new
  "studyType": { type: "text", label: "Study Type", width: "150", isEditable: true }, //new
  'bookInAssignedTo': { type: "select", label: "Intake Assigned To", width: "150", isEditable: false },
  "region": { type: "text", label: "Region", width: "150", isEditable: true }, //new
  "COI": { type: "text", label: "Reporter Country", width: "150", isEditable: true },
  "bookInReceivedDate": { type: "date", label: "OMLS Email Received Date / Download Date", width: "200", isEditable: true },
  "inital_fup": { type: "select", label: "Assessed", width: "130", options: BookIn.initial_fupOptionsBookIn, isEditable: true },
  "version": { type: "text", label: "Version", width: "100", isEditable: true }, //new
  "ird_frd": { type: "date", label: "IRD/LRD", width: "130", isEditable: true },
  'is_globalMatrix': { type: "checkbox", label: "Global matrix Check Yes/No", width: "150", options: GlobalBooleanOptions, isEditable: true },//new
  'bookInStatus': { type: "text", label: "Application Status", width: "150", isEditable: true },
  "SDEAObligation": { type: "text", label: "Partner Obligation", width: "200", isEditable: true },
  "comment2": { type: "textarea", label: "Partner Obligation Comment", width: "220", isEditable: true }, //Partner Obligation Comment
  'partnerDueDate': { type: "date", label: "Partner Due Date/PMS Regulatory Timeline", width: "150", isEditable: true }, //new
  'is_SourceDocshared' : { type: "checkbox", label: "Share Source Doc (Yes/No)", width: "150", options: GlobalBooleanOptions, isEditable: true }, //new
  "significance": {type:"select", label: "Significance", width: "200", options: Intake_Review.significanceOptions, isEditable: true},
  // "frd": {type:"date", label: "LRD", width: "130", isEditable: true},  
  "suspect_drug": { type: "text", label: "Company Suspect Drugs", width: "150", isEditable: true },
  'nonCompanysuspectDrug': { type: "text", label: "Non-Company Suspect Drug", width: "150", isEditable: true }, //new
  "firstTriagePerformedBy": { type: "text", label: "First Triage Performed By", width: "180", isEditable: false },
  "firstTriagePerformedDate": { type: "date", label: "Triage Performed Date", width: "150", isEditable: false },
  "validity": { type: "text", label: "Validity", width: "120", isEditable: true },
  "comments": { type: "textarea", label: "Validity Comments", width: "200", isEditable: true },
  // 'initialAssessment': { type: "textarea", label: "Initial Assessment", width: "200", isEditable: true },  
  'is_pregnancyCase': { type: "checkbox", label: "Pregnancy Case (Yes/No)", width: "150", options: GlobalBooleanOptions, isEditable: true }, //new
  'code': { type: "text", label: "CODE", width: "150", isEditable: false }
},
annexureLabels: {
  "srNo": { type: "text", label: "Sr. No", width: "100" },
  "ReportType": { type: "text", label: "Report Type", width: "150" }, // re-arrenged
  'Source': { type: "text", label: "Source/Classification", width: "150" }, // new //Source/Classification 
  'safetyReportId': { type: "text", label: "Regulatory Authority number, Safety report ID/ Reference number", width: "200" },//new //authorityNumber, Regulatory Authority number, Safety report ID/ Reference number
  'COI': { type: "text", label: "Country of Incidence", width: "150" },//new - Country of Incidence 
  "ird_frd": { type: "text", label: "IRD", width: "120" },//re-arrenged
  "frd": { type: "text", label: "FRD", width: "120" },//re-arrenged
  'suspect_drug': { type: "text", label: "Primary Suspect", width: "150" },//new
  'primaryEvent': { type: "textarea", label: "Primary Event (Fatal/LT/Other Serious/Non-serious)", width: "200" },//new
  "seriousness": { type: "text", label: "Overall Case Seriousness", width: "150" },// label changed from Case Seriousness to Overall Case Seriousness
  "caseNumber": { type: "text", label: "Argus Case ID", width: "200" }, // label changed from Case ID to Argus Case ID
  'validity': { type: "text", label: "Case Validity", width: "120" }, // new  
  "reportability": { type: "text", label: "Case Reportability", width: "150" },
  "inital_fup": { type: "text", label: "Initial/Follow up (FU Version numbers)", width: "200" },
  'manualBookIn': { type: "text", label: "Manual Book-in", width: "150" }, //new
  'literatureCitation': { type: "text", label: "Literature Citation", width: "200" }, //new //to be added in DB
  'bookInAssignedTo': { type: "text", label: "Book-in By", width: "150" }, //new 
  'bookInDate': { type: "date", label: "Book-in date (DD-MMM-YYYY)", width: "150" }, //new 
  'commentsBookIn': { type: "text", label: "Comments (Book-in)", width: "200" }, //new //add in DB
  // "workflow": { type: "text", label: "Workflow", width: "180" }, 
  "triageAssignedTo": { type: "text", label: "Triage By", width: "200" },
  "triageCompletedAt": { type: "date", label: "Triage date (DD-MMM-YYYY)", width: "200" },
  // "de": { type: "text", label: "Case Sent to", width: "180" }, 
  // "createdAt": { type: "date", label: "Case Book-in Date", width: "200" },
  // "Country": { type: "text", label: "Country of Incidence (COI)", width: "220" },
  // "productName": { type: "text", label: "Product Name", width: "200" },
  "commentsTriage": { type: "text", label: "Comments (Triage)", width: "250" }, //added in DB
  "comments": { type: "text", label: "Comments", width: "250" }
},
significanceOptions: [
  { value: '', label: '' },
  { value: 'Invalid_Initial', label: 'Invalid_Initial' },
  { value: 'Invalid_NSFU_QC results', label: 'Invalid_NSFU_QC results' },
  { value: 'Invalid_SFU', label: 'Invalid_SFU' },
  { value: 'Invalid_SFU_QC results', label: 'Invalid_SFU_QC results' },
  { value: 'Invalid_Significant correction', label: 'Invalid_Significant correction' },
  { value: 'NNI', label: 'NNI' },
  { value: 'NSFU', label: 'NSFU' },
  { value: 'NSFU_QC results', label: 'NSFU_QC results' },
  { value: 'Invalid_NSFU', label: 'Invalid_NSFU' },
  { value: 'Invalid_NSFU-QC', label: 'Invalid_NSFU-QC' },
  { value: 'NSFU_Combination correction', label: 'NSFU_Combination correction' },
  { value: 'NSFU_CCC Correction', label: 'NSFU_CCC Correction' },
  { value: 'Invalid_NSFU_QC', label: 'Invalid_NSFU_QC' },
  { value: 'Invalid_NNI', label: 'Invalid_NNI' }
],
significanceOptionsTriage: [
  { value: '', label: '' },
  { value: 'Significant', label: 'Significant' },
  { value: 'Non-Significant', label: 'Non-Significant' },
],
caseStatus : 'Data Entry, Quality Review, Medical Review, Reporting, Distribute, Distribute Transit, Final Review, Full Data Entry, Minor Change, Supplemental Review, Translation, Case Deletion',
reportingStatuses : ['Reporting', 'Distribute', 'Distribute Transit', 'Final Review', 'Minor Change', 'Supplemental Review', 'Translation', 'Case Deletion'],
};