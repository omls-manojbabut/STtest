import dB from "./models/index.js";
const Cases = dB.cases;
const Clients = dB.clients;
const Employees = dB.employeeTracker

export const formattedIST = (value) => {
  const date = value ? new Date(value) : new Date();
  const istDate = new Date(date.getTime() + (5.5 * 60 * 60 * 1000)); // UTC + 5:30
  const formattedIST = istDate.toISOString().slice(0, 19).replace("T", " ");
  return formattedIST;
};


export const fetchOneClient = async(name) => {
  const clients = await Clients.findOne({where:{name : name}});
  return clients.dataValues
}

export const fetchAvailableEmployees = async (project_id) =>{
  const employees = await Employees.findAll({
    where: {projectId: project_id, level: 'Book In/Non-XML', onLeave: false}
  })
  return employees;
}

export const fetchOpenCases = async (project_id) =>{
  let where = {
    isCaseOpen : true,
    project_id : project_id,
    caseStatus : "BookIn",
    bookInType : 'non-xml',
  }
  const cases = await Cases.findAll({ where });
  return cases
}

export const fetchAvailability = (availableEmployees, existingAllCases, target) => { 
  const today = new Date();
  const bookInAssignies = availableEmployees.map(employee => employee.dataValues);
  let bookInAvailable = [];  
  if (availableEmployees && availableEmployees.length > 0){
    bookInAssignies.forEach(assigny => {
      const count = existingAllCases?.filter(item => 
        item.bookInAssignedTo === assigny.username 
        && !item.bookInCompletedAt 
        && item.bookInAssignedDate && item?.bookInAssignedDate?.toISOString().split("T")[0] === today.toISOString().split("T")[0]).length;
      count ? bookInAvailable.push({ username: assigny.username, count, maxCount: target }) : bookInAvailable.push({ username: assigny.username, count:0, maxCount: target });
    })
  }  
  return bookInAvailable;
}

export const assignCases = (unAssignedCases, availableEmps, target) => {
  let bookInAssignedCases = []
  let bookInCount = 0;
  for (let i = 0; i < unAssignedCases.length; i++) {
    const currentCase = unAssignedCases[i];
    let assigned = false;
    let attempts = 0;
    while (!assigned && attempts < target) {
      const assignee = availableEmps[bookInCount];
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
      bookInCount = (bookInCount + 1) % availableEmps.length;
      attempts++;

    }
    if(!assigned){
      bookInAssignedCases.push({
        ...currentCase,
        bookInAssignedTo: "",
        bookInWorkStatus: "",
        bookInAssignedDate: null,
      });
      bookInCount = (bookInCount + 1) % availableEmps.length;
    }      
  }
  return bookInAssignedCases;
}


// Check if holiday or Weekend
export const isHolidayOrWeekEnd =() => {
  const holidays = [
  "2025-01-01", // New Year
  "2025-01-26", // Republic Day
  "2025-10-02",  // Gandhi Jayanti
  "2025-10-20",  // Diwali
  "2025-12-25"  // Gandhi Jayanti
  ];
  const date = new Date()
  const day = date.getDay(); // 0 = Sunday, 6 = Saturday
  
  const formatted = date.toISOString().split("T")[0]; // "YYYY-MM-DD"
  return day === 0 || day === 6 || holidays.includes(formatted);
}