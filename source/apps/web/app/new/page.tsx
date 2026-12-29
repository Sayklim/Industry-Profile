"use client";
import { Denied } from "@/components/bits";
import { ProfileForm } from "@/components/profile-form";
import { useApp } from "@/lib/store";
export default function New() { const a = useApp(); return a.canWrite ? <ProfileForm dkey="new" /> : <Denied />; }
