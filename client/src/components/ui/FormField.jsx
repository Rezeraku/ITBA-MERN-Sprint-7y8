function FormField({ id, label, error, ...inputProps }) {
  return (
    <div className="form-field form-field--float">
      <div className="form-field__control">
        <input
          id={id}
          name={id}
          placeholder=" "
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          {...inputProps}
        />
        <label htmlFor={id}>{label}</label>
      </div>
      <p id={`${id}-error`} className="form-field__error" role="alert">
        {error}
      </p>
    </div>
  );
}

export default FormField;
