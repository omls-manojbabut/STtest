import { useCallback, useEffect, useMemo, useState } from "react";
import { getClientAssigneesOfRole } from "../services/Common";
import { useGlobalData } from "../services/GlobalContext";
import { fetchCasesByClientId } from "../services/API";
import { isAssignedToday } from "../services/Helpers";
import { CV } from "../commonVariables/Variables";

export const useWorkFlowAssignees = () => {
  const [des, setDes] = useState([]);
  const [qrs, setQrs] = useState([]);
  const [mrs, setMrs] = useState([]);
  const [triages, setTriages] = useState([])
  const [reporters, setReporters] = useState([]);
  
  const { currentClientId,users} = useGlobalData();
  
  useEffect(() => {
    if( users && users.length){
      const assignees = getClientAssigneesOfRole('data entry',currentClientId, users);
      setDes(assignees);
      const qrAssignees = getClientAssigneesOfRole('quality review',currentClientId, users);
      setQrs(qrAssignees);
      const mrAssignees = getClientAssigneesOfRole('medical review', currentClientId, users);
      setMrs(mrAssignees);
      const reporters = getClientAssigneesOfRole('reporting', currentClientId, users);
      setReporters(reporters);
      const triages = getClientAssigneesOfRole('triage', currentClientId, users)
      setTriages(triages)
    }
  },[currentClientId, users])
 
  return useMemo(() => ({des, qrs, mrs, reporters, triages}),[des, mrs, qrs, reporters, triages])
}

export const useMyWorkFlowCases = () => {
  const { currentClientId, user, loggedUserName, hasBookInFeature, hasTriageFeature } = useGlobalData();
  const [myCases, setMyCases] = useState([]);
  const [assignedToField, setAssignedToField] = useState('');

  const filterByRole = useCallback((allCases) => {
    if(!user) return [];
    const roleConfig = {
      'Data Entry': {
        field: 'de',
        completed: 'completedDateDE',
        assigned: 'assignedDateDe'
      },
      'Quality Review': {
        field: 'qr',
        completed: 'completedDateQR',
        assigned: 'assignedDateQr'
      },
      'Medical Review': {
        field: 'mr',
        completed: 'completedDateMr',
        assigned: 'assignedDateMr'
      },
      'Reporting': {
        field: 'reportingAssignedTo',
        completed: 'reportingCompletedAt',
        assigned: 'reportingAssignedAt'
      }
    };
    const config = roleConfig[user.level];
    if (!config) return [];
    setAssignedToField(config.field);

    return allCases.filter(c => 
        c[config.field] === loggedUserName 
        && 
         (
             c.caseStatus === user.level || 
              (user.level === 'Reporting' && CV.reportingStatuses.includes(c.caseStatus)) ||
              (user.level === 'Data Entry' && c.caseStatus === 'Full Data Entry')
          ) &&
        
        (!c[config.completed] 
          || (!hasBookInFeature && hasTriageFeature && isAssignedToday(c[config.assigned], c[config.completed])))
    )
  },[user, loggedUserName, hasBookInFeature, hasTriageFeature])

  const fetchCases = useCallback(async () => {
    if (!currentClientId) return false;
    const allCases = await fetchCasesByClientId(currentClientId, loggedUserName);
    if(allCases && allCases.length > 0){
      setMyCases(filterByRole(allCases))
      return true;
    }else{
      return false
    }
  }, [currentClientId, loggedUserName, filterByRole]);

  return { myCases, setMyCases, fetchCases, assignedToField, filterByRole};
}