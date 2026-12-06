import { cloneElement, isValidElement, useId } from "react";

// Label + control + error, shared by the signup and profile forms.
//
// `required` only draws the red asterisk; the control itself still carries
// the native `required` attribute, which is what screen readers announce,
// so the asterisk is aria-hidden rather than read out twice.

/** A choice drawn as a full-width card: easy to hit with a thumb, and the
 *  picked one stands out. Put it on the <label> wrapping a radio or checkbox. */
export const OPTION_CARD =
  "flex cursor-pointer items-start gap-3 rounded-lg border border-line bg-surface p-3 transition-colors " +
  "hover:border-foreground/40 has-[:checked]:border-foreground has-[:checked]:bg-foreground/5";

/** The radio or checkbox inside an OPTION_CARD. */
export const OPTION_INPUT = "mt-0.5 h-5 w-5 shrink-0 accent-foreground";

/** An OPTION_CARD that can't be picked with the current answers: greyed with
 *  a tint and muted text (not opacity, which would also fade the reason under
 *  it, the one line the person needs to read: OptionDisabledReason). */
export const OPTION_CARD_DISABLED =
  "flex cursor-not-allowed items-start gap-3 rounded-lg border border-dashed border-line bg-foreground/5 p-3 text-muted";

/** Why an option is greyed out, in the warning colour, under its text. */
export function OptionDisabledReason({ reason }: { reason: string }) {
  return <span className="mt-1 block text-sm font-medium text-warn">{reason}</span>;
}

const NATIVE_CONTROLS = new Set(["input", "textarea", "select"]);

/** Label, control and error. Around a native input, textarea or select the
 *  label is tied to it (a generated id when the caller gives none) and the
 *  error is linked to it and marks it invalid. Around anything else (a
 *  picker, a group of radios) the label names a group instead, since a
 *  `<label for>` would point at nothing. */
export function Field({
  label,
  htmlFor,
  required,
  error,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  required?: boolean | undefined;
  error?: string | undefined;
  /** Guidance that stays visible while typing, unlike a placeholder. */
  hint?: string | undefined;
  children: React.ReactNode;
}) {
  const uid = useId();
  const errorId = `${uid}-error`;
  const hintId = `${uid}-hint`;
  const labelText = (
    <>
      {label}
      {required && <RequiredMark />}
    </>
  );
  const errorText = error && (
    <p id={errorId} className="mt-1 text-sm text-danger">
      {error}
    </p>
  );
  const hintText = hint && (
    <p id={hintId} className="-mt-1 mb-1.5 text-sm text-muted">
      {hint}
    </p>
  );
  const labelClass = "mb-1.5 block text-base font-medium";

  if (isValidElement<Record<string, unknown>>(children) && typeof children.type === "string" && NATIVE_CONTROLS.has(children.type)) {
    const id = htmlFor ?? (typeof children.props.id === "string" ? children.props.id : uid);
    const own = typeof children.props["aria-describedby"] === "string" ? children.props["aria-describedby"] : undefined;
    const described = [own, hint ? hintId : undefined, error ? errorId : undefined].filter(Boolean).join(" ");
    const control = cloneElement(children, {
      id,
      ...(error ? { "aria-invalid": true } : {}),
      ...(described ? { "aria-describedby": described } : {}),
    });
    return (
      <div>
        <label htmlFor={id} className={labelClass}>
          {labelText}
        </label>
        {hintText}
        {control}
        {errorText}
      </div>
    );
  }

  return (
    <div role="group" aria-labelledby={`${uid}-label`} aria-describedby={[hint ? hintId : undefined, error ? errorId : undefined].filter(Boolean).join(" ") || undefined}>
      <span id={`${uid}-label`} className={labelClass}>
        {labelText}
      </span>
      {hintText}
      {children}
      {errorText}
    </div>
  );
}

export function RequiredMark() {
  return (
    <span aria-hidden="true" className="ms-1 text-danger">
      *
    </span>
  );
}

/** Shown on the card as a badge; also what lets an admin feature the
 *  doctor in the dashboard's new-graduates section. */
export function SeekingWorkCheckbox({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className={OPTION_CARD}>
      <input
        type="checkbox"
        className={OPTION_INPUT}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>
        أبحث عن فرصة عمل
        <span className="block text-sm text-muted">
          تظهر عبارة &quot;يبحث عن فرصة عمل&quot; على بطاقتك، ويمكنك إلغاؤها في أي وقت من ملفك.
        </span>
      </span>
    </label>
  );
}

/** Independent of SeekingWorkCheckbox: a retired doctor may still want locum
 *  work. Either one on its own makes the workplace optional. */
export function RetiredCheckbox({
  checked,
  onChange,
  disabledReason,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  /** Greys the option out and says why (lib/careerStage.ts RESIDENT_NOT_RETIRED). */
  disabledReason?: string | undefined;
}) {
  return (
    <label className={disabledReason ? OPTION_CARD_DISABLED : OPTION_CARD}>
      <input
        type="checkbox"
        className={OPTION_INPUT}
        checked={checked}
        disabled={Boolean(disabledReason)}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>
        أنا طبيب متقاعد
        <span className="block text-sm text-muted">
          تظهر عبارة &quot;طبيب متقاعد&quot; على بطاقتك، ولا يُطلب منك إدخال مكان عمل.
          يمكنك إلغاؤها في أي وقت من ملفك.
        </span>
        {disabledReason && <OptionDisabledReason reason={disabledReason} />}
      </span>
    </label>
  );
}
