import { useState } from "react";

function ExportDropdown({ handleExportOpen, handleExportClosed, selectedCases }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="dropdown ms-auto">
      <button
        className="btn btn-secondary dropdown-toggle d-flex align-items-center"
        type="button"
        onClick={() => setOpen(!open)}
      >
        Export  <i className={`ms-2 ${open ? 'w3-icon w3-up' : 'w3-icon w3-down'}`}></i>
      </button>

      <ul className={`dropdown-menu dropdown-menu-end ${open ? "show" : ""}`}>
        <li>
          <button className="dropdown-item" onClick={handleExportOpen}>
            Export Open Cases {selectedCases.length ? `(${selectedCases.length})` : ""}
          </button>
        </li>
        <li>
          <button className="dropdown-item" onClick={handleExportClosed}>
            Export Closed Cases
          </button>
        </li>
      </ul>
    </div>
  );
}

export default ExportDropdown;
