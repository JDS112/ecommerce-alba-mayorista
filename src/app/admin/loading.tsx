/** Shown the moment a panel link is tapped, while the page's data loads: the shape of a page (title, then a panel), never a spinner. */
export default function Cargando() {
  const bar = "rounded-md bg-dia motion-safe:animate-pulse";
  return (
    <div role="status" aria-label="Cargando" className="cargando space-y-6">
      <div className="space-y-2">
        <div className={`${bar} h-8 w-52`} />
        <div className={`${bar} h-4 w-72 max-w-full`} />
      </div>
      <div className="flex gap-2">
        <div className={`${bar} h-8 w-24`} />
        <div className={`${bar} h-8 w-28`} />
        <div className={`${bar} h-8 w-20`} />
      </div>
      <div className="space-y-4 rounded-2xl bg-white p-5 md:p-6">
        {[72, 56, 64, 48, 60].map((w, i) => (
          <div key={i} className="flex items-center gap-4">
            <div className={`${bar} h-10 w-10 shrink-0`} />
            <div className={`${bar} h-4`} style={{ width: `${w}%` }} />
          </div>
        ))}
      </div>
    </div>
  );
}
