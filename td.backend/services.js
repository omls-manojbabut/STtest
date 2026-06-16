import dB from "./models/index.js";
import { formattedIST } from "./common.js";
import { normalize } from "./utility.js";
const Cases = dB.cases;
const Clients = dB.clients;
const Employees = dB.employeeTracker
const ClientWorkFlowCases = dB.clientWorkFlowCases;

export const fetchOneClient = async(name) => {
  const clients = await Clients.findOne({where:{name : name}});
  return clients.dataValues
}

export const fetchAvailableEmployees = async (project_id, level) =>{
  let where = {projectId: project_id, onLeave: false}
  if(level){
    where.level = level
  }
  const employees = await Employees.findAll({ where })
  return employees;
}

export const fetchOpenCases = async (project_id, isOpen, caseStatus, bookInType) =>{
  let where = {
    isCaseOpen : isOpen,
    project_id : project_id
  }
  if(caseStatus){
    where.caseStatus = caseStatus
  }
  if(bookInType){
    where.bookInType = bookInType
  }
  const cases = await Cases.findAll({ where });
  return cases
}

export const updateCase = async(casesToUpdate, modifiedBy) => {
  if (!Array.isArray(casesToUpdate)) {
    return { error: 'Request body must be an array of cases', status:400};
  }

  const modifiedOn = formattedIST()

  try {
    let successCount = [];
    const errors = []
    for (const caseData of casesToUpdate) {
      const { id, ...updateFields } = caseData;

      if (!id) {
        errors.push({ error: 'Missing ID', caseData });
        continue;
      }
      const payload = { ...updateFields, modifiedBy, modifiedOn }

      const [updated] = await Cases.update(payload, { where: { id } });

      if (updated) {
        successCount++;
      } else {
        errors.push({ error: 'Case not found for', id });
      }
    }
    if (errors.length > 0) {
      console.error('Errors found:', errors);
    }
    return successCount
  } catch (error) {
    console.error('Bulk update error:', error);
    throw {error: error, status : 500};
  }
}

export const postNewCases = async (newCases) => {
  try {
      if (Array.isArray(newCases)) {
        if (newCases.length === 0) {
          return 0; // No cases to create
        }
        const cases = await Cases.bulkCreate(newCases);
        
        return cases.length
      } else {
       const cases = await Cases.create(newCases);
       return cases.length
      }
    } catch (error) {
      console.error( "Error creating cases", error);
      throw error
    }
}

export const fetchAllClientWFCases = async (projectId) =>{
  const cases = await ClientWorkFlowCases.findAll({ where : {projectId: projectId, isCaseOpen: true}});
  return cases
}

export const sortedCasesOnPriority = (cases, hasBookIn, hasTriage) => {
  if(hasBookIn && !hasTriage){
    return prioritizeCases(cases)
  }
  if(!hasBookIn && hasTriage){
    return cases.sort((a, b) => getEffectivePriority(a) - getEffectivePriority(b)) 
  }
  return cases.sort((a, b) => b.casesOpen - a.casesOpen);
}

// Priority logic based on Days open and Seriousness
const EU_COUNTRIES = [
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", 
  "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE"
];

const EXCLUDED_COUNTRIES = new Set(["IN", "US", "UK", ...EU_COUNTRIES]);

function isSpecialCountry(country) {
  return country && !EXCLUDED_COUNTRIES.has(country);
}

