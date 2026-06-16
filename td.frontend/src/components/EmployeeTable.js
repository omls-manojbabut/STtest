import React, { useMemo } from 'react';
import BootstrapTable from 'react-bootstrap-table-next';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'react-bootstrap-table-next/dist/react-bootstrap-table2.min.css';
import { Type } from 'react-bootstrap-table2-editor';
import cellEditFactory from 'react-bootstrap-table2-editor';
import paginationFactory from 'react-bootstrap-table2-paginator';
import { updateEmployee } from '../services/API';
import { useGlobalData } from '../services/GlobalContext';
import { CV } from '../commonVariables/Variables';

const EmployeeTable = (props) => {
  const { data, clients, refreshData, selectedEmployeeIds, setSelectedEmployeeIds } = props;
  const {isAdminOrManager, hasBookInFeature, hasTriageFeature } = useGlobalData();


  const columns = useMemo(() => {
    const isEditable = (cell,  row) => {
      const editable = isAdminOrManager ? true : false
      return editable
    }

    const targetFormatter = (cell, row) => {
      return cell === null || cell === '' ? '-' : cell
    }
  return [
    {
      dataField: 'username',
      text: 'Name',
      width: 150,
      editable: false,
    },
    {
      dataField: 'level',
      text: 'Role',
      width: 150,
      editable: isEditable,
      editor : {
        type: Type.SELECT,
        options: hasBookInFeature ? CV.rolesOptionsCipla : CV.rolesOptions,
      },
    },
    {
      dataField: 'projectId',
      text: 'Client',
      width: 150,
      editable: false,
      editor: {
        type: Type.SELECT,
        options: clients?.map((client) => ({
          value : client.id,
          label : client.name,
        }))
      },
      formatter: (cell, row) => {
        if (clients && clients.length > 0) {
          const client = clients.find(c => c.id.toString() === row.projectId.toString());
          return client ? client.name : row.projectId;
        }
        return row.projectId;
      }
    },
    {
      dataField: 'onLeave',
      text: 'On Leave',
      width: 150,
      editable: isEditable,
      editor: {
        type: Type.SELECT,
        options: [
          { value: true, label: 'Yes' },
          { value: false, label: "No"}          
        ]
      },
      formatter: (cell, row) => {        
        return cell === 'false' ? 'No' : cell ? "Yes" : "No";
      }
    },
    {
      dataField: 'target',
      text: 'Target',
      width: 150,
      editable: isEditable,
      editor: {
        type: Type.TEXT,
      },
      formatter: targetFormatter
    },
    {
      dataField: 'assignTriage',
      text: hasBookInFeature && hasTriageFeature ? 'Assgin Review' : 'Assign Triage',
      width: 150,
      editable: isEditable,
      hidden: !hasTriageFeature,
      editor: {
        type: Type.SELECT,
        options: [
          { value: true, label: 'Yes' },
          { value: false, label: "No"}
        ]
      },
      formatter: (cell, row) => {
        return row.assignTriage === 'false' ? 'No' : row.assignTriage ? "Yes" : "No";
      }
    },
    {
      dataField: 'triageTarget',
      text: hasBookInFeature && hasTriageFeature ? 'Review Target' : 'Triage Target',
      width: 150,
      hidden: !hasTriageFeature,
      editable: isEditable,
      editor: {
        type: Type.TEXT,
      },
      formatter: targetFormatter
    },
    ...(isAdminOrManager ? [{
      dataField: 'permission',
      text: 'Permission',
      width: 150,
      editable: isEditable,
      editor: {
        type: Type.SELECT,
        options: [
          { value: 'Admin', label: 'Admin' },
          { value: 'Manager', label: 'Manager' },
          { value: 'User', label: 'User' }
        ]
      }     
    }] : [])   
  ]}, [clients, hasBookInFeature, hasTriageFeature, isAdminOrManager]);

   const selectRowConfig = useMemo(() => ({
    mode: 'checkbox',
    classes: 'selected-row',
    style: { backgroundColor: '#c8e6c9' },
    selected: selectedEmployeeIds || [],
    onSelect: (row, isSelect, rowIndex, e) => {
      if (isSelect) {
        setSelectedEmployeeIds((prevSelected) => {
          if (!prevSelected.includes(row.id)) {
            return [...prevSelected, row.id];
          }
          return prevSelected;
        });
      } else {
        setSelectedEmployeeIds((prevSelected) => {
          return prevSelected.filter((item) => item !== row.id);
        });
      }
    },
    onSelectAll: (isSelect, rows, e) => {
      if (isSelect) {
        const allIds = rows.map(row => row.id);
        setSelectedEmployeeIds(allIds);
      } else {
        setSelectedEmployeeIds([]);
      }
    }
  }),[selectedEmployeeIds, setSelectedEmployeeIds]);

  return (
    <div className="mt-4 text-center table-responsive">
      <BootstrapTable
        keyField="id"
        data={data}
        columns={columns.map(col => {
          const isEditableColumn = !col.hidden && col.editable !== false;
          const isSelectColumn = isEditableColumn && col.editor?.type === Type.SELECT;
          const existingClasses = col.classes;
          const existingEvents = col.events || {};
          return {
            ...col,
            classes: (cell, row, rowIndex, colIndex) => {
              const resolvedClasses = typeof existingClasses === 'function'
                ? existingClasses(cell, row, rowIndex, colIndex)
                : existingClasses || '';
              return `${resolvedClasses} ${isEditableColumn ? 'editable-cell' : ''} ${isSelectColumn ? 'editable-select-cell' : ''}`.trim();
            },
            headerAlign: col.dataField === 'id' ? 'center' : 'left',
            align: col.dataField === 'id' ? 'center' : 'left',
            events: isSelectColumn
              ? {
                  ...existingEvents,
                  onClick: (...eventArgs) => {
                    if (typeof existingEvents.onClick === 'function') {
                      existingEvents.onClick(...eventArgs);
                    }
                    
                  },
                }
              : existingEvents,
          };
        })}
        bootstrap4
        striped
        hover
        condensed
        selectRow={selectRowConfig}
        pagination={
          data?.length ? paginationFactory({
            hidePageListOnlyOnePage: true,
            hideSizePerPage: false,
            paginationTotalRenderer: (from, to, size) => (`Showing ${from} to ${to} of ${size} entries`),
            firstPageText: 'First',
            prePageText: 'Previous',
            nextPageText: 'Next',
            lastPageText: 'Last',
            alwaysShowAllBtns: true,
            withFirstAndLast: true,
            showTotal: true,
            sizePerPage: 10,
          }) : undefined
        }
        cellEdit={cellEditFactory({
          mode: 'click',
          blurToSave: true,
          beforeSaveCell: async(
            oldValueIn,
            newValueIn,
            row,
            column,
            done
          ) => {
            const isPrimitive = v => typeof v === 'boolean' || typeof v === 'number';
            const oldValue = isPrimitive(oldValueIn) ? oldValueIn : oldValueIn?.trim() || null;
            const newValue = isPrimitive(newValueIn) ? newValueIn : newValueIn?.trim() || null;
            if (oldValue === newValue) {
              done(false); // No change, allow saving
              return;
            }
            
            let updatedEmp = {...row};
            updatedEmp[column.dataField] = newValue;
            
            if(newValue === 'true' || newValue === 'false'){
              updatedEmp[column.dataField] = newValue === 'true' ? true : false;
            }
            if (newValue !== oldValue) {
             await updateEmployee(updatedEmp)
             await refreshData()
            }
            done(true);
            return;
          },
        })}
      />
    </div>
  );
};

export default EmployeeTable;
