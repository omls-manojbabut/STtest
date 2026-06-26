import React, { lazy, Suspense, useCallback, useMemo, useState } from 'react';
import { Type } from 'react-bootstrap-table2-editor';
import { updateEmployee } from '../services/API';
import { useGlobalData } from '../services/GlobalContext';
import { CV } from '../commonVariables/Variables';
import Skeleton from './Skeleton';

const AgGridTrackTable = lazy(() => import('./AgGridTrackTable'));

const EmployeeTable = (props) => {
  const { data, clients, refreshData, selectedEmployeeIds, setSelectedEmployeeIds } = props;
  const {isAdminOrManager, hasBookInFeature, hasTriageFeature } = useGlobalData();
  const [filters, setFilters] = useState({});
  const [page, setPage] = useState(1);
  const [sizePerPage, setSizePerPage] = useState(25);
  const [filterClearVersion] = useState(0);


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
      flex: 1,
      editable: false,
    },
    {
      dataField: 'level',
      text: 'Role',
      flex: 1,
      editable: isEditable,
      editor : {
        type: Type.SELECT,
        options: hasBookInFeature ? CV.rolesOptionsCipla : CV.rolesOptions,
      },
    },
    {
      dataField: 'projectId',
      text: 'Client',
      flex: 1,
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
      flex: 1,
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
      flex: 1,
      editable: isEditable,
      editor: {
        type: Type.TEXT,
      },
      formatter: targetFormatter
    },
    {
      dataField: 'assignTriage',
      text: hasBookInFeature && hasTriageFeature ? 'Assgin Review' : 'Assign Triage',
      flex: 1,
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
      flex: 1,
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
      flex: 1,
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

  const filteredData = useMemo(() => (
    data.filter((row) => columns.every((col) => {
      const filter = filters[col.dataField];
      const filterValue = `${filter?.filterVal ?? ''}`.toLowerCase();
      if (!filterValue) return true;

      const formattedValue = typeof col.formatter === 'function'
        ? col.formatter(row[col.dataField], row)
        : row[col.dataField];

      return `${formattedValue ?? ''}`.toLowerCase().includes(filterValue);
    }))
  ), [columns, data, filters]);

  const currentRows = useMemo(() => {
    const start = (page - 1) * sizePerPage;
    return filteredData.slice(start, start + sizePerPage);
  }, [filteredData, page, sizePerPage]);

  const handleTableChange = useCallback((type, tableState = {}) => {
    const {
      filters: nextFilters = {},
      page: nextPage = 1,
      sizePerPage: nextSizePerPage = sizePerPage,
    } = tableState || {};

    setFilters(nextFilters);
    setPage(nextPage);
    setSizePerPage(nextSizePerPage);
  }, [sizePerPage]);

  const handleSaveCellChange = useCallback(async ({ oldValue: oldValueIn, newValue: newValueIn, data: row, colDef, node }) => {
    const column = colDef?.context?.sourceColumn;
    if (!column || !row) return;

    const isPrimitive = (value) => typeof value === 'boolean' || typeof value === 'number';
    const oldValue = isPrimitive(oldValueIn) ? oldValueIn : oldValueIn?.trim?.() || null;
    let newValue = isPrimitive(newValueIn) ? newValueIn : newValueIn?.trim?.() || null;

    if (newValue === 'true' || newValue === 'false') {
      newValue = newValue === 'true';
    }

    if (oldValue === newValue) return;

    const updatedEmployee = { ...row, [column.dataField]: newValue };
    node?.setData?.(updatedEmployee);
    try {
      await updateEmployee(updatedEmployee);
    } catch (error) {
      node?.setData?.(row);
      return;
    }
    await refreshData();
  }, [refreshData]);

  return (
    <Suspense fallback={<Skeleton />}>
      <AgGridTrackTable
        data={currentRows}
        cols={columns}
        selectedCaseIds={selectedEmployeeIds}
        setSelectedCaseIds={setSelectedEmployeeIds}
        setData={() => {}}
        hideFilters={false}
        onTableChange={handleTableChange}
        totalCount={filteredData.length}
        page={page}
        sizePerPage={sizePerPage}
        filterClearVersion={filterClearVersion}
        onSaveCellChange={handleSaveCellChange}
      />
    </Suspense>
  );
};

export default EmployeeTable;