function getPriority(item) {
  const days = Number(item.casesOpen || 0);

  const seriousness = item.seriousness?.trim();

  const isBusiness = item.Partner && normalize(item.Partner) !== 'na' && ['Serious', 'Non-Serious'].includes(seriousness) 
                        || item.SDEAObligation && normalize(item.SDEAObligation) !== 'na';

  const specialCountry = isSpecialCountry(item.Country);

  // ---------- SERIOUS ----------
  if (seriousness === "Serious") {
    if (days > 8) return 1;
    if (days === 8) return 7;
    if (days === 7) return 13;
    if (days === 6) return 19;
    if (days === 5) return 25;
    if (days === 4) return 30;
    if (days === 3) return 33;
    if (days === 2) return 36;
    if (days === 1) return 38;
    if (days === 0) return 40;
  }

  // ---------- NON SERIOUS ----------
  if (seriousness === "Non-Serious") {
    if (days > 12) return 2;
    if (days === 12) return 8;
    if (days === 11) return 14;
    if (days === 10) return 20;
    if (days === 9) return 26;
    if (days === 8) return 31;
    if (days === 7) return 34;
    if (days === 6) return 37;
    if (days === 5) return 39;
    if (days < 4) return 41;
  }

  // ---------- FATAL ----------
  if (seriousness === "Serious (Fatal)") {
    if (days > 3) return 3;
    if (days === 3) return 9;
    if (days === 2) return 15;
    if (days === 1) return 21;
    if (days === 0) return 27;
  }

  // ---------- LT ----------
  if (seriousness === "Serious (LT)") {
    if (days >= 3) return 4;
    if (days === 2) return 10;
    if (days === 1) return 16;
    if (days === 0) return 22;
  }

  // ---------- BUSINESS / SDEA ----------
  if (isBusiness) {
    if (days > 3) return 5;
    if (days === 3) return 11;
    if (days === 2) return 17;
    if (days === 1) return 23;
    if (days === 0) return 28;
  }

  // ---------- SPECIAL COUNTRY ----------
  if (specialCountry) {
    if (days > 5) return 6;
    if (days === 5) return 12;
    if (days === 4) return 18;
    if (days === 3) return 24;
    if (days === 2) return 29;
    if (days === 1) return 32;
    if (days === 0) return 35;
  }

  return 999;
}

export const prioritizeCases = (cases) => {//BookIn
  if(!cases || !cases.length) return [];
  return cases.sort((a, b) => getPriority(a) - getPriority(b));
}

// Priority logic for CRS cases based on days open and Reportability
const priorityMap = [
  { priority: 1, day: 12, type: "Reportable" },
  { priority: 2, day: 14, type: "Non-Reportable" },
  { priority: 3, day: 11, type: "Reportable" },
  { priority: 4, day: 13, type: "Non-Reportable" },
  { priority: 5, day: 10, type: "Reportable" },
  { priority: 6, day: 12, type: "Non-Reportable" },
  { priority: 7, day: 9,  type: "Reportable" },
  { priority: 8, day: 11, type: "Non-Reportable" },
  { priority: 9, day: 8,  type: "Reportable" },
  { priority: 10, day: 10, type: "Non-Reportable" },
  { priority: 11, day: 7,  type: "Reportable" },
  { priority: 12, day: 9,  type: "Non-Reportable" },
  { priority: 13, day: 6,  type: "Reportable" },
  { priority: 14, day: 8,  type: "Non-Reportable" },
  { priority: 15, day: 5,  type: "Reportable" },
  { priority: 16, day: 7,  type: "Non-Reportable" },
  { priority: 17, day: 4,  type: "Reportable" },
  { priority: 18, day: 6,  type: "Non-Reportable" },
  { priority: 19, day: 3,  type: "Reportable" },
  { priority: 20, day: 5,  type: "Non-Reportable" },
  { priority: 21, day: 2,  type: "Reportable" },
  { priority: 22, day: 4,  type: "Non-Reportable" },
  { priority: 23, day: 1,  type: "Reportable" },
  { priority: 24, day: 3,  type: "Non-Reportable" },
  { priority: 25, day: 2,  type: "Non-Reportable" },
  { priority: 26, day: 1,  type: "Non-Reportable" }
];
const priorityLookup = new Map(
  priorityMap.map(p => [`${p.day}_${p.type}`, p.priority])
);

export const getEffectivePriority = (item) => { //Triage
  // 🔥 Rule 1: Absolute top priority
  // if (item.type.toLowerCase() === "reportable" && item.day >= 12) {
  //   return -2;
  // }
  // 🔥 Rule 2: Second priority
  if (item?.reportability?.toLowerCase() === "non-reportable" && item.casesOpen >= 14) {
    return -1;
  }else if(item.casesOpen >= 12){
    return -2
  }
  // 📌 Fallback to table-based priority
  return priorityLookup.get(`${item.casesOpen}_${item.reportability}`) ?? Infinity;
};
