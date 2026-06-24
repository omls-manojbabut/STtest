import React, { useState } from 'react';
import { Modal, Button } from 'react-bootstrap';

const ImportModal = (props) => {
 const {show, onClose, title, onFileChange } = props;
 const [file, setFile] = useState(null); 
  const [error, setError] = useState('');
  const [warnMessage, setWarnMessage] = useState('');

  const handleConfirm = async () => {
      if (!file) {
        setError('Please select a file.');
        return;
      }
      setError('');
      setWarnMessage('Cases allocation is in progress. Please wait...');
      await onFileChange(file);
      handleClose()
      setWarnMessage('');
  };

  const handleClose =() => {
    setError('');
    setFile(null)
    onClose();
  }

  const handleFileChange = (e) => {
    const file = e.target.files[0]
    if(!file) return;
    setFile(file)
    setError('')
  }
  
  return (
      <Modal show={show} onHide={handleClose} backdrop="static">
        <Modal.Header closeButton>
          <Modal.Title>{title  === 'non-xml' ? 'Fetch Emails and Assign' : title}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
           {error && (
            <div className="alert alert-danger" role="alert">
              {error}
            </div>
          )}
          <div className="mb-3">
            <label htmlFor="excelFile" className="form-label">{title}</label>
            <input
              type="file"
              className="form-control"
              id="excelFile"
              accept=".xlsx, .xls, .csv"
              onChange={handleFileChange}
            />
          </div>
          {warnMessage && (
            <div className="alert alert-info" role="alert">
              {warnMessage}
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={handleClose} disabled={error || warnMessage}>
            Close
          </Button>
          <Button variant="primary" onClick={handleConfirm} disabled={error || warnMessage}>
            Confirm
          </Button>
        </Modal.Footer>
      </Modal>
  );
};

export default ImportModal;
