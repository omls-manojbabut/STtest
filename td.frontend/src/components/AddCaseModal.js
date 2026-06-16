import React from 'react'
import { Button, Col, Form, Modal, Row } from 'react-bootstrap';

const AddCaseModal = ({show, onClose, labels, tab, onSubmit, assignees, cases}) => {

  const keys = Object.keys(labels);
  const [formData, setFormData] = React.useState( tab ? {"XML_Non_XML": tab} : {});
  const [formErrors, setFormErrors] = React.useState({});

  const validateForm = (data) => {
    if(tab){
      if(Object.keys(data).length === 1){
        const message = tab === "xml" ? "Please fill the form to book in an XML case" : "Please fill the form to book in a Non-XML case";
        setFormErrors({message});
        return {message: message};
      }
      return {};
    };
    const errors = {};
    
    if(!data.caseNumber){
      errors.caseNumber = "Case Number is required";
    }
    const isExisting = cases?.find(c => c.caseNumber === data.caseNumber);
    if(isExisting){
      errors.caseNumber = "Case Number already exists";
    }    
    setFormErrors(errors);
    return errors;
  };

  const handleChange = (key, value) => { 
    validateForm({ ...formData, [key]: value });
    setFormData(prev => ({ ...prev, [key]: value }));
  };

  const handleSubmitCase = async () => {
    const errors = validateForm(formData);
    if(Object.keys(errors).length){
        return;
    }

    const success = await onSubmit(formData);
    if(success){
      handleClose();
      setFormData( tab ? {"XML_Non_XML": tab} : {});
    }    
  };

  const handleClose = () => {
    onClose();
    setFormData( tab ? {"XML_Non_XML": tab} : {});
    setFormErrors({});
  };

  return (
    <Modal show={show} onHide={handleClose} size={tab ? "xl" : 'lg'} backdrop="static">
      <Modal.Header closeButton>
        <Modal.Title> ADD {tab ? `${tab.toUpperCase()}` : 'Client WorkFlow '} Case</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Row>
          <p className="text-danger">{formErrors.message}</p>
          {
            keys.map(key => {
              return (
                labels[key].hide ? null :
                <Col md={4} key={key} className="mb-3">
                  <Form.Group controlId={key}>
                    {labels[key].type === "checkbox" ? (
                      <Form.Check type="switch" 
                      label={labels[key].label} 
                      className='pt-2' 
                      onChange={(e) => handleChange(key, e.target.checked, labels[key].type)}
                      />
                    ) : 
                      labels[key].type === "select" ? (
                        <>
                         <Form.Label>
                          {labels[key].label}
                        </Form.Label>
                        <Form.Control
                          as="select"
                          value={formData[key] || ''}
                          onChange={(e) => handleChange(key, e.target.value, labels[key].type)}
                          isInvalid={!!formErrors[key]}
                        >
                          {labels[key] && labels[key].options && Array.isArray(labels[key].options) ?
                          labels[key]?.options?.map((option, idx) => (
                            <option key={idx} value={option.value}>
                              {option.label}
                            </option>
                          )) : assignees?.map((option, idx) => (
                            <option key={idx} value={option.value}>
                              {option.label ? option.label : "Select..."}
                            </option>
                          ))
                          }
                        </Form.Control>
                        <p className="text-danger">{formErrors[key]}</p>
                        </>
                      ) : (
                      <>
                        <Form.Label>
                          {labels[key].label}
                        </Form.Label>
                        <Form.Control
                          as={labels[key].type === 'textarea' ? 'textarea' : 'input'}
                          rows={labels[key].type === 'textarea' ? 1 : undefined}
                          type={labels[key].type}
                          value={formData[key] || ''}
                          onChange={(e) => handleChange(key, e.target.value, labels[key].type)}
                          isInvalid={!!formErrors[key]}
                        />
                        <p className="text-danger small">{formErrors[key]}</p>
                    </>)
                    }
                  </Form.Group>
                </Col>
              );
            })}
        </Row>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="success" onClick={handleSubmitCase} disabled={Object.keys(formErrors).length > 0}>
          Submit
        </Button>
        <Button variant="secondary" onClick={handleClose}>
          Close
        </Button>
      </Modal.Footer>
    </Modal>
  );
}

export default AddCaseModal