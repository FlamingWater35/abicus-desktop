import { tapeStore } from "@/lib/stores";
import { useTape } from "@/hooks/useStores";

interface TapeProps {
  onCopy(text: string): void;
}

function formatTime(at: number): string {
  return new Date(at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

/**
 * Optional history panel ("tape").
 *
 * Shown when the user enables it in settings; in `expand` mode it also absorbs
 * the horizontal space freed by a wider window, which is why it complements
 * that resize behaviour.
 */
export function Tape({ onCopy }: TapeProps) {
  const entries = useTape();
  const reversed = [...entries].reverse();

  return (
    <aside className="tape" aria-label="Result history">
      <div className="tape__header">
        <span className="tape__title">Tape</span>
        <span className="tape__count">{entries.length}</span>
        <button
          type="button"
          className="tape__action"
          onClick={() => tapeStore.clear()}
          disabled={entries.length === 0}
          title="Clear the tape"
        >
          Clear
        </button>
      </div>

      <div className="tape__list" role="list">
        {reversed.length === 0 && <p className="tape__empty">Evaluated results land here.</p>}

        {reversed.map(entry => (
          <div className="tape__row" role="listitem" key={entry.id}>
            <button
              type="button"
              className="tape__entry"
              onClick={() => onCopy(entry.result)}
              title={`Copy ${entry.result}`}
            >
              <span className="tape__expression">{entry.expression || "—"}</span>
              <span className="tape__result">{entry.result}</span>
            </button>
            <span className="tape__time">{formatTime(entry.at)}</span>
            <button
              type="button"
              className="tape__remove"
              onClick={() => tapeStore.remove(entry.id)}
              title="Remove entry"
              aria-label={`Remove ${entry.result}`}
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </aside>
  );
}
