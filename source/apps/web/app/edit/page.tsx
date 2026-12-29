"use client";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Denied, NotFound } from "@/components/bits";
import { ProfileForm } from "@/components/profile-form";
import { useApp } from "@/lib/store";

function Edit() {
  const a = useApp(), id = useSearchParams().get("id") || "", p = a.items.find(x => x.id == id);
  if (!a.canWrite) return <Denied />;
  if (!p) return <NotFound />;
  return <ProfileForm key={p.id} dkey={"edit-" + p.id} orig={p} />;
}
export default function Page() { return <Suspense fallback={<p>…</p>}><Edit /></Suspense>; }
