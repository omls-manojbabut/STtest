import React, { useCallback, useEffect, useState } from 'react'
import TrackTable from '../components/TrackTable'
import { fetchCasesByClientId } from '../services/API'
import { useGlobalData } from '../services/GlobalContext'
import Skeleton from '../components/Skeleton'
import { getDaysOpen } from '../Utility'
import { Type } from 'react-bootstrap-table2-editor'
import { getClientAssigniesOfRole } from '../services/Common'
import { Tabs, Tab } from 'react-bootstrap';
import '../styles/MyCases.css'; 
import TriageCases from './TriageCases'
import XmlNonXmlTab from '../components/Xml_NonXmlTab'
import { CV } from '../commonVariables/Variables'
import DateEditor from '../components/DateEditor'

const MyCases = () => {
  const [myCases, setMyCases] = useState([])
  const [selectedMyCases, setSelectedMyCases] = useState([]);
  const [activeTab, setActiveTab] = useState('cases')
  const { loggedUserName, allClients, currentClientId,isAdmin, isManager, users,user,isCipla } = useGlobalData();
  const [loading, setLoading] = useState(false);
  const [des, setDes] = useState([]);
  const [qrs, setQrs] = useState([]);
  const [mrs, setMrs] = useState([]);
  const [reporties, setReporties] = useState([]);
  const toolTipFormatter = (cell) => (
    <span title={cell} 
    style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'inline-block', maxWidth: 100 }}>
      {cell}
    </span>
  )

  const fetchData = React.useCallback(async () => {
    setLoading(true)
    try {
      if(currentClientId){
        const allCases = await fetchCasesByClientId(currentClientId, loggedUserName);
        if(allCases){
          if(user && user.level === 'Data Entry'){
            const myCases = allCases.filter(caseItem => caseItem.de === loggedUserName 
              && (caseItem.completedDateDE === null || caseItem.completedDateDE === ''));
            setMyCases(myCases);
          } else if(user && user.level === 'Quality Review'){
            const myCases = allCases.filter(caseItem => caseItem.qr === loggedUserName && (caseItem.completedDateQR === null || caseItem.completedDateQR === ''));
            setMyCases(myCases);
          } else if(user && user.level === 'Medical Review'){
            const myCases = allCases.filter(caseItem => caseItem.mr === loggedUserName
            && (caseItem.completedDateMr === null || caseItem.completedDateMr === ''));
            setMyCases(myCases);
          } else if(user && user.level === 'Reporting'){            
            const myCases = allCases.filter(caseItem => caseItem.reportingAssignedTo === loggedUserName
            && (caseItem.reportingCompletedAt === null || caseItem.reportingCompletedAt === ''));
            setMyCases(myCases);
          }
        }
      }
    } catch (error) {
      console.error(error)
    } finally {
      setInterval(() => {
        setLoading(false)
      }, 1000);
      
    }
  }, [currentClientId, loggedUserName, user]);

  const fetchAssignes = useCallback(() => {
    if(users.length){
      const assignies = getClientAssigniesOfRole('data entry',currentClientId, users);
      setDes(assignies);
      const qrAssignies = getClientAssigniesOfRole('quality review',currentClientId, users);
      setQrs(qrAssignies);
      const mrAssignies = getClientAssigniesOfRole('medical review', currentClientId, users);
      setMrs(mrAssignies);
      const reporties = getClientAssigniesOfRole('reporting', currentClientId, users);
      setReporties(reporties);
    }
    }, [currentClientId, users]);

  useEffect(() => {
    fetchData();
    fetchAssignes();
  }, [fetchData, fetchAssignes, users, loggedUserName, currentClientId]);

  // const isEditable = (cell,  row) => {
  //   const editable = (isManager || isAdmin) ? true : false
  //   return editable
  // }
  const formateDates = (cell, row) => {    
    return cell ? cell.split('T')[0] : '';
  }
  
    const columns = [
       {
        dataField: 'id',
        text: 'ID',
        sort: true,
        editable: false,
        hidden:true,
        headerStyle: () => ({ width: '80px', minWidth: '50px' }),
      }, 
      {
        dataField: 'caseNumber',
        text: 'Case Number',
        // sort: true,
        width: 200,
        editable: false,
        headerStyle: () => ({ width: '150px', minWidth: '150px' }),
      },
      {
        dataField: 'casesOpen',
        text: 'Days Open',
        sort: true,
        width: 100,
        editable: false,
        headerStyle: () => ({ width: '100px', minWidth: '100px' }),
        formatter: (cell, row) => {
          const numberOfDaysCaseOpen = getDaysOpen(row);
          return numberOfDaysCaseOpen
        }
      },
      {
        dataField: 'inital_fup',
        text: 'Initial/FUP',
        // sort: true,
        width: 100,
        editable: !isCipla,
        editor : {
          type: Type.SELECT,
          options: isCipla ? CV.inital_fupOptionsCipla : CV.inital_fupOptions
        },
        headerStyle: () => ({ width: '130px', minWidth: '130px' }),
      },
      {
        dataField: 'ird_frd',
        text: 'IRD/FRD',
        // sort: true,
        width: 100,
        editable: true,
        editor : {
          type: Type.DATE,
          dateFormat: 'YYYY-MM-DD',
        },
        editorRenderer: (editorProps, value) => <DateEditor { ...editorProps } value={ value } />,
        formatter: formateDates,
        headerStyle: () => ({ width: '110px', minWidth: '100px' }),
      },
      ...(currentClientId && allClients.find((client) => client.id.toString() === currentClientId)?.name?.toLowerCase() === "cipla" ? [
        {
        dataField: 'ReportType',
        text: 'Report Type',
        // sort: true,
        editable: !isCipla,
        editor : {
          type: Type.SELECT,
          options: CV.reportTypeOptions
        },
        headerStyle: () => ({ width: '110px', minWidth: '100px' }),
        formatter: toolTipFormatter
      },
      {
        dataField: 'ORD',
        text: 'ORD',
        // sort: true,
        width: 100,
        editable: false,
        formatter: formateDates,
        headerStyle: () => ({ width: '110px', minWidth: '100px' }),
      },
      {dataField: 'Source',
        text: 'Source',
        // sort: true,
        width: 100,
        editable: false,
        headerStyle: () => ({ width: '110px', minWidth: '100px' }),
        formatter: toolTipFormatter
      },
       {
        dataField: 'Country',
        text: 'Country',
        // sort: true,
        width: 100,
        editable: false,
        headerStyle: () => ({ width: '110px', minWidth: '100px' }),
        // formatter: toolTipFormatter
      },
      {
        dataField: 'DestinationForReporting',
        text: 'Destination for Reporting',
        width: 100,
        editable: false,
        editor : {
          type: Type.TEXT,
          rows: 3,
        },
        headerStyle: () => ({ width: '110px', minWidth: '100px' }),
        formatter: toolTipFormatter
      },
      {dataField: 'SDEAObligation',
        text: 'SDEA Obligation',
        width: 100,
        editable: false,
        editor : {
          type: Type.TEXT,
          rows: 3,
        },
        headerStyle: () => ({ width: '110px', minWidth: '100px' }),
        formatter: toolTipFormatter
      },
      {dataField: 'Partner',
        text: 'Partner',
        width: 100,
        editable: false,
        editor : {
          type: Type.TEXT,
          rows: 3,
        },
        headerStyle: () => ({ width: '110px', minWidth: '100px' }),
        formatter: toolTipFormatter
      },
      {dataField: 'ReportingComment',
        text: 'Reporting Comment',
        width: 100,
        editable: true,
        editor : {
          type: Type.TEXT,
          rows: 3,
        },
        headerStyle: () => ({ width: '110px', minWidth: '100px' }),
        formatter: toolTipFormatter
      }
    ] : []),
    ...(user && user.level === 'Data Entry' ? [
      {
        dataField: 'de',
        text: 'DE',
        // sort: true,
        width: 150,
        editable: false,
        // (cell, row) => {
        //   return loggedUserName === row.de || isAdmin || isManager;
        // },
        editor: {
          type: Type.SELECT,
          options: des?.map(item => ({
            value: item.username,
            label: item.username ? item.username : 'None'
          })),
        },
        headerStyle: () => ({ width: '150px', minWidth: '150px' }),
      },
      {
        dataField: 'assignedDateDe',
        text: 'Assigned Date (DE)',
        sort: true,
        width: 100,
        editable: false,
        formatter: formateDates,
        headerStyle: () => ({ width: '110px', minWidth: '100px' }),
      },
      {
        dataField: 'deStatus',
        text: 'DE Status',
        width: 100,
        editable: (cell, row) => {
          return loggedUserName === row.de || isAdmin || isManager;
        },
        editor : {
          type: Type.SELECT,
          options: [
            { value: 'Assigned', label: 'Assigned' },
            { value: 'In Progress', label: 'In Progress' },
            { value: 'Completed', label: 'Completed' },
          ],
        },
        headerStyle: () => ({ width: '110px', minWidth: '100px' }),
      }
    ] : []),
      ...(user && user.level === 'Quality Review' ? [
      {
        dataField: 'qr',
        text: 'QR',
        width: 100,
        editable:false,
        //  (cell, row) => {
        //   return loggedUserName === row.qr || isAdmin || isManager;
        // },
        editor : {
          type: Type.SELECT,
          options: qrs?.map(item => ({
            value: item.username,
            label: item.username
          })),
        },
        headerStyle: () => ({ width: '150px', minWidth: '100px' }),
      },
      {
        dataField: 'assignedDateQr',
        text: 'Assigned Date (QR)',        
        sort: true,
        width: 100,
        editable: false,
        formatter: formateDates,
        headerStyle: () => ({ width: '110px', minWidth: '100px' }),
      },
      {
        dataField: 'qrStatus',
        text: 'QR Status',
        width: 100,
        editable: (cell, row) => {
          return loggedUserName === row.qr || isAdmin || isManager;
        },
        editor : {
          type: Type.SELECT,
          options: [
            { value: 'Assigned', label: 'Assigned' },
            { value: 'In Progress', label: 'In Progress' },
            { value: 'Completed', label: 'Completed' },
          ],
        },
        headerStyle: () => ({ width: '110px', minWidth: '100px' }),        
      }
    ] : []),
      ...(user && user.level === 'Medical Review' ? [
      {
        dataField: 'mr',
        text: 'MR',
        width: 100,
        editable: false,
        // (cell, row) => {
        //   return loggedUserName === row.mr || isAdmin || isManager;
        // },
        editor : {
          type: Type.SELECT,
          options: mrs?.map(item => ({
            value: item.username,
            label: item.username
          })),
        },
        headerStyle: () => ({ width: '150px', minWidth: '100px' }),
      },
      {
        dataField: 'assignedDateMr',
        text: 'Assigned Date (MR)',
        sort: true,
        width: 100,
        editable: false,
        formatter: formateDates,
        headerStyle: () => ({ width: '110px', minWidth: '100px' }),
      },
      {
        dataField: 'mrStatus',
        text: 'MR Status',
        width: 100,
        editable: (cell, row) => {
          return loggedUserName === row.mr || isAdmin || isManager;
        },
        editor : {
          type: Type.SELECT,
          options: [
            { value: 'Assigned', label: 'Assigned' },
            { value: 'In Progress', label: 'In Progress' },
            { value: 'Completed', label: 'Completed' },
          ],
        },
        headerStyle: () => ({ width: '110px', minWidth: '100px' }),
      }
    ] : []),
        ...(user && user.level === 'Reporting' ? [
      {
        dataField: 'reportingAssignedTo',
        text: 'Reporting Assigned To',
        // sort: true,
        width: 150,
        editable: (cell, row) => {
          return loggedUserName === row.reportingAssignedTo || isAdmin || isManager;
        },
        editor: {
          type: Type.SELECT,
          options: reporties?.map(item => ({
            value: item.username,
            label: item.username
          })),
        },
        headerStyle: () => ({ width: '150px', minWidth: '150px' }),
      },
      {
        dataField: 'reportingAssignedAt',
        text: 'Assigned Date',
        sort: true,
        width: 100,
        editable: false,
        formatter: formateDates,
        headerStyle: () => ({ width: '110px', minWidth: '100px' }),
      },
      {
        dataField: 'reportingStatus',
        text: 'Status',
        width: 100,
        editable: (cell, row) => {
          return loggedUserName === row.reportingAssignedTo || isAdmin || isManager;
        },
        editor : {
          type: Type.SELECT,
          options: [
            { value: 'Assigned', label: 'Assigned' },
            { value: 'In Progress', label: 'In Progress' },
            { value: 'Completed', label: 'Completed' },
          ],
        },
        headerStyle: () => ({ width: '110px', minWidth: '100px' }),
      }]: []),
      {
        dataField: 'caseStatus',
        text: 'Case Status',
        // sort: true,
        width: 150,
        editable: false,
        editor : {
          type: Type.SELECT,
          options: isCipla ? CV.caseStatusOptionsCipla : CV.caseStatusOptions
        },
        headerStyle: () => ({ width: '150px', minWidth: '150px' }),
      },
      {
        dataField: 'reportability',
        text: 'Reportability',
        // sort: true,
        width: 150,
        editable: false,
        headerStyle: () => ({ width: '150px', minWidth: '150px' }),
      },
      {
        dataField: 'seriousness',
        text: 'Seriousness',
        // sort: true,
        width: 100,
        editable: true,
        editor : {
          type: Type.SELECT,
          options: isCipla ? CV.seriousnessOptionsCipla : CV.seriousnessOptions
        },
        headerStyle: () => ({ width: '100px', minWidth: '100px' }),
      },
      {
        dataField: 'comments',
        text: 'Comments',
        // sort: false,
        width: 200,
        editable: (cell, row) => {
          const userName = loggedUserName;
          const isAnyUser = [row.de, row.qr, row.mr, row.reportingAssignedTo, row.bookInAssignedTo].includes(userName);
          return isAnyUser || isAdmin || isManager 
        },
        editor : {
          type: Type.TEXTAREA,
          rows: 3,
        },
        headerStyle: () => ({ width: '200px', minWidth: '200px' }),
      }
    ]; 
  return (
      <Tabs
        activeKey={activeTab}
        onSelect={(k) => setActiveTab(k)}
        className="cases-tabs mt-2"
      >
        <Tab eventKey="cases" title="WorkFlow Cases">
          {loading && <Skeleton />}
          {myCases.length > 0 && !loading ? (
            <TrackTable
              data={myCases}
              cols={columns}
              setSelectedCaseIds={setSelectedMyCases}
              selectedCaseIds={selectedMyCases}
              clients={allClients}
              setData={setMyCases}
              refreshData={fetchData}
            />
          ) : null}
          {!loading && myCases.length === 0 && (
            <h4 className="text-center mb-4">No Cases Assigned</h4>
          )}
        </Tab>
        {
          user && user.assignTriage ? 
        <Tab eventKey="triagecases" title="Triage Cases">
          <TriageCases triageTab={true} />
        </Tab> : null
        }
        {
          user && user.level?.trim() === "Book In/XML" ? 
        <Tab eventKey="xml" title="BookIn - XML Cases">
          <XmlNonXmlTab labels={CV.xmllabels} tab={activeTab} showUserCasesOnly={true} />
        </Tab> : null
        }
        {
          user && user.level?.trim() === "Book In/Non-XML" ? 
        <Tab eventKey="non-xml" title="BookIn - NON-XML Cases">
          <XmlNonXmlTab labels={CV.nonXmlLabels} tab={activeTab} showUserCasesOnly={true} />
        </Tab> : null
        }
       
      </Tabs>
  )
}

export default MyCases