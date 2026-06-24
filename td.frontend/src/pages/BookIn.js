import React, { useMemo } from 'react'
import { useState } from 'react';
import { Tab, Tabs } from 'react-bootstrap';
import XmlNonXmlTab from '../components/Xml_NonXmlTab';
import { CV } from '../commonVariables/Variables';
import '../styles/MyCases.css';
import { useGlobalData } from '../services/GlobalContext';

const BookIn = () => {
  const [activeTab, setActiveTab] = useState('xml');
  
    const {hasBookInFeature, hasTriageFeature} = useGlobalData();
    const hasIntake_Review_Feature = useMemo(() => {
      return hasBookInFeature && hasTriageFeature;
    }, [hasBookInFeature, hasTriageFeature])

  if (hasIntake_Review_Feature) {
    return (
      <XmlNonXmlTab
        labels={CV.xml_NonXmlLabels}
        tab="all"
        hasIntake_Review_Feature={hasIntake_Review_Feature}
      />
    );
  }

  return (
     <Tabs
        activeKey={activeTab}
        onSelect={(k) => setActiveTab(k)}
        className="cases-tabs mt-2"
        mountOnEnter
        unmountOnExit
      >
        <Tab eventKey="xml" title="XML" className='bookIn-XML-NON-XML'>
          <XmlNonXmlTab key={activeTab} labels={hasIntake_Review_Feature ? CV.xml_NonXmlLabels : CV.xmllabels } tab={activeTab} hasIntake_Review_Feature={hasIntake_Review_Feature}/>
        </Tab>
        <Tab eventKey="non-xml" title="NON-XML" className='bookIn-XML-NON-XML'>
          <XmlNonXmlTab key={activeTab} labels={hasIntake_Review_Feature ? CV.xml_NonXmlLabels : CV.nonXmlLabels } tab={activeTab} hasIntake_Review_Feature={hasIntake_Review_Feature} />
        </Tab>
    </Tabs>
  )
}

export default BookIn