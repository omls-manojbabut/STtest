import { useGlobalData } from '../services/GlobalContext';
import { Type } from 'react-bootstrap-table2-editor';
import { availableAssigneesOptions, formateDateToDDMMYYYY, getClientAssigneesOfRole } from '../services/Common';
import { getDaysOpen, toolTipFormatter } from '../Utility';
import { CV, Yes_NO_Options } from '../commonVariables/Variables';
import { useCallback, useMemo } from 'react';
import DateEditor from '../components/DateEditor';
import { useWorkFlowAssignees } from './customHooks';

export const useTriageColumns = () => {
  const { loggedUserName, isAdminOrManager, isAdmin, isManager, user, hasBookInFeature, hasTriageFeature, currentClientId, users } = useGlobalData();
   const {triages} = useWorkFlowAssignees()

    const isEditingAllowed = useCallback((cell, row) => {
      return isAdminOrManager  || user?.assignTriage
    },[isAdminOrManager, user])

     const hasIntake_Review_Feature = useMemo(() => {
    return hasBookInFeature && hasTriageFeature;
  }, [hasBookInFeature, hasTriageFeature])


  const columns = useMemo(() => [
        {
          dataField: 'id',
          text: 'ID',
          sort: true,
          editable: false,
          hidden:true,
          headerStyle: () => ({ width: '80px', minWidth: '50px' }),
        },
        {
          dataField: 'casesOpen',
          text: 'Days Open',
          sort: true,
          width: 100,
          editable: false,
          headerStyle: () => ({ width: '100px', minWidth: '100px' }),
          formatter: (cell, row) =>  getDaysOpen(row),
          sortValue: (cell, row) => getDaysOpen(row),
        },
        {
          dataField: 'ReportType',
          text: 'Report Type',
          width: 100,
          editable: isEditingAllowed,
          editor : {
            type: Type.SELECT,
            options: CV.reportTypeOptions
          },
          headerStyle: () => ({ width: '150px', minWidth: '100px' }),
          formatter: toolTipFormatter
        },
        {
          dataField: 'Source',
          text: 'Source/Classification',
          width: 100,
          editable: isEditingAllowed,
          editor : {
            type: Type.TEXT,
          },
          headerStyle: () => ({ width: '110px', minWidth: '100px' }),
          formatter: toolTipFormatter
        },
        {
          dataField: 'safetyReportId',
          text: 'Regulatory Authority number, Safety report ID/ Reference number',
          width: 200,
          editable: isEditingAllowed,
          editor: {
            type: Type.TEXT,
          },
          headerStyle: () => ({ width: '200px', minWidth: '200px' }),
          formatter: toolTipFormatter,
        },
        {
          dataField: 'Country',
          text: 'Country of Incidence',
          width: 100,
          editable: isEditingAllowed,
          editor : {
            type: Type.TEXT,
            rows: 3,
          },
          headerStyle: () => ({ width: '110px', minWidth: '100px' }),
          formatter: toolTipFormatter
        },
        {
          dataField: 'ird_frd',
          text: 'IRD',
          width: 100,
          editable: isEditingAllowed,
          editor : {
            type: Type.DATE,
            dateFormat: 'YYYY-MM-DD',
          },
          editorRenderer: (editorProps, value) => <DateEditor { ...editorProps } value={ value } />,
          formatter: formateDateToDDMMYYYY,
          headerStyle: () => ({ width: '130px', minWidth: '130px' })
        },
        {
          dataField: 'frd',
          text: 'FRD',
          width: 100,
          editable: isEditingAllowed,
          editor : {
            type: Type.DATE,
            dateFormat: 'YYYY-MM-DD',
          },
          editorRenderer: (editorProps, value) => <DateEditor { ...editorProps } value={ value } />,
          formatter: formateDateToDDMMYYYY,
          headerStyle: () => ({ width: '130px', minWidth: '130px' })
        },
        {
          dataField: 'suspect_drug',
          text: 'Primary Suspect',
          width: 100,
          editable: isEditingAllowed,
          editor : {
            type: Type.TEXT
          },
          headerStyle: () => ({ width: '150px', minWidth: '100px' }),
          formatter: toolTipFormatter
        },
        {
          dataField: 'primaryEvent',
          text: 'Primary Event (Fatal/LT/Other Serious/Non-serious)',
          width: 100,
          editable: isEditingAllowed,
          editor : {
            type: Type.TEXT
          },
          headerStyle: () => ({ width: '150px', minWidth: '100px' }),
          formatter: toolTipFormatter
        },
        {
          dataField: 'seriousness',
          text: 'Overall Case Seriousness',
          width: 100,
          editable: isEditingAllowed,
          editor : {
            type: Type.SELECT,
            options: Yes_NO_Options
          },
          headerStyle: () => ({ width: '150px', minWidth: '150px' }),
        },
        {
          dataField: 'caseNumber',
          text: 'Argus Case ID',
          width: 200,
          editable: false,
          editor : {
            type: Type.TEXT
          },
          headerStyle: () => ({ width: '150px', minWidth: '150px' }),
        }, 
        {
          dataField: 'validity',
          text: 'Case Validity',
          width: 120,
          editable: isEditingAllowed,
          editor: {
            type: Type.TEXT,
          },
          headerStyle: () => ({ width: '120px', minWidth: '120px' }),
          formatter: toolTipFormatter,
        },
        {
          dataField: 'reportability',
          text: 'Case Reportability',
          width: 150,
          editable: isEditingAllowed,
          editor : {
            type: Type.SELECT,
            options: CV.reportabilityTriage
          },
          headerStyle: () => ({ width: '150px', minWidth: '150px' }),
        },
        {
          dataField: 'inital_fup',
          text: 'Initial/Follow up (FU Version numbers)',
          width: 100,
          editable: isEditingAllowed,
          editor : {
            type: Type.TEXT,
          },          
          headerStyle: () => ({ width: '150px', minWidth: '130px' }),
        },
        {
          dataField: 'manualBookIn',
          text: 'Manual Book-in',
          width: 150,
          editable: isEditingAllowed,
          editor: {
            type: Type.SELECT,
            options: Yes_NO_Options,
          },
          headerStyle: () => ({ width: '150px', minWidth: '150px' }),
        },
           {
            dataField: 'literatureCitation',
            text: 'Literature Citation',
            width: 200,
            editable: isEditingAllowed,
            editor: {
              type: Type.TEXTAREA,
              rows: 3,
            },
            headerStyle: () => ({ width: '200px', minWidth: '200px' }),
            formatter: toolTipFormatter,
          },
          {
            dataField: 'SDEAObligation',
            text: 'SDEA Obligation',
            width: 100,
            editable: isEditingAllowed,
            editor : {
              type: Type.TEXT
            },
            headerStyle: () => ({ width: '110px', minWidth: '100px' }),
            formatter: toolTipFormatter
          },
          {dataField: 'Partner',
          text: 'Partner',
          width: 100,
          editable: isEditingAllowed,
          editor : {
            type: Type.TEXT
          },
          headerStyle: () => ({ width: '150px', minWidth: '100px' }),
          formatter: toolTipFormatter
        },
        
        {
          dataField: 'caseStatus',
          text: 'Case Status',
          width: 150,
          editable: false,
          editor : {
            type: Type.SELECT,
            options: CV.caseStatusOptions.filter(item => item.value === 'Triage')
          },
          headerStyle: () => ({ width: '150px', minWidth: '150px' }),
        },        
       
          {
            dataField: 'bookInAssignedTo',
            text: 'Book-in By',
            width: 150,
            editable: isEditingAllowed,
            editor: {
              type: Type.TEXT,
            },
            headerStyle: () => ({ width: '150px', minWidth: '150px' }),
            formatter: toolTipFormatter,
          },
          {
            dataField: 'bookInDate',
            text: 'Book-in date (DD-MMM-YYYY)',
            width: 150,
            editable: isEditingAllowed,
            editor: {
              type: Type.DATE,
              dateFormat: 'YYYY-MM-DD',
            },
            editorRenderer: (editorProps, value) => <DateEditor {...editorProps} value={value} />,
            formatter: formateDateToDDMMYYYY,
            headerStyle: () => ({ width: '150px', minWidth: '150px' }),
          },
          {
            dataField: 'commentsBookIn',
            text: 'Comments (Book-in)',
            width: 200,
            editable: isEditingAllowed,
            editor: {
              type: Type.TEXTAREA,
              rows: 3,
            },
            headerStyle: () => ({ width: '200px', minWidth: '200px' }),
            formatter: toolTipFormatter,
          },
          {
          dataField: 'triageAssignedTo',
          text: 'Triage By',
          width: 200,
          editable: isEditingAllowed,
          filterOptions: triages && triages.length ? triages : [],
          editor : {
            type: Type.SELECT,
            options: availableAssigneesOptions(triages)
          },
          headerStyle: () => ({ width: '150px', minWidth: '150px' }),
        },
         {
            dataField: 'triageCompletedAt',
            text: 'Triage date (DD-MMM-YYYY)',
            width: 200,
            editable: isEditingAllowed,
            
            editor: {
              type: Type.DATE,
              dateFormat: 'YYYY-MM-DD',
            },
            formatter: formateDateToDDMMYYYY,
            headerStyle: () => ({ width: '200px', minWidth: '200px' }),
          },
           {
            dataField: 'commentsTriage',
            text: 'Comments (Triage)',
            width: 200,
            editable: isEditingAllowed,
            editor: {
              type: Type.TEXTAREA,
              rows: 3,
            },
            headerStyle: () => ({ width: '200px', minWidth: '200px' }),
            formatter: toolTipFormatter,
          },      
        {
          dataField: 'triageStatus',
          text: 'Status',
          width: 150,
          editable: (cell, row) => {
            const userName = loggedUserName;
            const isUser = row.triageAssignedTo === userName;
            return isUser || isAdmin || isManager
          },
          editor : {
            type: Type.SELECT,
            options: [
              { value: 'Assigned', label: 'Assigned' },
              { value: 'In Progress', label: 'In Progress' },
              { value: 'Completed', label: 'Completed' }
            ],
          },
          headerStyle: () => ({ width: '100px', minWidth: '100px' }),
        }       
      ], [isAdmin, isEditingAllowed, isManager, loggedUserName, triages])

    const labelEntries = useMemo(() => Object.entries(CV.xml_NonXmlLabels), []);
    
    const bookInAssignees = useMemo(() => {
      if (!currentClientId || !users.length) return [];
      return [...getClientAssigneesOfRole('book in/xml', currentClientId, users), ...getClientAssigneesOfRole('book in/non-xml', currentClientId, users)]
    }, [currentClientId, users])
  
    const availableBookInAssignees = useMemo(() => availableAssigneesOptions(bookInAssignees),[bookInAssignees]);
      
    const ReviewColumns = useMemo(() => [
            { 
              dataField: 'id', 
              text: 'ID', editable: false, 
              hidden:true, 
              headerStyle: () => ({ width: '100px', minWidth: '100px' }) 
            },
            ...labelEntries.map(([key, value]) => (
            {
              dataField: key,
              text: value.label,
              editable: value.isEditable || isAdminOrManager,
              ...(key === 'bookInAssignedTo' ? {
                filterOptions: bookInAssignees
              }: {}),
              editor : {
                type: value.type === "textarea" 
                ? Type.TEXTAREA 
                : value.type === "checkbox" || value.type === "select" 
                ? Type.SELECT 
                : value.type === 'date' 
                ? Type.DATE 
                : value.type === 'number' 
                ? Type.NUMBER : Type.TEXT,
                rows: value.type === "textarea" ? 3 : undefined,
                options: key === 'bookInAssignedTo' ? availableBookInAssignees : value.options
              },
              headerStyle: () => ({ width: value.width+'px', minWidth: '100px' }),
              ...(value.type === 'date' ? 
                { editorRenderer: (editorProps, value) => <DateEditor { ...editorProps } value={ value } /> } 
                : {}),
              formatter: (cell, row) => toolTipFormatter(cell, row, value),
              sort:  value.label === "Days Open",
              ...(value.label === "Days Open" ? {
                sortValue: (cell, row) => {
                  return getDaysOpen(row);
                },
              } : {}),
            })),
            {
              dataField: 'triageAssignedTo',
              text: 'Review Assigned To',
              width: 200,
              editable: isEditingAllowed,
              filterOptions: triages && triages.length ? triages : [],
              editor : {
                type: Type.SELECT,
                options: availableAssigneesOptions(triages)
              },
              headerStyle: () => ({ width: '150px', minWidth: '150px' }),
            },
            {
              dataField: 'triageStatus',
              text: 'Review Status',
              width: 150,
              editable: (cell, row) => {
                const userName = loggedUserName;
                const isUser = row.triageAssignedTo === userName;
                return isUser || isAdmin || isManager
              },
              editor : {
                type: Type.SELECT,
                options: [
                  { value: 'Assigned', label: 'Assigned' },
                  { value: 'In Progress', label: 'In Progress' },
                  { value: 'Completed', label: 'Completed' }
                ],
              },
              headerStyle: () => ({ width: '100px', minWidth: '100px' }),
            },
    ],[labelEntries, isEditingAllowed, triages, isAdminOrManager, bookInAssignees, availableBookInAssignees, loggedUserName, isAdmin, isManager]);

    return hasIntake_Review_Feature ? ReviewColumns : columns;
}