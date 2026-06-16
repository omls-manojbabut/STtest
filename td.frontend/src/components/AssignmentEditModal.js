import React from 'react'
import { Button, Form, Modal } from 'react-bootstrap'

const AssignmentEditModal = ({ show, onClose, getAssignies,onSubmit }) => {
  const [assignee, setAssignee] = React.useState('');
  
  return (
    <Modal show={show} onHide={onClose} >
      <Modal.Header closeButton>
        <Modal.Title>Re-Assign</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <>
          <Form.Label>
            Select Assigniee
          </Form.Label>
          <Form.Control
            as="select"
            value={assignee || ''}
            onChange={(e) => setAssignee(e.target.value)}
          >
            {
            getAssignies().map((option, idx) => (
                <option key={idx} value={option.value}>
                  {option.label ? option.label : "Select..."}
                </option>
              ))
            }
          </Form.Control>
        </>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" type="submit" onClick={() => {onSubmit(assignee); setAssignee('')}}>
          Update
        </Button>
      </Modal.Footer>
    </Modal>
  )
}

export default AssignmentEditModal