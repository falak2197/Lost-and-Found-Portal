import { forwardRef } from "react";

const FormInput = forwardRef(function FormInput(
  {
    id,
    name,
    label,
    required = false,
    type = "text",
    value,
    onChange,
    placeholder = "",
    options = [],
    defaultOptionLabel = "Select Option",
    rows = 4,
    autoComplete,
    wrapperClassName = "form-group",
  },
  ref
) {
  return (
    <div className={wrapperClassName}>
      {label && (
        <label htmlFor={id}>
          {label}
          {required && wrapperClassName === "form-group" && <span> *</span>}
        </label>
      )}

      {type === "select" ? (
        <select
          ref={ref}
          id={id}
          name={name || id}
          value={value}
          onChange={onChange}
          required={required}
        >
          <option value="">{defaultOptionLabel}</option>
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      ) : type === "textarea" ? (
        <textarea
          ref={ref}
          id={id}
          name={name || id}
          rows={rows}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          required={required}
        />
      ) : (
        <input
          ref={ref}
          autoComplete={autoComplete}
          type={type}
          id={id}
          name={name || id}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          required={required}
        />
      )}
    </div>
  );
});

export default FormInput;
