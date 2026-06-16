import { useCallback, useMemo } from "react";
import { getDaysOpen } from "../Utility";
import { Type } from "react-bootstrap-table2-editor";
import { useGlobalData } from "../services/GlobalContext";
import DateEditor from "../components/DateEditor";
import { availableAssigneesOptions, formateDateToDDMMYYYY } from "../services/Common";
import { CV, Intake_Review, Yes_NO_Options } from "../commonVariables/Variables";
import { useWorkFlowAssignees } from "./customHooks";

export const useTableColumns = () => {
  const { loggedUserName, hasBookInFeature, hasTriageFeature, isAdminOrManager } = useGlobalData();
  const { des, qrs, mrs, reporters } = useWorkFlowAssignees();

  const isIntake_Review = useMemo(() => hasBookInFeature && hasTriageFeature, [hasBookInFeature, hasTriageFeature])

  const toolTipFormatter = useCallback((cell) => (
    <span title={cell}
      style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'inline-block', maxWidth: '200px' }}>
      {cell}
    </span>
  ), [])

  const canEditAnyWorkflowUser = useCallback(
    (_, row) => {
      const isWorkflowUser = [row.de, row.qr, row.mr, row.reportingAssignedTo, row.bookInAssignedTo].includes(loggedUserName);

      return isWorkflowUser || isAdminOrManager;
    },
    [loggedUserName, isAdminOrManager]
  );

  const daysOpenFormatter = useCallback((_, row) => getDaysOpen(row), [])

  const renderDateEditor = useCallback((editorProps, value) => <DateEditor {...editorProps} value={value} />, []);

  const dateEditor = useMemo(() => ({
    type: Type.DATE,
    dateFormat: "YYYY-MM-DD",
  }), []);

  const HEADER_STYLES = useMemo(() => ({
    100: { width: '100px', minWidth: '100px' },
    130: { width: '130px', minWidth: '130px' },
    150: { width: '150px', minWidth: '150px' },
    160: { width: '160px', minWidth: '160px' },
    200: { width: '200px', minWidth: '200px' },
  }), []);

  const columns = useMemo(() => {
    return [
      {
        dataField: 'id',
        text: 'ID',
        sort: true,
        editable: false,
        hidden: true,
      },
      {
        dataField: 'casesOpen',
        text: 'Days Open',
        sort: true,
        width: 100,
        editable: false,
        headerStyle: HEADER_STYLES[100],
        formatter: daysOpenFormatter,
        sortValue: daysOpenFormatter,
      },
      {
        dataField: 'caseNumber',
        text: isIntake_Review ? "AER#" : 'Case Number',
        width: 200,
        editable: false,
        headerStyle: isIntake_Review ? HEADER_STYLES[200] : HEADER_STYLES[150],
        formatter: toolTipFormatter
      },
      {
        dataField: 'inital_fup',
        text: isIntake_Review ? "Assessed" : 'Initial/FUP',
        // sort: true,
        width: 100,
        editable: true,
        headerStyle: HEADER_STYLES[130],
        editor: {
          type: hasBookInFeature ? Type.SELECT : Type.TEXT,
          options: hasBookInFeature ? CV.initial_fupOptionsBookIn : CV.initial_fupOptions
        },
      },
      {
        dataField: 'ird_frd',
        text: 'IRD',
        // sort: true,
        hidden: isIntake_Review,
        width: 100,
        editable: !hasBookInFeature && isAdminOrManager, //also for book in my cases
        editor: dateEditor,
        editorRenderer: renderDateEditor,
        formatter: formateDateToDDMMYYYY,
        headerStyle: HEADER_STYLES[130],
      },
      {
        dataField: 'frd',
        text: isIntake_Review ? 'IRD/LRD' : 'FRD',
        // sort: true,
        width: 100,
        editable: false, //editable for book in & has triage in my cases
        editor: dateEditor,
        editorRenderer: renderDateEditor,
        formatter: formateDateToDDMMYYYY,
        headerStyle: HEADER_STYLES[130],
      },
      {
        dataField: 'ReportType',
        text: 'Report Type',
        width: 100,
        editable: false, //editable in my cases
        headerStyle: HEADER_STYLES[200],
        formatter: toolTipFormatter
      },
      {
        dataField: 'ORD',
        text: 'ORD',
        hidden: !hasBookInFeature || hasTriageFeature,
        width: 100,
        editable: true, //editable for book in & has triage in my cases
        editor: dateEditor,
        editorRenderer: renderDateEditor,
        formatter: formateDateToDDMMYYYY,
        headerStyle: HEADER_STYLES[130],
      },
      {
        dataField: 'Source',
        text: 'Source',
        hidden: !hasBookInFeature,
        width: 100,
        editable: false, //editable in my cases
        headerStyle: HEADER_STYLES[160],
        formatter: toolTipFormatter
      },
      {
        dataField: 'Country',
        text: 'Country',
        hidden: !hasBookInFeature || hasTriageFeature,
        width: 100,
        editable: false,//editable in my cases
        headerStyle: HEADER_STYLES[120],
        formatter: toolTipFormatter
      },
      {
        dataField: 'DestinationForReporting',
        text: 'Destination for Reporting',
        width: 100,
        editable: false, //editable in my cases
        hidden: !hasBookInFeature || hasTriageFeature,
        editor: {
          type: Type.TEXT,
          rows: 3,
        },
        headerStyle: HEADER_STYLES[160],
        formatter: toolTipFormatter
      },
      {
        dataField: 'SDEAObligation',
        text: isIntake_Review ? "Partner Obligation" :'SDEA Obligation',
        width: 100,
        editable: false,//editable in my cases
        hidden: !hasBookInFeature,
        editor: {
          type: Type.TEXT,
          rows: 3,
        },
        headerStyle: HEADER_STYLES[160],
        formatter: toolTipFormatter
      },
      {
        dataField: 'Partner',
        text: 'Partner',
        width: 100,
        editable: false,//editable in my cases
        hidden: !hasBookInFeature || hasTriageFeature,
        editor: {
          type: Type.TEXT
        },
        headerStyle: HEADER_STYLES[160],
        formatter: toolTipFormatter
      },
      {
        dataField: 'ReportingComment',
        text: 'Reporting Comment',
        width: 100,
        editable: false,//editable in my cases
        hidden: !hasBookInFeature || hasTriageFeature,
        editor: {
          type: Type.TEXT,
          rows: 3,
        },
        headerStyle: HEADER_STYLES[160],
        formatter: toolTipFormatter
      },
      {
        dataField: 'de',
        text: 'DE',
        // sort: true,
        width: 150,
        editable: isAdminOrManager, //not editable in my cases
        filterOptions: des || [],
        editor: {
          type: Type.SELECT,
          options: availableAssigneesOptions(des)
        },
        headerStyle: HEADER_STYLES[150],
      },
      {
        dataField: 'assignedDateDe',
        text: 'Assigned Date (DE)',
        // sort: true,
        width: 100,
        editable: isAdminOrManager && hasBookInFeature, //false in my cases
        editor: dateEditor,
        editorRenderer: renderDateEditor,
        formatter: formateDateToDDMMYYYY,
        headerStyle: HEADER_STYLES[130],
      },
      {
        dataField: 'completedDateDE',
        text: 'Completed Date (DE)',
        width: 100,
        editable: false,
        editor: dateEditor,
        hidden: !hasBookInFeature, // hide in my cases
        formatter: formateDateToDDMMYYYY,
        headerStyle: HEADER_STYLES[130],
      },
      {
        dataField: 'DEComment',
        text: 'DE Comment',
        // sort: false,
        hidden: !hasBookInFeature,
        width: 200,
        editable: canEditAnyWorkflowUser, // editable in my cases if user is de
        editor: {
          type: Type.TEXTAREA,
          rows: 3,
        },
        headerStyle: HEADER_STYLES[200],
        formatter: toolTipFormatter
      },// add deStatus field if user is de in my cases
      {
        dataField: 'qr',
        text: 'QR',
        width: 100,
        editable: isAdminOrManager, //editable if user is qr in my cases
        filterOptions: qrs || [],
        editor: {
          type: Type.SELECT,
          options: availableAssigneesOptions(qrs)
        },
        headerStyle: HEADER_STYLES[150],
      },
      {
        dataField: 'assignedDateQr',
        text: 'Assigned Date (QR)',
        // sort: true,
        width: 100,
        editable: isAdminOrManager && hasBookInFeature,
        editor: dateEditor,
        editorRenderer: renderDateEditor,
        formatter: formateDateToDDMMYYYY,
        headerStyle: HEADER_STYLES[130],
      },
      {
        dataField: 'completedDateQR',
        text: 'Completed Date (QR)',
        width: 100,
        editable: false,
        editor: dateEditor,
        editorRenderer: renderDateEditor,
        hidden: !hasBookInFeature, // hide in my cases
        formatter: formateDateToDDMMYYYY,
        headerStyle: HEADER_STYLES[130],
      },
      {
        dataField: 'QRComment',
        text: 'QR Comments',
        hidden: !hasBookInFeature,
        width: 200,
        editable: canEditAnyWorkflowUser, // editable if user is qr in my cases
        editor: {
          type: Type.TEXTAREA,
          rows: 3,
        },
        headerStyle: HEADER_STYLES[200],
        formatter: toolTipFormatter
      }, // add wrStatus in my cases
      {
        dataField: 'mr',
        text: 'MR',
        // sort: true,
        width: 100,
        // hidden: true,
        editable: isAdminOrManager, // editable if user is mr in my cases
        filterOptions: mrs || [],
        editor: {
          type: Type.SELECT,
          options: availableAssigneesOptions(mrs)
        },
        headerStyle: HEADER_STYLES[150],
      },
      {
        dataField: 'assignedDateMr',
        text: 'Assigned Date (MR)',
        // sort: true,
        width: 100,
        editable: isAdminOrManager && hasBookInFeature,
        editor: dateEditor,
        editorRenderer: renderDateEditor,
        formatter: formateDateToDDMMYYYY,
        headerStyle: HEADER_STYLES[130],
      },
      {
        dataField: 'completedDateMr',
        text: 'Completed Date (MR)',
        // sort: true,
        width: 100,
        editable: false,
        editor: dateEditor,
        hidden: !hasBookInFeature, // hide in my cases
        formatter: formateDateToDDMMYYYY,
        headerStyle: HEADER_STYLES[130],
      },
      {
        dataField: 'MRComment',
        text: 'MR Comments',
        // sort: false,
        hidden: !hasBookInFeature,
        width: 200,
        editable: canEditAnyWorkflowUser, // editable if user is mr in my cases
        editor: {
          type: Type.TEXTAREA,
          rows: 3,
        },
        headerStyle: HEADER_STYLES[200],
        formatter: toolTipFormatter
      }, 
      {
        dataField: 'reportingAssignedTo',
        text: 'Reporting Assigned To',
        width: 150,
        editable: isAdminOrManager, //editable if user is reporting in my cases
        filterOptions: reporters || [], //all users as options for reporting assigned to
        editor: {
          type: Type.SELECT,
          options: availableAssigneesOptions(reporters)
        },
        headerStyle: HEADER_STYLES[150],
      },
      {
        dataField: 'reportingAssignedAt',
        text: 'Reporting Assigned Date',
        width: 150,
        editable: isAdminOrManager && hasBookInFeature, //editable if user is reporting in my cases
        editor: dateEditor,
        editorRenderer: renderDateEditor,
        formatter: formateDateToDDMMYYYY,
        headerStyle: HEADER_STYLES[130],
      }, // add mrStatus in my cases
      // add reportingAssignedTo. add reportingAssignedAt, add reportingStatus, add 
      {
        dataField: 'caseStatus',
        text: isIntake_Review ? "WorkFlow Activity" : 'Case Status',
        // sort: true,
        width: 150,
        editable: isAdminOrManager,
        editor: {
          type: Type.SELECT,
          options: isIntake_Review ? Intake_Review.caseStatus : hasBookInFeature ? CV.caseStatusOptionsCipla : CV.caseStatusOptions
        },
        headerStyle: HEADER_STYLES[160],
      },
      {
        dataField: 'seriousness',
        text: 'Seriousness',
        // sort: true,
        width: 100,
        editable: false,//editable 
        headerStyle: HEADER_STYLES[100],
        editor: {
          type: Type.SELECT,
          options: isIntake_Review ? Intake_Review.seriousness : hasBookInFeature ? CV.seriousnessOptionsCipla : Yes_NO_Options
        },
      },
      {
        dataField: 'reportability',
        text: 'Reportability',
        width: 150,
        editable: false, //editable
        headerStyle: HEADER_STYLES[150],
        editor: {
          type: hasBookInFeature ? Type.TEXT : Type.SELECT,
          options: hasBookInFeature ? [] : CV.reportabilityOptions
        },
      },
      {
        dataField: 'comments',
        text: 'Comments',
        width: 200,
        editable: canEditAnyWorkflowUser,
        editor: {
          type: Type.TEXTAREA,
          rows: 3,
        },
        headerStyle: HEADER_STYLES[200],
        formatter: toolTipFormatter
      },
      {
        dataField: 'significance',
        text: 'Significance',
        // sort: false,
        hidden: false,
        width: 200,
        editable: canEditAnyWorkflowUser, //editable
        editor: {
          type: Type.SELECT,
          options: hasBookInFeature ? CV.significanceOptions : CV.significanceOptionsTriage
        },
        headerStyle: HEADER_STYLES[160],
        formatter: toolTipFormatter
      },
      {
        dataField: 'submissionDueDate',
        text: 'Submission Due Date',
        width: 200,
        editable: isAdminOrManager,
        hidden: !hasTriageFeature, //hide for my cases
        editor: dateEditor,
        editorRenderer: renderDateEditor,
        formatter: formateDateToDDMMYYYY,
        headerStyle: HEADER_STYLES[130]
      },
      {
        dataField: 'submissionDate',
        text: 'Submission Date',
        // sort: false,
        width: 200,
        hidden: hasBookInFeature,//hide for my cases
        editable: isAdminOrManager,
        editor: dateEditor,
        editorRenderer: renderDateEditor,
        formatter: formateDateToDDMMYYYY,
        headerStyle: HEADER_STYLES[130]
      }
    ];
  }, [HEADER_STYLES, daysOpenFormatter, isIntake_Review, toolTipFormatter, hasBookInFeature, isAdminOrManager, dateEditor, renderDateEditor, hasTriageFeature, des, canEditAnyWorkflowUser, qrs, mrs, reporters]);

  return columns
}