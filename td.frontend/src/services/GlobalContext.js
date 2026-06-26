import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getClients, getEmployees } from './API';

export const GlobalContext = createContext();

export const GlobalProvider = ({ children }) => {
  const [users, setUsers] = useState([]);
  const [allClients, setAllClients] = useState([]);
  const loggedUserName = useMemo(() => localStorage.getItem('userName'), []);
  const loggedUserMail = useMemo(() => localStorage.getItem('userEmail'), []);
  const storedClientId = useMemo(() => localStorage.getItem('currentClient'), []);

  const fetchEmployees = useCallback( async() => {
    const empData = await getEmployees();
    if (!empData) throw new Error('Failed to load employees');
    setUsers(empData);
    return empData;
  },[])

  useEffect(() => {
    const fetchData = async () => {
      try {        
        const [empData, clientData] = await Promise.all([
          getEmployees(),
          getClients()
        ]);
        setUsers(empData ?? [])
        setAllClients(clientData || []);
      } catch (error) {
        console.error("Global fetch error:", error);
      }
    };

    fetchData();
  }, []);

  const user = useMemo(() => {
    if(!users?.length || !loggedUserName) return null;

    return storedClientId
      ? users.find((user) => user.username === loggedUserName && user.projectId?.toString() === storedClientId) 
      : users.find((user) => user.username === loggedUserName)
  }, [loggedUserName, storedClientId, users])
  
  const currentClientId = useMemo(() => {
    if(storedClientId) return storedClientId;
    
    return user?.projectId || ''
  },[storedClientId, user])

   const clientMap = useMemo(() => {
    const map = new Map();
    allClients.forEach((c) => map.set(c.id.toString(), c));
    return map;
  }, [allClients]);

  const currentClient = clientMap.get(currentClientId?.toString());

  const hasTriageFeature = currentClient?.showTriage || false;
  const hasBookInFeature = currentClient?.showBookIn || false;
  const toSkipClientCases = currentClient?.toSkipClientCases || false;

  const roles = useMemo(() => {
    const permission = user?.permission?.trim();

    return {
      isAdmin: permission === "Admin",
      isManager: permission === "Manager",
      isUser: permission === "User",
      isAdminOrManager: ["Admin", "Manager"].includes(permission)
    };
  }, [user]);

  const value = useMemo(() => ({
    loggedUserName,
    loggedUserMail,
    users,
    allClients,
    user,
    currentClientId,
    fetchEmployees,
    hasBookInFeature,
    hasTriageFeature,
    toSkipClientCases,
    ...roles
  }), [allClients, currentClientId, fetchEmployees, hasBookInFeature, hasTriageFeature, toSkipClientCases, loggedUserMail, loggedUserName, roles, user, users]);

  return (
    <GlobalContext.Provider value={value}>
      {children}
    </GlobalContext.Provider>
  );
};

// Custom hook
export const useGlobalData = () => useContext(GlobalContext);
