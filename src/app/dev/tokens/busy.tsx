export function Busy({ label }: { label: string }) {
  return (
    <span role="status" className="block h-joint overflow-hidden bg-line">
      <span className="block w-1/3 animate-busy border-t-2 border-busy" />
      <span className="sr-only">{label}</span>
    </span>
  );
}
