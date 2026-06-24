import {
  textFilter,
  dateFilter,
  Comparator
} from 'react-bootstrap-table2-filter';
import CheckboxDropdownFilter from "../components/CheckboxDropdownFilter";
import { Type } from 'react-bootstrap-table2-editor';

export const enhanceColumnsWithFilter = (cols, registerFilter, filterRegistryRef) => {    
  return cols.map(col => {
    if (col.filter) return col;

    if (col.editor?.type === Type.SELECT) {
      const options = {};
      if(col.filterOptions && col.filterOptions.length){
        col.filterOptions.forEach(opt => {
          options[opt.username ? opt.username: 'none'] = opt.username;
        });
      }else{
        col.editor.options?.forEach(opt => {
          options[opt.value ? opt.value: 'none'] = opt.label;
        });
      }
      return {
        ...col,
        filter: textFilter(),
        filterRenderer: (onFilter) => {
        if (registerFilter) registerFilter(onFilter, 'select')
        return (
          <CheckboxDropdownFilter
            options={options}
            value={filterRegistryRef.current[col.dataField] || []}
            onFilter={(vals) => {
              filterRegistryRef.current[col.dataField] = vals;
              onFilter(vals)
            }}
          />
        );
      }
      };
    }

    if (col.editor?.type === Type.DATE) {
      return {
        ...col,
        filter: dateFilter({
           getFilter : (filter) => { if (registerFilter) registerFilter(filter, "date"); },
          placeholder: 'Filter by date',
          withoutFilterLabel: true,
          comparators: Comparator.EQ,
          withoutEmptyComparatorOption:true
        })
      };
    }

    if (col.dataField?.toLowerCase().includes("id") ||
        col.dataField?.toLowerCase().includes("days") )
    {
      return {
        ...col,
        filter: textFilter({
          getFilter : (filter) => { if (registerFilter) registerFilter(filter, "number"); },
          placeholder: "Search number...",
        })
      };
    }

    return {
      ...col,
      filter: textFilter({
      getFilter : (filter) => {if (registerFilter) registerFilter(filter); },
        placeholder: "Search...",
      })
    };
  })
}