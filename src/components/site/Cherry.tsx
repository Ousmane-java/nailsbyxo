/** Petite cerise, signature visuelle de la marque. */
export default function Cherry({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <path d="M34 6c-2 10-8 18-16 26M34 6c3 9 9 17 14 22" fill="none" stroke="#5b6b2f" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M34 6c6-4 14-3 18 2-6 2-12 2-18-2z" fill="#6f8a3a" />
      <circle cx="18" cy="42" r="13" fill="#b0162e" />
      <circle cx="47" cy="38" r="12" fill="#7b0f1f" />
      <circle cx="13" cy="37" r="3.2" fill="#fff" opacity=".55" />
      <circle cx="43" cy="33" r="2.8" fill="#fff" opacity=".45" />
    </svg>
  );
}
