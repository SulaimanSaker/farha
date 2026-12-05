import type { ComponentProps, ReactNode } from 'react';

const CONTROL = 'border-plum w-full border-2 bg-white px-4 font-normal aria-invalid:border-4';

/** The attributes that tie a control to its label and to what was wrong with it. */
export const describe = (name: string, error: string | undefined) => ({
  id: name,
  name,
  required: true,
  'aria-invalid': error ? true : undefined,
  'aria-describedby': error ? `${name}-error` : undefined,
});

export function Field({
  name,
  label,
  error,
  children,
}: {
  name: string;
  label: string;
  error: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={name} className="font-bold">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${name}-error`} className="bg-coral rounded-2xl px-4 py-2 font-medium">
          {error}
        </p>
      )}
    </div>
  );
}

// Names and addresses of a demo should not be real, so the browser is asked not to fill
// them in.
export function TextInput(props: ComponentProps<'input'>) {
  return <input autoComplete="off" className={`${CONTROL} min-h-11 rounded-full`} {...props} />;
}

export function TextArea(props: ComponentProps<'textarea'>) {
  return (
    <textarea autoComplete="off" rows={3} className={`${CONTROL} rounded-2xl p-4`} {...props} />
  );
}

export function Select(props: ComponentProps<'select'>) {
  return <select autoComplete="off" className={`${CONTROL} min-h-11 rounded-full`} {...props} />;
}
