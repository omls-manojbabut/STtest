import React from 'react'
import { useGlobalData } from '../services/GlobalContext';

const PageTitle = (props) => {
  const {  title, handleModal, selectedCases, onDelete,
    setHideFilters, hideFilters, clearFilters } = props;  
  const {isAdmin, isManager, hasBookInFeature, hasTriageFeature} = useGlobalData();

  return (
    <div className="d-flex flex-wrap align-items-center my-3 gap-2"> 
      {
        (isAdmin || isManager) && (title === "xml" || !title.toLowerCase().includes("xml")) ?
        <button
          hidden={hasBookInFeature && hasTriageFeature}
          className="btn btn-primary"
          onClick={() => handleModal('import')}
        >
         Import File
        </button> : null
        }
        <button
          className="btn btn-light"
          onClick={() => {
            setHideFilters(!hideFilters)
            if (!hideFilters) {
              clearFilters();
            }
          }}
        >
          {hideFilters ? "Apply Filters" : "Clear Filters"}
        </button>
        <div  className='d-flex flex-wrap align-items-center gap-2 ms-auto'>
          {
          isAdmin || isManager ? 
        <button className="btn btn-success" onClick={() => handleModal('add')}>
          {title === 'all'
            ? 'Add Case'
            : (title.toLowerCase().includes("xml") ? "Book In New Case" : "Add ") + " ("+ title.toUpperCase() +")"}
        </button> 
        : null}
        {
          selectedCases && selectedCases.length > 0 && (isAdmin || isManager) && (title === 'all' || title.toLowerCase().includes("xml")) ?
          <button className="btn btn-primary" onClick={() => handleModal("assign")}>
            Re-assign {'('+ selectedCases.length + ')'}
          </button> : null
        }
        <button className="btn btn-secondary" onClick={() => handleModal('export')} >
          Export
        </button>
        {isAdmin || isManager ? 
        <button className="btn btn-danger" onClick={onDelete}>
          Delete {selectedCases.length ?'('+ selectedCases.length + ')' : ''}
        </button> 
        : null}
         </div>
    </div>
  )
}

export default PageTitle
