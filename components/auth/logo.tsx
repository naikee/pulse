export function PulseLogo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle cx="16" cy="16" r="14" className="fill-primary" />
      <circle cx="16" cy="16" r="7.5" className="fill-background" opacity="0.9" />
      <circle cx="16" cy="16" r="3" className="fill-primary" />
    </svg>
  );
}

export function BrandName({ className = "text-xl font-bold" }: { className?: string }) {
  return <span className={className}>Pulse</span>;
}
