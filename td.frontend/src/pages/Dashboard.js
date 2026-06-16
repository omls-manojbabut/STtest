import React from 'react'
import { fetchAllOpenCases, getEmployees } from '../services/API';
import { useGlobalData } from '../services/GlobalContext';
import CaseTracker from '../components/home/CaseTracker';

const Dashboard = () => {
  // const [loading, setLoading] = React.useState(false);
  // const [data, setData] = React.useState([])  
  const {currentClientId, isAdmin, isManager, user, hasBookInFeature, hasTriageFeature} = useGlobalData(); 
  const [deTable, setDeTable] = React.useState([])
  const [qrTable, setQrTable] = React.useState([])
  const [mrTable, setMrTable] = React.useState([])
  const [triageTable, setTriageTable] = React.useState([])
  const [userTable, setUserTable] = React.useState([])
  const [xmlTable, setXmlTable] = React.useState([])
   const [nonXmlTable, setNonXmlTable] = React.useState([])

  const getLevelEmployees = (clientEmployees, level) =>{
    return clientEmployees.filter((emp) => emp.level === level)
  }  

  const fetchAllCasesCallback = React.useCallback(async (page, size) => {
    // setLoading(true);
    try {
    const allOpenCases = await fetchAllOpenCases(true, currentClientId);
    const Employees = await getEmployees()
    
    if(Employees && Employees.length){
      const clientEmp = Employees.filter((emp) => emp.projectId.toString() === currentClientId.toString());
      
      if(clientEmp && clientEmp.length){
        const DataEntrys = getLevelEmployees(clientEmp, 'Data Entry');        
        if(DataEntrys && DataEntrys.length){
          const DeCasesStatusCount = DataEntrys.map((de) => {
            return {
              Name: de.username,
              Assigned : allOpenCases.filter((item) => item.de === de.username && item.caseStatus === de.level && item.deStatus === "Assigned")?.length,
              InProgress : allOpenCases.filter((item) => item.de === de.username && item.caseStatus === de.level && item.deStatus === "In Progress")?.length,
              Completed : allOpenCases.filter((item) => item.de === de.username && item.deStatus === "Completed")?.length
            }
          })          
          setDeTable(DeCasesStatusCount)
        }
        const QualityReviewers = getLevelEmployees(clientEmp, 'Quality Review');
        if(QualityReviewers && QualityReviewers.length){
          const QrCasesStatusCount = QualityReviewers.map((qr) => {
            return {
              Name : qr.username,
              Assigned : allOpenCases.filter((item) => item.qr === qr.username && item.caseStatus === qr.level && item.qrStatus === "Assigned")?.length,
              InProgress: allOpenCases.filter((item) => item.qr === qr.username && item.caseStatus === qr.level && item.qrStatus === "In Progress")?.length,
              Completed: allOpenCases.filter((item) => item.qr === qr.username && item.qrStatus === "Completed")?.length,
            }
          })
          setQrTable(QrCasesStatusCount)
        }
        const MedicalReviewers = getLevelEmployees(clientEmp, 'Medical Review');
         if(MedicalReviewers && MedicalReviewers.length){
          const MrCasesStatusCount = MedicalReviewers.map((mr) => {
            return {
              Name : mr.username,
              Assigned : allOpenCases.filter((item) => item.mr === mr.username && item.caseStatus === mr.level && item.mrStatus === "Assigned")?.length,
              InProgress: allOpenCases.filter((item) => item.mr === mr.username && item.caseStatus === mr.level && item.mrStatus === "In Progress")?.length,
              Completed: allOpenCases.filter((item) => item.mr === mr.username && item.mrStatus === "Completed")?.length,
            }
          })
          setMrTable(MrCasesStatusCount)
        }
        if(hasBookInFeature){
          const XmlBookies = getLevelEmployees(clientEmp, "Book In/XML");
          if(XmlBookies && XmlBookies.length){
            const XmlCounts = XmlBookies.map((xmlBI) => {
              return {
                Name: xmlBI.username,
                Assigned : allOpenCases.filter((item) => item.bookInAssignedTo === xmlBI.username && item.caseStatus === "BookIn" && item.bookInWorkStatus === "Assigned")?.length,
              InProgress: allOpenCases.filter((item) => item.bookInAssignedTo === xmlBI.username && item.caseStatus === "BookIn" && item.bookInWorkStatus === "In Progress")?.length,
              Completed: allOpenCases.filter((item) => item.bookInAssignedTo === xmlBI.username && item.bookInWorkStatus === "Completed")?.length,
              }
            })
            setXmlTable(XmlCounts)
          }

          const Non_XmlBookies = getLevelEmployees(clientEmp, "Book In/Non-XML")
          if(Non_XmlBookies && Non_XmlBookies.length){
            const Non_XmlCounts = Non_XmlBookies.map((non_xmlBI) => {
              return {
                Name: non_xmlBI.username,
                Assigned : allOpenCases.filter((item) => item.bookInAssignedTo === non_xmlBI.username && item.caseStatus === "BookIn" && item.bookInWorkStatus === "Assigned")?.length,
              InProgress: allOpenCases.filter((item) => item.bookInAssignedTo === non_xmlBI.username && item.caseStatus === "BookIn" && item.bookInWorkStatus === "In Progress")?.length,
              Completed: allOpenCases.filter((item) => item.bookInAssignedTo === non_xmlBI.username && item.bookInWorkStatus === "Completed")?.length,
              }
            })
            setNonXmlTable(Non_XmlCounts)
          }
        }
        if(hasTriageFeature){
          const Triagies = clientEmp.filter((emp) => emp.assignTriage);
          const TriageStatusCount = Triagies.map((triagee) => {
            return {
              Name: triagee.username,
              Assigned: allOpenCases.filter((item) => item.triageAssignedTo === triagee.username && item.caseStatus?.toLowerCase().includes("triage") && item.triageStatus === "Assigned")?.length,
              InProgress: allOpenCases.filter((item) => item.triageAssignedTo === triagee.username && item.caseStatus?.toLowerCase().includes("triage") && item.triageStatus === "In Progress")?.length,
              Completed: allOpenCases.filter((item) => item.triageAssignedTo === triagee.username && item.triageStatus === "Completed")?.length,
            }
          })
          setTriageTable(TriageStatusCount)
        }
      }
    }

    if(user && user.permission === "User"){
      let role = {}
      switch (user.level) {
        case "Data Entry":
          role ={level: 'de', work : 'deStatus', status: user.level}
          break;
        case "Quality Review":
          role = {level:'qr', work : 'qrStatus', status: user.level}
          break;
        case 'Medical Review':
          role = {level:'mr', work: 'mrStatus', status: user.level}
          break;
        case 'Reporting':
          role = {level:'reportingAssignedTo', work: 'reportingStatus', status: user.level}
          break;
        case 'Book In/XML':
          role = {level:'bookInAssignedTo', work : 'bookInStatus', status: 'BookIn'}
          break;
        case 'Book In/Non-XML':
          role = {level:'bookInAssignedTo', work : 'bookInStatus', status: 'BookIn'}
          break;      
        default:
          role = {level:'triageAssignedTo', work : 'triageStatus', status: user.level}
          break;
      }
      const count =[{
        Name : user.username,
        Assigned : allOpenCases.filter((item) => 
          (user.assignTriage && item.triageAssignedTo === user.username && item.caseStatus?.toLowerCase().includes("triage") && item.triageStatus === "Assigned" ) 
        || 
          (item[role.level] === user.username  && item.caseStatus === role.status && item[role.work] === "Assigned"))?.length,
        InProgress : allOpenCases.filter((item) => 
          (user.assignTriage && item.triageAssignedTo === user.username && item.caseStatus?.toLowerCase().includes("triage") && item.triageStatus === "In Progress" ) 
          || (item[role.level] === user.username  && item.caseStatus === role.status && item[role.work] === "In Progress") )?.length,
        Completed : allOpenCases.filter((item) => (user.assignTriage && item.triageAssignedTo === user.username && item.caseStatus?.toLowerCase().includes("triage") && item.triageStatus === "Completed" )
          || (item[role.level] === user.username && item[role.work] === "Completed"))?.length
      }]
      setUserTable(count)
    }
    // setData(allOpenCases.data);
    } catch (error) {
      console.error("Error fetching cases:", error);
      // setData([]);    
    }finally{
      // setLoading(false)
    }  
  }, [currentClientId, hasBookInFeature, hasTriageFeature, user]);

  React.useEffect(() => {
    fetchAllCasesCallback()
  },[fetchAllCasesCallback])

  if(user && user.permission === 'User'){
    return (<CaseTracker data={userTable} title={user.level} refreshData={fetchAllCasesCallback}/> )
  }
  if(isAdmin || isManager ){
    return(
      <div className='dashboard'>
        <CaseTracker data={deTable} title={'Data Entry'} refreshData={fetchAllCasesCallback}/>
        <CaseTracker data={qrTable} title={'Quality Review'} refreshData={fetchAllCasesCallback}/>
        <CaseTracker data={mrTable} title={'Medical Review'} refreshData={fetchAllCasesCallback}/>      
        {
          hasTriageFeature ? 
        <CaseTracker data={triageTable} title={'Triage'} refreshData={fetchAllCasesCallback}/> : <></>
        }
        {
          hasBookInFeature ? <>
          <CaseTracker data={xmlTable} title={'Xml'} refreshData={{fetchAllCasesCallback}}/>
          <CaseTracker data={nonXmlTable} title={'Non-Xml'} refreshData={fetchAllCasesCallback}/>
          </> : <></>
        }
      </div>
    )
  }
}


export default Dashboard
