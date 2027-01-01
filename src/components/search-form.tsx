"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { api, messageOf, RequestError } from "./api";

type Values = { name: string; handle: string; website: string; location: string; context: string };
const FIELDS: { key: keyof Values; label: string; hint?: string; placeholder?: string; optional: boolean; wide?: boolean }[] = [
  { key: "name", label: "Seller or business name", optional: false, wide: true },
  { key: "handle", label: "Username", hint: "From any social platform", placeholder: "@shopname", optional: true },
  { key: "website", label: "Website or profile link", placeholder: "shopname.com", optional: true },
  { key: "location", label: "City or country", optional: true },
  { key: "context", label: "What they sell", placeholder: "sneakers", optional: true },
];

export function SearchForm({ initial }: { initial: Values }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError(null);
    setFields({});
    try {
      const { searchId } = await api<{ searchId: string }>("/api/v1/searches", { method: "POST", body: { ...data, windowDays: Number(data.windowDays) } });
      router.push(`/searches/${searchId}`);
    } catch (e) {
      setBusy(false);
      setError(messageOf(e));
      if (e instanceof RequestError) {
        setFields(e.fields);
        const first = FIELDS.find((f) => e.fields[f.key]);
        if (first) form.current?.querySelector<HTMLInputElement>(`[name=${first.key}]`)?.focus();
      }
    }
  }

  return (
    <form ref={form} onSubmit={submit} noValidate className="mt-8" data-tour="search-form">
      <div className="grid gap-x-5 gap-y-6 sm:grid-cols-2">
        {FIELDS.map((f) => (
          <div key={f.key} className={f.wide ? "sm:col-span-2" : ""}>
            <label htmlFor={f.key} className="mb-1.5 block font-semibold">
              {f.label} {f.optional && <span className="font-normal text-soft">(optional)</span>}
            </label>
            <input
              id={f.key} name={f.key} defaultValue={initial[f.key]} placeholder={f.placeholder} autoComplete="off" autoCapitalize="none" spellCheck={false}
              required={!f.optional} maxLength={f.key === "website" ? 300 : 80} aria-invalid={Boolean(fields[f.key])}
              aria-describedby={fields[f.key] ? `${f.key}-error` : f.hint ? `${f.key}-hint` : undefined} className="field"
            />
            {fields[f.key] ? <p id={`${f.key}-error`} className="mt-1.5 text-base font-medium text-problem">{fields[f.key]}</p>
              : f.hint && <p id={`${f.key}-hint`} className="mt-1.5 text-base text-soft">{f.hint}</p>}
          </div>
        ))}
        <div>
          <label htmlFor="windowDays" className="mb-1.5 block font-semibold">How far back</label>
          <select id="windowDays" name="windowDays" defaultValue="365" className="field">
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
            <option value="365">Last 12 months</option>
          </select>
        </div>
      </div>
      {error && <p role="alert" className="mt-6 rounded-lg bg-problem-wash px-4 py-3 text-problem">{error}</p>}
      <button className="btn-primary mt-7 min-h-12 w-full text-lg sm:w-auto" disabled={busy}>{busy ? "Starting…" : "Search public posts"}</button>
    </form>
  );
}
