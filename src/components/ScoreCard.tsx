import { scoreBand } from "@/lib/format";

const BAND_STYLES = {
  good: { ring: "border-green-600", text: "text-green-800", label: "Good" },
  average: { ring: "border-amber-500", text: "text-amber-800", label: "Needs improvement" },
  poor: { ring: "border-red-600", text: "text-red-800", label: "Poor" },
  na: { ring: "border-gray-300", text: "text-gray-600", label: "Not available" },
} as const;

/** One category score. Colour is always paired with a text label. */
export function ScoreCard({ label, score }: { label: string; score: number | undefined }) {
  const band = scoreBand(score);
  const st = BAND_STYLES[band];
  return (
    <div className="flex flex-col items-center rounded-xl border border-gray-200 bg-white p-4 text-center">
      <div
        className={`grid h-20 w-20 place-items-center rounded-full border-[6px] ${st.ring}`}
        aria-hidden={score === undefined}
      >
        <span className={`text-2xl font-bold ${st.text}`}>{score ?? "—"}</span>
      </div>
      <p className="mt-3 font-semibold text-gray-900">{label}</p>
      <p className={`text-sm ${st.text}`}>
        {score === undefined ? "Not available" : `${score}/100 · ${st.label}`}
      </p>
    </div>
  );
}
