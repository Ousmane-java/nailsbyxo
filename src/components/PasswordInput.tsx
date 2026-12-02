"use client";

import { useState } from "react";
import { useLang } from "@/lib/useLang";

/** Champ mot de passe avec un œil pour afficher / masquer. Contrôlé (value + onChange) ou libre (name). */
export default function PasswordInput({
  name,
  value,
  onChange,
  autoComplete = "current-password",
  minLength,
  required,
  className = "",
}: {
  name?: string;
  value?: string;
  onChange?: (v: string) => void;
  autoComplete?: string;
  minLength?: number;
  required?: boolean;
  className?: string;
}) {
  const [show, setShow] = useState(false);
  const { t } = useLang();
  return (
    <div className="relative">
      <input
        name={name}
        type={show ? "text" : "password"}
        value={value}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
        autoComplete={autoComplete}
        minLength={minLength}
        required={required}
        className={`field pr-12 ${className}`}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-soft transition-colors hover:text-bordeaux"
        aria-label={show ? t("Masquer le mot de passe", "Hide password") : t("Afficher le mot de passe", "Show password")}
        aria-pressed={show}
      >
        {show ? (
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M3 3l18 18" />
            <path d="M10.6 5.1A9.8 9.8 0 0 1 12 5c5.5 0 9 5.5 9 7 0 .7-.8 2.2-2.3 3.7M6.6 6.6C4.4 8 3 10.6 3 12c0 1.5 3.5 7 9 7 1.8 0 3.4-.6 4.8-1.4" />
            <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M3 12c0-1.5 3.5-7 9-7s9 5.5 9 7-3.5 7-9 7-9-5.5-9-7z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        )}
      </button>
    </div>
  );
}
