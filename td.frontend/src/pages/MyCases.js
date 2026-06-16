import React, { lazy, Suspense, useEffect } from 'react'
import { useGlobalData } from '../services/GlobalContext'
import { Tabs, Tab } from 'react-bootstrap';
import '../styles/MyCases.css';
import { CV } from '../commonVariables/Variables'
import Skeleton from '../components/Skeleton';
import { useMemo } from 'react';

const MyWorkFlowCases = lazy(() => import('../components/MyWorkFlowCases'))
const TriageCases = lazy(() => import('./TriageCases'))
const XmlNonXmlTab = lazy(() => import('../components/Xml_NonXmlTab'))

const WORKFLOW_LEVELS = [
  'Data Entry',
  'Quality Review',
  'Medical Review',
  'Reporting'
] //TODO : fix date editor render

const MyCases = () => {
  const [activeTab, setActiveTab] = React.useState(null)
  const { hasBookInFeature, hasTriageFeature, user } = useGlobalData();

  const hasIntake_Review_Feature = useMemo(() => {
    return hasBookInFeature && hasTriageFeature;
  }, [hasBookInFeature, hasTriageFeature])

  useEffect(() => {
    if (!user) return;
    if (hasTriageFeature && user.assignTriage) {
      setActiveTab('triage');
    } else if (
      hasIntake_Review_Feature &&
      (user.level === "Book In/XML" || user.level === "Book In/Non-XML")
    ) {
      setActiveTab('bookInAll');
    } else if (user && user.level === "Book In/XML") {
      setActiveTab('xml');
    } else if (user && WORKFLOW_LEVELS.includes(user.level)) {
      setActiveTab('cases');
    } else if (user && user.level === "Book In/Non-XML") {
      setActiveTab('non-xml');
    }
  }, [user, hasIntake_Review_Feature, hasTriageFeature]);

  

  if (!activeTab) return <div>No Data Found</div>
  return (
    <Suspense fallback={<Skeleton />}>
      
      <Tabs
        activeKey={activeTab}
        onSelect={setActiveTab}
        className="cases-tabs mt-2"
      >
        {
          hasIntake_Review_Feature &&
          (user.level?.trim() === "Book In/XML" || user.level?.trim() === "Book In/Non-XML") ?
            <Tab eventKey="bookInAll" title="Intake Cases">
              <XmlNonXmlTab
                labels={CV.xml_NonXmlLabels}
                tab="all"
                showUserCasesOnly={true}
                hasIntake_Review_Feature={hasIntake_Review_Feature}
              />
            </Tab> : null
        }
        
        { WORKFLOW_LEVELS.includes(user.level) ?
          <Tab eventKey="cases" title="Work Flow Cases">
            <MyWorkFlowCases />
          </Tab> : null}
        {
          hasTriageFeature && user.assignTriage ?
            <Tab
              eventKey="triage"
              title={hasIntake_Review_Feature ? "Review Cases" : "Triage Cases"}
            >
              <TriageCases triageTab={true} />
            </Tab> : null
        }
        {
          !hasIntake_Review_Feature && user.level?.trim() === "Book In/XML" ?
            <Tab eventKey="xml" title="BookIn - XML Cases">
              <XmlNonXmlTab 
              labels={ hasIntake_Review_Feature? CV.xml_NonXmlLabels : CV.xmllabels} 
              tab="xml"
              showUserCasesOnly={true} 
              hasIntake_Review_Feature={hasIntake_Review_Feature} />
            </Tab> : null
        }
        {
          !hasIntake_Review_Feature && user.level?.trim() === "Book In/Non-XML" ?
            <Tab eventKey="non-xml" title="BookIn - NON-XML Cases">
              <XmlNonXmlTab 
              labels={hasIntake_Review_Feature ? CV.xml_NonXmlLabels : CV.nonXmlLabels} 
              tab="non-xml"
              showUserCasesOnly={true}
              hasIntake_Review_Feature={hasIntake_Review_Feature} />
            </Tab> : null
        }
      </Tabs>
    </Suspense>
  )
}

export default MyCases
