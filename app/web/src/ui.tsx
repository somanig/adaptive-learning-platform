import { useState } from 'react';

export function Card(props: { title?: string; subtitle?: string; children: React.ReactNode }): JSX.Element {
  return (
    <section className="card">
      {props.title ? <h2>{props.title}</h2> : null}
      {props.subtitle ? <p className="muted">{props.subtitle}</p> : null}
      {props.children}
    </section>
  );
}

export function Alert(props: { tone?: 'info' | 'good' | 'warn' | 'bad'; children: React.ReactNode }): JSX.Element {
  return (
    <p className={`alert alert-${props.tone ?? 'info'}`} role="status">
      {props.children}
    </p>
  );
}

export function Button(props: {
  children: React.ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit';
  tone?: 'primary' | 'quiet' | 'danger';
  disabled?: boolean;
}): JSX.Element {
  return (
    <button
      type={props.type ?? 'button'}
      className={`button button-${props.tone ?? 'primary'}`}
      onClick={props.onClick}
      disabled={props.disabled}
    >
      {props.children}
    </button>
  );
}

export function Field(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  hint?: string;
  id?: string;
}): JSX.Element {
  const id = props.id ?? `field-${props.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <p className="field">
      <label htmlFor={id}>{props.label}</label>
      <input
        id={id}
        type={props.type ?? 'text'}
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
        aria-describedby={props.hint ? `${id}-hint` : undefined}
        autoComplete="off"
      />
      {props.hint ? (
        <span id={`${id}-hint`} className="hint">
          {props.hint}
        </span>
      ) : null}
    </p>
  );
}

/** Two-step confirm so withdrawing consent or deleting an account is deliberate. */
export function ConfirmButton(props: {
  label: string;
  confirmLabel: string;
  onConfirm: () => void;
  tone?: 'primary' | 'danger';
}): JSX.Element {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <Button tone={props.tone ?? 'primary'} onClick={() => setAsking(true)}>
        {props.label}
      </Button>
    );
  }
  return (
    <span className="confirm-row">
      <Button
        tone={props.tone ?? 'primary'}
        onClick={() => {
          setAsking(false);
          props.onConfirm();
        }}
      >
        {props.confirmLabel}
      </Button>
      <Button tone="quiet" onClick={() => setAsking(false)}>
        Cancel
      </Button>
    </span>
  );
}

export function Loading(props: { what: string }): JSX.Element {
  return <p className="muted">Loading {props.what}…</p>;
}
