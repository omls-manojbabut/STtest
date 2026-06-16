import React from 'react'

const CaseTracker = ({data, title,refreshData}) => {
  // Calculate totals
  const totalAssigned = data.reduce((sum, row) => sum + row.Assigned, 0);
  const totalInProgress = data.reduce((sum, row) => sum + row.InProgress, 0);
   const totalCompleted = data.reduce((sum, row) => sum + row.Completed, 0);
  return (
    <div className='case-tracker'>
      <div className='table-title'>
        <h5>{title}</h5>
        {/* <button className='btn btn-primary' onClick={refreshData}>Refresh</button> */}
      </div>      
      <table  className='case-tracker-table'>
        <thead>
          <tr>
            <th>Name</th>
            <th >Assigned</th>
            <th >In Progress</th>
            <th >Completed</th>
          </tr>
        </thead>
        <tbody>
          {data.map((row, index) => (
            <tr key={index}>
              <td >{row.Name}</td>
              <td >{row.Assigned}</td>
              <td >{row.InProgress}</td>
              <td >{row.Completed}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr style={{ backgroundColor: "#f2f2f2", fontWeight: "bold" }}>
            <td >Total</td>
            <td >{totalAssigned}</td>
            <td >{totalInProgress} </td>
            <td >{totalCompleted}</td>
          </tr>
        </tfoot>
        </table>
    </div>
  )
}

export default CaseTracker