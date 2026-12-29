"use client";
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

type Content = (close: () => void) => React.ReactNode;
const D = createContext<(c: Content) => void>(() => {});
export const useDialog = () => useContext(D);

/** One modal <dialog> for the whole app (confirmations, the roles list, temporary passwords). */
export function DialogHost({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null), [c, setC] = useState<Content | null>(null);
  const close = useCallback(() => { ref.current?.close(); setC(null); }, []);
  useEffect(() => { if (c && ref.current && !ref.current.open) ref.current.showModal?.(); }, [c]);
  return <D.Provider value={x => setC(() => x)}>{children}<dialog ref={ref} id="dlg" onClose={() => setC(null)}>{c ? c(close) : null}</dialog></D.Provider>;
}

export function Confirm({ q, name, label, act, close, cancel }: { q: string; name: string; label: string; act: () => Promise<void>; close: () => void; cancel: string }) {
  const [busy, setBusy] = useState(false);
  return <><p>{q}</p><h3>{name}</h3><div className="row"><button type="button" onClick={close}>{cancel}</button>
    <button type="button" className="danger" disabled={busy} onClick={async () => { setBusy(true); try { await act(); } finally { close(); } }}>{label}</button></div></>;
}
