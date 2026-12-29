// Outline icons (24px grid), the same drawings as the original page.
import React from "react";
const P: Record<string, React.ReactNode> = {
  home: <path d="M4 10.5 12 4l8 6.5V20h-5v-6H9v6H4z" />, directory: <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />,
  dashboard: <path d="M4 20h16M7 16.5V11M12 16.5V6M17 16.5V9" />, admin: <path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />,
  new: <path d="M12 5v14M5 12h14" />, role: <><circle cx="12" cy="8.5" r="3.5" /><path d="M5 20a7 7 0 0 1 14 0" /></>,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></>, lock: <><rect x="5" y="10.5" width="14" height="9.5" rx="2" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></>,
  users: <><circle cx="9" cy="8.5" r="3.2" /><path d="M3.5 19a5.5 5.5 0 0 1 11 0M15.5 5.6a3.2 3.2 0 0 1 0 6M17 13.6a5.5 5.5 0 0 1 3.5 5.4" /></>,
};
export function Ico({ k, s = 22 }: { k: string; s?: number }) {
  return <svg viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[k]}</svg>;
}
export const Factory = ({ s = 22 }: { s?: number }) => (
  <svg viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" aria-hidden="true"><path d="M3 21V10l6 4v-4l6 4V3h4l2 18zM7 18h2M12 18h2M17 18h1" /></svg>
);
export const ThemeIco = () => (
  <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden="true"><circle cx="12" cy="12" r="8.25" /><path d="M12 3.75a8.25 8.25 0 0 0 0 16.5z" fill="currentColor" stroke="none" /></svg>
);
