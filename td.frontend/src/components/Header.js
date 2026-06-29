import 'bootstrap/dist/css/bootstrap.min.css';
import { Navbar, Container, Nav } from 'react-bootstrap';
import '../styles/Header.css';
import { useEffect, useMemo, useState } from 'react';
import ClientSelectModal from './ClientSelectModal';
import { useGlobalData } from '../services/GlobalContext';
import ToolTipOverlay from './ToolTipOverlay';
import { NavLink } from 'react-router-dom';
import { getInitials } from '../services/Helpers';

const Header = () => {
  const [show, setShow] = useState(false);
  const [clientName, setClientName] = useState('');
  const [userAssociatedClients, setUserAssociatedClients] = useState([]);
  const initials = useMemo(() => getInitials(localStorage.getItem('userName')), []);
  const {allClients, currentClientId, isAdmin, isManager, users, hasBookInFeature,
    hasTriageFeature, user, toSkipClientCases} = useGlobalData();
  const [canSwitchClient, setCanSwitchClient] = useState(false);

  const hasIntake_Review_Feature = useMemo(() => {
    return hasBookInFeature && hasTriageFeature;
  }, [hasBookInFeature, hasTriageFeature])
    
  useEffect(() => {
    if(currentClientId){
      const client = allClients.find((client) => client.id.toString() === currentClientId.toString())
      if (client) setClientName(client.name);
    }
    const userEmail = localStorage.getItem('userEmail')
    if(users && users.length && userEmail) {
      const userDetails = users.find((user) => user.email === userEmail.toString() && user.permission?.trim() === "Admin");
      if(userDetails){
        setCanSwitchClient(true);
      }
      const currentUser = users.filter((user) => user.email === userEmail.toString());      
      if (currentUser && currentUser.length > 0) {
        setUserAssociatedClients(currentUser);
      }
    }
  },[allClients, currentClientId, users]);

  const handleClientClick = (client) => {
    setShow(!show);
    if(client && typeof client === 'number'){
      localStorage.setItem("currentClient", client);
       window.location.href = '/'; // Redirect to the Dashboard
    }    
  }
 
  return (
    <Navbar className="app-header" expand="sm" fixed="top">
      <Container fluid>
        <Navbar.Toggle aria-controls="responsive-navbar-nav" className="order-1" />
        {
          isAdmin ?
        <div className="d-flex d-sm-none ms-auto align-items-center order-2">
          <NavLink
            className={({ isActive }) => (isActive ? 'active ' : '') + 'me-2'}
            to="/admin"
          >
            Admin
          </NavLink>
          <span className="profile profile-button" >{initials}</span>
        </div> : null 
        }
        <Navbar.Collapse id="responsive-navbar-nav" className="order-3">
          <div className="brand-block">
            <div className="safetrack-logo" aria-label="SafeTrack">
              <span className="safetrack-mark" aria-hidden="true" />
              <span>
                <strong>Safe</strong>Track
                <small>case workflow</small>
              </span>
            </div>
          </div>
           {
              clientName ? (
                <h6
                  className="clientName me-2 mb-2 mb-lg-0"
                  onClick={handleClientClick}                  
                >
                  {clientName?.toLocaleUpperCase()}
                </h6>
              ) : null
            }
          <Nav className="me-auto app-nav">
            <NavLink
              className={({ isActive }) => (isActive ? 'active ' : '') + 'mb-2 mb-lg-0 nav-item nav-link nav-dashboard'}
              to="/"
            >
              <span className="nav-icon" />
              Dashboard
            </NavLink>
            {
              isAdmin || isManager ? 
            <NavLink
              className={({ isActive }) => (isActive ? 'active ' : '') + 'mb-2 mb-lg-0 nav-item nav-link nav-cases'}
              to="/all-cases"
            >
              <span className="nav-icon" />
              All Cases
            </NavLink> : null
            }
            <NavLink
              className={({ isActive }) => (isActive ? 'active ' : '') + 'mb-2 mb-lg-0 nav-item nav-link nav-my-cases'}
              to="/my-cases"              
            >
              <span className="nav-icon" />
              My Cases
            </NavLink>
            {
              hasBookInFeature &&
             (isAdmin || isManager) ? 
              <NavLink
              className={({ isActive }) => (isActive ? 'active ' : '') + 'nav-item nav-link nav-bookin'}
              to="/book-in"
            >
              <span className="nav-icon" />
              { hasIntake_Review_Feature ? "Intake & Assessment" : "Book In" }
            </NavLink> : null
            }
            {
            hasTriageFeature && (isAdmin || isManager || user?.assignTriage) ?
            <NavLink
              className={({ isActive }) => (isActive ? 'active ' : '') + 'nav-item nav-link nav-triage'}
              to="/triage-cases"
            >
             <span className="nav-icon" />
             {hasIntake_Review_Feature ? "Review Cases" : "Triage Cases"}
            </NavLink> : null
            }
            {
              toSkipClientCases &&  (isAdmin || isManager) ?
              <NavLink
                className={({ isActive }) => (isActive ? 'active ' : '') + 'nav-item nav-link nav-cases'}
                to="/client-cases"
              >
                <span className="nav-icon" />
                Client Cases
              </NavLink> : null
            }
            {isAdmin || isManager ?
            <NavLink
              className={({ isActive }) => (isActive ? 'active ' : '') + 'nav-item nav-link nav-employees'}
              to="/employees"             
            >
              <span className="nav-icon" />
              Employee Tracker
            </NavLink> : null
            }
            {isAdmin || isManager ?
            <NavLink
              className={({ isActive }) => (isActive ? 'active ' : '') + 'nav-item nav-link nav-cases'}
              to="/import-logs"
            >
              <span className="nav-icon" />
              Import Logs
            </NavLink> : null
            }
            <NavLink
              className={({ isActive }) => (isActive ? 'active ' : '') + 'nav-item nav-link nav-cases'}
              to="/export-logs"
            >
              <span className="nav-icon" />
              Export Logs
            </NavLink>
          </Nav>
          <Nav className="ms-auto align-items-center d-none d-sm-flex app-nav app-nav-right">
          {
            isAdmin ?
            <NavLink
              className={({ isActive }) => (isActive ? 'active ' : '') + 'nav-item nav-link nav-admin'}
              to="/admin"
            >
              <span className="nav-icon" />
              Admin
            </NavLink>
            : null }
            <span className="profile" >
              <ToolTipOverlay initials={initials} />
            </span>
          </Nav>
        </Navbar.Collapse>
      </Container>
      {
        isAdmin || canSwitchClient || (userAssociatedClients && userAssociatedClients.length > 1) ?
          <ClientSelectModal open={show} onSelect={handleClientClick} onClose={handleClientClick} /> : null
      }
    </Navbar>
  );
};

export default Header;


