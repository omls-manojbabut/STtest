import { useState, useRef, useEffect } from "react";

const CheckboxDropdownFilter = ({ options, value = [], onFilter }) => {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const toggleValue = (val) => {
    const next = value.includes(val)
      ? value.filter((v) => v !== val)
      : [...value, val];

    onFilter(next);
  };

  const clearAll = (e) => {
    e.stopPropagation();
    onFilter([]);
  };

  return (
    <div ref={dropdownRef} className="filter-select-label">
      <div
        onClick={() => setOpen(!open)}
        className={`filter-select-trigger${value.length > 0 ? " has-value" : ""}`}
      >
        <span>{value.length > 0 ? `${value.length} selected` : "Select..."}</span>
        {value.length > 0 && (
          <button
            className="filter-select-clear"
            onClick={clearAll}
            title="Clear"
            type="button"
          >
            x
          </button>
        )}
      </div>

      {open && (
        <div className="filter-select-menu">
          {Object.entries(options).map(([val, label]) => (
            <label key={val} className="filter-select-option">
              <input
                type="checkbox"
                checked={value.includes(val)}
                onChange={() => toggleValue(val)}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
};

export default CheckboxDropdownFilter;
