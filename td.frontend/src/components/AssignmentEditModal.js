import React from 'react'
import { Button, Form, Modal } from 'react-bootstrap'

const AssignmentEditModal = ({ show, onClose, assignees,onSubmit }) => {
  const [assignee, setAssignee] = React.useState('');
  const [updating, setUpdating] = React.useState(false);

  const handleUpdateAssignee = async() => {
    setUpdating(true);
    await onSubmit(assignee); 
    setAssignee('');
    setUpdating(false);
  }
  
  return (
    <Modal show={show} onHide={onClose} backdrop="static">
      <Modal.Header closeButton>
        <Modal.Title>Re-Assign</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <>
          <Form.Label>
            Select Assignee
          </Form.Label>
          <Form.Control
            as="select"
            value={assignee || ''}
            onChange={(e) => setAssignee(e.target.value)}
          >
            {
              assignees?.map((option, idx) => (
                <option key={idx} value={option.value}>
                  {option.label ? option.label : "Select..."}
                </option>
              ))
            }
          </Form.Control>
          {updating && (
            <div className="alert alert-info mt-1" role="alert">
              Updating...
            </div>
          )}
        </>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" type="submit" onClick={handleUpdateAssignee}>
          Update
        </Button>
      </Modal.Footer>
    </Modal>
  )
}

export default AssignmentEditModal