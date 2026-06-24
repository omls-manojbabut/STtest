import { forwardRef, useImperativeHandle, useState } from "react";
import { formattedIST } from "../Utility";

const DateEditor = forwardRef((editorProps, ref)=> {
  const { value, onUpdate, ...rest } = editorProps
  const [date, setDate] = useState(value ? value.split('T')[0] : '')
   
  useImperativeHandle(ref, () => ({
    getValue: () => date
  }));

  const handleChange = (e) => {
    const newValue = e.target.value
    setDate(newValue)
    if(newValue && typeof onUpdate === 'function') onUpdate(formattedIST(newValue)) 
  }

  return (
    <input
      {...rest}
      key='date'
      type="date"
      defaultValue={date}
      onChange={handleChange}
      style={{ width: "100%" }}
    />
  );
})

export default DateEditor