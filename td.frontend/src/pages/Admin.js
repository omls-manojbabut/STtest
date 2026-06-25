import React, { useEffect, useState } from 'react';
import { Accordion, Button, Form, Modal } from 'react-bootstrap';
import { toast } from 'react-toastify';
import { useGlobalData } from '../services/GlobalContext';
import { addClient, deleteClients, getClients, updateClient } from '../services/API';
import AddClientModal from '../components/AddClientModal';
import { getInitials } from '../services/Helpers';

const Admin = () => {
  const [selectedClient, setSelectedClient] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [clients, setClients] = useState([]);  
  const [modalOpen, setModalOpen] = useState(false);
  const [errMssg, setErrMssg] = useState('');
  const [refreshAlert, setRefreshAlert] = useState(false);

  const handleShowModal = (client) => {
    setSelectedClient(client);
    setShowModal(true);
  };
  const {users, currentClientId} = useGlobalData();

  const fetchAllClients = React.useCallback(async () => {
    const allClients = await getClients();
    if(allClients){
      const clients = allClients.map((client) => (
        { 
          ...client,
          employees: users && users.length ? users.filter(item => item.projectId.toString() === client.id.toString()) : [],
        }))
      setClients(clients.sort((a,b) => a.id-b.id))
    }
  }, [users]);

  useEffect(() => {   
    fetchAllClients()
  }, [fetchAllClients])

  const handleDelete = async(id) => {
    if(id){
      await deleteClients([id])
      await fetchAllClients()
    }
  }

  const handleClose =() => {
    setModalOpen(false);
    setErrMssg('')
  }

  const saveClient = async(client) => {
    try {
      await addClient(client)
      handleClose();
      await fetchAllClients();
      toast.success(`Client with ${client.name} is added successfully`)
      setErrMssg('')
    } catch (error) {
      console.error(error);
      if(error.data === "Validation error"){
        setErrMssg(`Client with ${client.name} already exists`)
      }else{
        toast.error(`Failed to add client.`)
      }
    }    
  }

  const handleChange = async(CurrentClient, value, key) => {
    setClients((prev) =>
      prev.map((client) =>
        client.id === CurrentClient.id
          ? { ...client, [key]: value }
          : client
      )
    );
    try {
      const data = {
        ...CurrentClient,
        [key]: value
      }
      await updateClient(data);
      setRefreshAlert(true);
    } catch (error) {
      console.error(error);
    }
  }
  

  return (
    <div className='admin-page'>
      <div className="page-header">
      <h4>Clients</h4>
        <button className="btn btn-success" onClick={() => setModalOpen(true)}>Add Client</button>
      </div>
      {refreshAlert && (
                <div className="alert alert-info mt-2" role="alert">
                  ✓ Feature settings updated. Refresh the page to apply changes.
                </div>
              )}
      <Accordion defaultActiveKey={currentClientId}>
        {clients.map((client, idx) => (          
          <Accordion.Item eventKey={client.id.toString()} key={client.id}>
            <Accordion.Header >{client.name} </Accordion.Header>
            <Accordion.Body>
              <p><strong>Client ID:</strong> {client.id}</p>
              <p><strong>Is Active:</strong> {client.isActive ? "Yes" : "No"}</p>
               <div style={{ display: "flex", gap: "1rem",alignItems:'center',marginBottom:'15px' }}>
                 <p className='mb-1'><strong>Features: </strong> </p>
                 <Form.Check type="switch" label={"Book In"} 
                    defaultChecked={client.showBookIn}
                    onChange={(e) => handleChange(client, e.target.checked, "showBookIn")}
                  />
                  <Form.Check type="switch" label={"Triage"}
                    defaultChecked={client.showTriage}
                    onChange={(e) => handleChange(client, e.target.checked, "showTriage")}
                  />
                  <Form.Check type="switch" label={"Skip Client Cases"}
                    defaultChecked={client.toSkipClientCases}
                    onChange={(e) => handleChange(client, e.target.checked, "toSkipClientCases")}
                  />                  
              </div>
              <p><strong>Employees Count:</strong> {client.employees.length}</p><div className="d-flex gap-2 mt-3">
                <Button variant="primary" onClick={() => handleShowModal(client)}>View Details</Button>
                <Button variant="danger" onClick={() => handleDelete(client.id)}>Delete</Button>
              </div>
            </Accordion.Body>
          </Accordion.Item>
        ))}
      </Accordion>

      {/* Modal */}
      <Modal show={showModal} onHide={() => setShowModal(false)} size="lg" centered>
        <Modal.Header closeButton>
          <Modal.Title>Client Details - {selectedClient?.name}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {selectedClient && (
            <>
              <p><strong>Employees:</strong></p>              
              <div className="row">
                {selectedClient.employees.map((emp, index) => (
                  <div key={index} className="col-6 mb-3">
                  {index + 1}. {emp.username} {"(" + getInitials(emp.level)+ ")"}
                  </div>
                ))}
              </div>
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowModal(false)}>
            Close
          </Button>
        </Modal.Footer>
      </Modal>
      {
        modalOpen ? <AddClientModal isOpen={modalOpen} onClose={handleClose} onSubmit={saveClient} errorMssg ={errMssg} /> : null
      }
    </div>
  );
};

export default Admin;
