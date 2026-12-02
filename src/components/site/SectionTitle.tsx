export default function SectionTitle({
  eyebrow,
  title,
  script,
  className = "",
  light = false,
}: {
  eyebrow: string;
  title: string;
  script?: string;
  className?: string;
  light?: boolean;
}) {
  return (
    <div className={className}>
      <div data-reveal="fade" className={`eyebrow mb-4 ${light ? "text-blush" : "text-cherry"}`}>
        {eyebrow}
      </div>
      <h2 data-reveal="up" className={`font-display text-4xl leading-[1.02] sm:text-6xl ${light ? "text-ivory" : "text-ink"}`}>
        {title}
        {script && (
          <span className={`font-signature ml-3 inline-block -rotate-3 text-5xl sm:text-7xl ${light ? "text-blush" : "text-bordeaux"}`}>
            {script}
          </span>
        )}
      </h2>
    </div>
  );
}
