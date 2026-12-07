// Layout pieces the profile form's sections share.

import { useId, useState } from "react";

export function Section({
  title,
  children,
  action,
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section className="space-y-4 rounded-lg border border-line bg-surface p-5">
      <div className="flex items-center justify-between gap-2 border-b border-foreground/10 pb-2">
        <h2 className="text-lg font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** `what` is the section it opens, so a screen reader can tell the three apart. */
export function EditButton({ onClick, what }: { onClick: () => void; what: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`تعديل ${what}`}
      className="rounded-md border border-foreground/20 px-3 py-1 text-sm hover:bg-foreground/5 pointer-coarse:min-h-11"
    >
      تعديل
    </button>
  );
}

export function ReadOnlyView({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-3 rounded-md border border-foreground/15 bg-foreground/5 p-4">
      {children}
    </div>
  );
}

export function Locked({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <span className="mb-1 block text-sm font-medium text-foreground/65">
        {label}
      </span>
      <div className="rounded-md border border-dashed border-foreground/20 bg-foreground/5 px-3 py-2 text-foreground/80">
        {children}
      </div>
    </div>
  );
}

export function LockableField({
  label,
  value,
  onChange,
  type = "text",
  dir,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  dir?: "ltr" | "rtl" | "auto";
}) {
  const [editing, setEditing] = useState(false);
  const id = useId();
  return (
    <div>
      <label htmlFor={editing ? id : undefined} className="mb-1.5 block text-base font-medium">
        {label}
      </label>
      {editing ? (
        <input
          id={id}
          type={type}
          dir={dir}
          required
          autoFocus
          className="input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <div className="flex items-stretch gap-2">
          <div
            className="flex min-w-0 flex-1 items-center rounded-md border border-foreground/15 bg-foreground/5 px-3 py-2.5 text-foreground/85 [overflow-wrap:anywhere]"
            dir={dir}
          >
            {value || (
              <span className="text-muted">غير محدد</span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setEditing(true)}
            aria-label={`تعديل ${label}`}
            className="rounded-md border border-foreground/20 px-3 text-sm hover:bg-foreground/5"
          >
            تعديل
          </button>
        </div>
      )}
    </div>
  );
}
