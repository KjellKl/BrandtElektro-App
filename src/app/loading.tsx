export default function Laden() {
  return (
    <div role="status" className="animate-pulse">
      <span className="sr-only">Wird geladen</span>
      <div className="mb-8 h-12 w-56 rounded-feld bg-stein-dunkel" />
      <div className="karte h-96" />
    </div>
  );
}
