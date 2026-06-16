import { CronJob } from "cron";
import dB from "../models/index.js";
import axios from "axios";
import { assignCases, fetchAvailability, fetchAvailableEmployees, fetchOneClient, fetchOpenCases, formattedIST, isHolidayOrWeekEnd } from "../common.js";
import { bulkUpdate } from "./cases.controller.js";

const Cases = dB.cases;
const Clients = dB.clients;
const Employees = dB.employeeTracker

async function getAccessToken() {
  const url = `https://login.microsoftonline.com/${process.env.NODE_APP_AZURE_TENANT_ID}/oauth2/v2.0/token`;
  const params = new URLSearchParams();
  params.append("client_id", process.env.NODE_APP_AZURE_CLIENT_ID);
  params.append("scope", "https://graph.microsoft.com/.default");
  params.append("client_secret", process.env.NODE_APP_AZURE_CLIENT_SECRET);
  params.append("grant_type", "client_credentials");

  const res = await axios.post(url, params);

  return res.data.access_token;
}

async function fetchEmails() {
  console.log(new Date().toISOString(), "-> Starting fetchEmails");

  try {
    const token = await getAccessToken();
    const IsWeekend_Holiday = isHolidayOrWeekEnd()
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    
    let url = `https://graph.microsoft.com/v1.0/users/${process.env.NODE_APP_AZURE_USER_EMAIL}/mailFolders/Inbox/messages?$top=100&filter=receivedDateTime ge ${twoHoursAgo}&$select=id,subject,receivedDateTime,from,toRecipients,ccRecipients,isRead,&$orderby=receivedDateTime desc`;

    let newCount = 0;
    const client = await fetchOneClient("CIPLA")

    let project_id =  client.id;

    const availableEmployees = await fetchAvailableEmployees(project_id); 
      
      const target = 25
      let cases = await fetchOpenCases(project_id);
      let existingAllCases = cases.map(cas => cas.dataValues)
      //assign unassigned open cases
      let unAssignedCases = existingAllCases.filter((existingCase) => !existingCase.bookInAssignedTo);
      if(unAssignedCases && unAssignedCases.length > 0){        
        let bookInAvailable = fetchAvailability(availableEmployees, existingAllCases, target); 
        const isValid = bookInAvailable.some(user => user.count < user.maxCount);
        if(isValid){
           let assignedCasesOfUnAssigned = assignCases(unAssignedCases, bookInAvailable, target);
          let req = {
            body: assignedCasesOfUnAssigned
          }       
          const updated = await bulkUpdate(req); //assigning existing cases that are unassigned 
        }       
      }
    

      let newNonXmlCases = [];

      //fetch mails
      while (url) {
        const res = await axios.get(url, {
          headers: { Authorization: `Bearer ${token}` },
        });
        let messages = res.data.value || [];
        messages = messages.filter((mssg) => mssg.toRecipients.find((address) => address.emailAddress.address===`${process.env.NOEW_APP_AZURE_TO_EMAIL}`))
        
        newNonXmlCases = [...newNonXmlCases, ...messages]
        
        url = res.data["@odata.nextLink"] || null;
      }

      newNonXmlCases = newNonXmlCases.map(item => {
        return {
          outlookId: item.id,
          subject: item.subject || "",
          bookInReceiptDate: item.receivedDateTime ? formattedIST(item.receivedDateTime) : null,
          caseStatus: "BookIn",
          project_id: project_id,
          bookInType: 'non-xml',
          
        }
      });

       if(newNonXmlCases && newNonXmlCases.length > 0){   
        let cases = await fetchOpenCases(project_id);
        let existingAllCases = cases.map(cas => cas.dataValues)
        let bookInAvailable = fetchAvailability(availableEmployees, existingAllCases, target);
             
        let assignedNewCases = IsWeekend_Holiday ? newNonXmlCases : assignCases(newNonXmlCases, bookInAvailable, target);

        for (const newCase of assignedNewCases) {
        // Use findOrCreate to avoid duplicates
        const [record, created] = await Cases.findOrCreate({
          where: { outlookId: newCase.outlookId },
          defaults: newCase
        });

        if (created) newCount++;
        }
      }

 
  
    console.log(`✅ fetchEmails done — ${newNonXmlCases.length} - ${newCount} new messages stored at ${new Date().toISOString()}`);
  } catch (err) {
    console.error("❌ fetchEmails error:", err.response?.data || err.message);
  }
}

export function startScheduler() {
  const job = new CronJob("0 0 * * * *", fetchEmails, null, true, "Asia/Kolkata");
  job.start();
  // fetchEmails()
  console.log("⏰ Scheduler started: will run at the top of every hour (Asia/Kolkata)");
}
