import { createContext, useContext, useEffect, useState } from 'react';
import { getClients, getEmployees } from './API';

export const GlobalContext = createContext();

export const GlobalProvider = ({ children }) => {
  const [users, setUsers] = useState([]);
  // const [user, setUser] = useState([]);
  const [allClients, setAllClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isManager, setIsManager] = useState(false);
  const [isUser, setIsUser] = useState(false);
  const [allowFetchMails, setAllowFetchMails] = useState(false);
  const [isAdminOrManager, setIsAdminOrManager] = useState(false);
 
  const loggedUserName = localStorage.getItem('userName');
  const loggedUserMail = localStorage.getItem('userEmail');

  const fetchEmployees = async () => {
    const empData = await getEmployees();
    setUsers(empData);
    return empData;
  }

  useEffect(() => {
    const fetchData = async () => {
      const empData = await fetchEmployees();
      const clientData = await getClients();
      setUsers(empData);
      setAllClients(clientData);
      const clientId = localStorage.getItem("currentClient") ? localStorage.getItem("currentClient") : empData?.find((user) => user.username === loggedUserName)?.projectId;
      if(empData && empData.length > 0){
        const userDetailes = empData?.find((item) => item.username === loggedUserName && item.projectId?.toString() === clientId.toString());
          if(userDetailes){
            if(userDetailes?.permission?.trim() === "Admin"){
              setIsAdmin(true)
            }
            if(userDetailes.permission.trim() === "Manager"){
              setIsManager(true)
            }
            if(userDetailes.permission.trim() === "User" ){
              setIsUser(true)
            }
            if(userDetailes?.permission?.trim() === "Admin" || userDetailes?.permission?.trim() === "Manager"){
              setIsAdminOrManager(true)
            }
          }
          if(userDetailes?.email?.trim() === 'non-xml.cipla@orcimedlifesciences.com'){
            setAllowFetchMails(true)
          }
      }
      setLoading(false);
    };

    fetchData();
  }, [loggedUserName]);

  useEffect(() => {
    const fetchData = async () => {
      await fetchEmployees();
    };
    fetchData();
  }, []);

  const user = localStorage.getItem("currentClient") ? 
    users?.find((user) => user.username === loggedUserName && user.projectId?.toString() === localStorage.getItem("currentClient")) 
    : users?.find((user) => user.username === loggedUserName);
  
  const currentClientId = localStorage.getItem("currentClient") ? localStorage.getItem("currentClient") : user ? user.projectId : '';
  const isCipla = currentClientId && allClients && allClients.length ? allClients.find((client) => client.id.toString() === currentClientId.toString())?.name?.toLowerCase() === "cipla" : false;

  const hasTriageFeature = currentClientId ? allClients?.find((client) => client.id.toString() === currentClientId.toString())?.showTriage : false;

  const hasBookInFeature = currentClientId ? allClients?.find((client) => client.id.toString() === currentClientId.toString())?.showBookIn : false;

  const value = {
    loggedUserName,
    loggedUserMail,
    users,
    allClients,
    user,
    isAdmin,
    isManager,
    isUser,
    currentClientId,
    loading,
    isCipla,
    allowFetchMails,
    fetchEmployees,
    isAdminOrManager,
    hasBookInFeature,
    hasTriageFeature
  };

  return (
    <GlobalContext.Provider value={value}>
      {children}
    </GlobalContext.Provider>
  );
};

// Custom hook
export const useGlobalData = () => useContext(GlobalContext);
