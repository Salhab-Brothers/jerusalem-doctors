/** The accessible name of the "more specialties" chip. A screen-reader or voice-control user says what
 *  they see on the button ("+3", "أقل"), so the name has to contain that text (WCAG 2.5.3). */
export function chipsToggleLabel(expanded: boolean, hidden: number): string {
  return expanded ? "أقل: عرض تخصصات أقل" : `عرض كل التخصصات (+${hidden})`;
}
