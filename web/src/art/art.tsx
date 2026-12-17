import { photoUrl, type ShopDetails } from "../api";

/** Two interlocked hooks from Al Sadu weaving: producer and visitor, each thread turning back to the other. */
export const Logo = ({ className = "size-11" }: { className?: string }) => (
  <svg viewBox="0 0 64 64" aria-hidden className={className}>
    <g transform="translate(32 32) rotate(45) scale(6.1) translate(-3 -3)" fill="none" strokeWidth="1.15">
      <path stroke="#e3a54a" d="M0 4V0H4V2H2" />
      <path stroke="currentColor" d="M6 2V6H2V4H4" />
    </g>
  </svg>
);

/** The name in both scripts. On phones only the reader's language is shown. */
export const Wordmark = () => (
  <span className="flex items-center gap-3 font-display leading-none">
    <span lang="en" className="-me-[0.24em] text-[1.2rem] tracking-[0.24em] rtl:max-sm:hidden">AWDAH</span>
    <span aria-hidden className="h-6 w-px bg-white/30 max-sm:hidden" />
    <span lang="ar" className="relative -top-0.5 text-[1.7rem] text-honey ltr:max-sm:hidden">عودة</span>
  </span>
);

const Art = ({ className = "size-16", children }: { className?: string; children: React.ReactNode }) => (
  <svg viewBox="0 0 64 64" aria-hidden className={className} fill="none" stroke="#3a1a12" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);

const HONEY = "#e3a54a";
const EMBER = "#b8432a";
const WOOL = "#fffaf1";

const DATES = [[17, 27], [27, 25], [37, 25], [47, 27], [22, 38], [32, 37], [42, 38], [27, 50], [37, 50]] as const;

type Subject = ShopDetails["category"] | "product";

const PICTURES: Record<Subject, React.ReactNode> = {
  product: (
    <>
      <path d="M12 26h40v26c0 2.5-1.5 4-4 4H16c-2.5 0-4-1.5-4-4z" fill={WOOL} />
      <path d="M9 18h46v9H9z" fill={HONEY} />
      <path d="M28 18h8v38h-8z" fill={EMBER} />
      <path d="M32 18c-4-9-13-10-13-5 0 4 7 5 13 5zM32 18c4-9 13-10 13-5 0 4-7 5-13 5z" fill={EMBER} />
      <path d="M12 42l4-4 4 4 4-4 4 4M36 42l4-4 4 4 4-4 4 4" stroke={HONEY} />
    </>
  ),
  dates: (
    <>
      <path d="M32 5c-1 5-1 9 0 13M32 13c-6 0-11 2-15 7M32 13c6 0 11 2 15 7M32 16c-2 1-4 2-5 4M32 16c2 1 4 2 5 4" />
      {DATES.map(([x, y], i) => (
        <g key={i}>
          <ellipse cx={x} cy={y} rx="4.8" ry="7" fill={i % 3 === 1 ? HONEY : EMBER} />
          <path d={`M${x - 1.8} ${y - 2.5}c-.4 1.5-.4 3 0 4.5`} stroke={WOOL} strokeWidth="1.3" />
        </g>
      ))}
    </>
  ),
  honey: (
    <>
      <path d="M17 20h30c3 3 4 6 4 10v20c0 4-2 6-6 6H19c-4 0-6-2-6-6V30c0-4 1-7 4-10z" fill={WOOL} />
      <path d="M13 33c6-3 12 3 19 0s13 3 19 0v17c0 4-2 6-6 6H19c-4 0-6-2-6-6z" fill={HONEY} />
      <path d="M16 11h32v9H16z" fill={EMBER} />
      <path d="M32 36.5l6.5 3.7v7.6L32 51.5l-6.5-3.7v-7.6z" fill={WOOL} />
    </>
  ),
  dairy: (
    <>
      <path d="M24 13h16v7c7 4 12 10 12 19 0 11-8 17-20 17s-20-6-20-17c0-9 5-15 12-19z" fill={WOOL} />
      <path d="M13 36c6 4 12-2 19 1s13 2 19-1c3 13-6 20-19 20S10 48 13 36z" fill={HONEY} />
      <path d="M21 8h22v6H21z" fill={EMBER} />
      <path d="M24 20h16" />
    </>
  ),
  crafts: (
    <>
      <path d="M18 27C18 4 46 4 46 27" />
      <path d="M9 27h46l-5 26c-.5 2-2 3-4 3H18c-2 0-3.5-1-4-3z" fill={WOOL} />
      <path d="M10.5 34l5.5 6 5.3-6 5.3 6 5.4-6 5.3 6 5.3-6 5.4 6 5-6-1.5 10H12.3z" fill={EMBER} />
      <path d="M12.5 44h39M14 50h36M9 27h46" />
    </>
  ),
  food: (
    <>
      <path d="M24 7c-3 3 3 5 0 9M32 5c-3 3 3 5 0 9M40 7c-3 3 3 5 0 9" stroke={EMBER} />
      <path d="M12 44c0-12 8-20 20-20s20 8 20 20z" fill={HONEY} />
      <path d="M15 37l5-5 4.5 5 4.5-5 4.5 5 4.5-5 4.5 5 4-5" stroke={WOOL} />
      <circle cx="32" cy="22" r="2.5" fill={EMBER} />
      <path d="M7 44h50c-1 6-5 10-11 10H18c-6 0-10-4-11-10z" fill={WOOL} />
    </>
  ),
  experiences: (
    <>
      <circle cx="46" cy="17" r="7" fill={HONEY} />
      <path d="M4 50c10-3 18-12 28-12s18 9 28 12v6H4z" fill={HONEY} />
      <path d="M9 46c3-11 10-16 15-18l2-6 2 6c6 2 15 7 20 18z" fill={EMBER} />
      <path d="M26 28c-3 6-4 12-4 18h9c0-6-2-12-5-18z" fill={WOOL} />
    </>
  ),
};

