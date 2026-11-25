export function CallHeading({ method, label, nested = false }: { method: string; label?: string; nested?: boolean }) {
  const Heading = nested ? 'h4' : 'h3';

  return (
    <header class="intent-heading intent-call-heading">
      <Heading class="intent-method"><bdi>{method}</bdi></Heading>
      {label && <p class="intent-caption">{label}</p>}
    </header>
  );
}
