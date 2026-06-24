import { Modal, Button, Row, Col, Form } from 'react-bootstrap';
import { useGlobalData } from '../services/GlobalContext';
import { getDaysOpen } from '../Utility';
import { useMemo } from 'react';

const CaseModal = ({ show, onClose, keys ,setFormData,formData, onSubmit}) => {

  const { currentClientId, hasBookInFeature, hasTriageFeature } = useGlobalData();

  const keysToExclude = useMemo(() => ['triageStatus', 'id', 'casesOpen', 'caseStatus'],[])
  const handleClose = () => {
    setFormData({project_id: currentClientId, caseStatus: hasBookInFeature & hasTriageFeature ? 'Review' : 'Triage' })
    onClose()
  }
  const handleChange = (e, key) => {
    setFormData(prev => ({ ...prev, [key.dataField]: e.target.value }));

    if(key.dataField === 'ird_frd'){
      const daysOpen = getDaysOpen(formData)
      setFormData(prev => ({ ...prev, casesOpen: daysOpen }));
    }
  };
 

  return (
    <Modal show={show} onHide={handleClose} size="xl" backdrop="static">
      <Modal.Header closeButton>
        <Modal.Title>Add Case</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Row>
          {keys?.map(key => {
            if (keysToExclude.includes(key.dataField)) return null;

            const value = formData[key.dataField] || '';
            let inputElement;
            switch (key.editor.type) {
              case 'textarea':
                inputElement = (
                  <Form.Control
                    as="textarea"
                    rows={3}
                    placeholder={`Enter ${key.text}`}
                    value={value}
                    onChange={(e) => handleChange(e,key)}
                  />
                );
                break;
              case 'select':
                inputElement = (
                  <Form.Select
                    value={value}
                    onChange={(e) => handleChange(e,key)}
                  >
                    {key.editor.options?.map(option => (
                      <option key={option.value} value={option.value}>
                        {option.label ? option.label : 'Select...'}
                      </option>
                    ))}
                  </Form.Select>
                );
                break;
              case 'date':
                inputElement = (
                  <Form.Control
                    type="date"
                    value={value}
                    onChange={(e) => handleChange(e,key)}
                  />
                );
                break;
              default:
                inputElement = (
                  <Form.Control
                    type="text"
                    placeholder={`Enter ${key.text}`}
                    value={value}
                    onChange={(e) => handleChange(e,key)}
                  />
                );
            }

          return (
              <Col md={4} key={key.dataField} className="mb-3">
                <Form.Group controlId={key.dataField}>
                  <Form.Label>{key.text}</Form.Label>
                  {inputElement}
                </Form.Group>
              </Col>
            );
          })}
        </Row>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={handleClose}>
          Close
        </Button>
        <Button variant="success" onClick={onSubmit}>
          Add
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default CaseModal;