/** Scan at the stall, keep the card, order again. */
export const STEPS = [
  <Art key="scan" className="size-16 shrink-0 md:size-20">
    <path d="M8 24l5-14h38l5 14z" fill={EMBER} />
    <path d="M20 10l-3 14M32 10v14M44 10l3 14" stroke={WOOL} />
    <path d="M12 26v30h40V26" fill={WOOL} />
    <path d="M22 31h7v7h-7zM35 31h7v7h-7zM22 44h7v7h-7z" fill={HONEY} />
    <path d="M35 44h3v3M42 44v7h-7" />
  </Art>,
  <Art key="card" className="size-16 shrink-0 md:size-20">
    <rect x="17" y="5" width="30" height="54" rx="5" fill={WOOL} />
    <rect x="9" y="20" width="46" height="27" rx="4" fill={EMBER} />
    <path d="M9 40l5.7-5 5.8 5 5.7-5 5.8 5 5.7-5 5.8 5 5.7-5 5.8 5v3c0 2.5-1.5 4-4 4H13c-2.5 0-4-1.5-4-4z" fill={HONEY} />
    <path d="M16 27h15" stroke={WOOL} />
  </Art>,
  <Art key="again" className="size-16 shrink-0 md:size-20">
    <path d="M14 24l18-8 18 8v22l-18 9-18-9z" fill={HONEY} />
    <path d="M14 24l18 8 18-8M32 32v23" />
    <path d="M23 20l18 8v7" stroke={EMBER} strokeWidth="3" />
    <path d="M10 14C20 4 44 4 54 14M54 6v8h-8" stroke={EMBER} />
  </Art>,
];

/** Coffee pot and cup, for a list with nothing in it yet. */
export const Coffee = ({ className }: { className?: string }) => (
  <Art className={className}>
    <path d="M25 17c-6 8-1 12-6 21-3 6-2 13 2 17h20c4-4 5-11 2-17-5-9 0-13-6-21z" fill={HONEY} />
    <path d="M24 17c1-5 4-7 7-8 3 1 6 3 7 8zM31 9V5" fill={EMBER} />
    <path d="M22 28C16 27 13 22 7 23c4 2 5 11 12 14" fill={HONEY} />
    <path d="M41 24c10-3 13 4 10 10-2 4-5 5-8 5" />
    <path d="M18 43l3.5 4 3.5-4 3.5 4 3.5-4 3.5 4 3.5-4 3.5 4 1.5-3" stroke={EMBER} />
    <path d="M49 48h10c0 5-2 8-5 8s-5-3-5-8z" fill={WOOL} />
  </Art>
);

/** A photo, or a drawing on a dune when there is none. */
export function Cover({ photo, of, className }: { photo?: number | null; of: Subject; className: string }) {
  if (photo) return <img src={photoUrl(photo)} alt="" loading="lazy" className={`w-full object-cover ${className}`} />;
  return (
    <div className={`relative grid w-full place-items-center overflow-hidden bg-[#f6e3c5] ${className}`}>
      <svg viewBox="0 0 400 160" preserveAspectRatio="none" aria-hidden className="absolute inset-0 size-full">
        <path fill="#efcf9f" d="M0 92c70 4 110-36 190-34 90 2 120 44 210 30v72H0z" />
        <path fill="#e5b87f" d="M0 128c90-30 160 8 240-6 60-10 110-28 160-18v56H0z" />
      </svg>
      <Art className="relative h-3/5 max-h-36">{PICTURES[of]}</Art>
    </div>
  );
}
