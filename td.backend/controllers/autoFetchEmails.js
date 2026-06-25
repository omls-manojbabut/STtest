import { CronJob } from "cron";
import dB from "../models/index.js";
import axios from "axios";
import { dateOnlyIST } from "../common.js";
import { fetchOneClient, fetchOpenCases, postNewCases } from "../services.js";

const Cases = dB.cases;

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
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0)
    today.setUTCHours(today.getUTCHours() - 6);
    
    let todayFilter = encodeURIComponent(`receivedDateTime ge ${today.toISOString()}`);
    console.log("todayFilter", todayFilter);
    
    let url = `https://graph.microsoft.com/v1.0/users/${process.env.NODE_APP_AZURE_USER_EMAIL}/mailFolders/Inbox/messages?$top=500&$filter=${todayFilter}&$select=id,subject,receivedDateTime,from,toRecipients,ccRecipients,isRead&$orderby=receivedDateTime desc`;

    let newCount = 0;
    const client = await fetchOneClient("CIPLA")

    const project_id = client.id;
    const targetEmail = process.env.NODE_APP_AZURE_TO_EMAIL?.toLowerCase();

      let newNonXmlCases = [];
      //fetch mails
      while (url) {
        const res = await axios.get(url, {
          headers: { Authorization: `Bearer ${token}` },
        });
        let messages = res.data.value || [];
        console.log(messages.length, "- All Mails fetched");

        for(const message of messages){
          const hasRecipient = message.toRecipients.some((address) => 
              address.emailAddress.address?.toLowerCase() === targetEmail
          )

          if(!hasRecipient) continue;

          newNonXmlCases.push({
            outlookId: message.id,
            subjectLine: message.subject || "",
            bookInReceiptDate: message.receivedDateTime ? dateOnlyIST(message.receivedDateTime) : null,
            caseStatus: "BookIn",
            project_id: project_id,
            bookInType: 'non-xml',
            case_is_from : message.from.emailAddress.address?.toLowerCase() === 'drugsafety@cipla.com' ? 'DSD' : 'Embase'
          })
        }
        url = res.data["@odata.nextLink"] || null;
      }
      
      console.log("Messages to DL are - ", newNonXmlCases.length);

      if(newNonXmlCases && newNonXmlCases.length > 0){   
        let cases = await fetchOpenCases(project_id, true, "BookIn","non-xml");
        let existingAllCases = cases.map(cas => cas.dataValues)
        
        newNonXmlCases = newNonXmlCases.filter(item => !existingAllCases.find(existing => existing.outlookId === item.outlookId)?.outlookId)
        console.log("New Non XML cases to create- ", newNonXmlCases.length)

        newNonXmlCases = newNonXmlCases?.sort((a, b) => new Date(a?.bookInReceiptDate) - new Date(b?.bookInReceiptDate));

        newCount = await postNewCases(newNonXmlCases)
      }
      
    console.log(`✅ fetchEmails done — ${newNonXmlCases.length} - ${newCount} new messages stored at ${new Date().toISOString()}`);
  } catch (err) {
    console.error("❌ fetchEmails error:", err.response?.data || err.message);
  }
}

export function startScheduler() {
  const job = new CronJob("0 */30 * * * *", fetchEmails, null, true, "Asia/Kolkata");
  job.start();
  // fetchEmails(); // For testing purpose
  console.log("⏰ Scheduler started: will run at the top of every 30 mints (Asia/Kolkata)");
}
