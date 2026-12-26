import { C, type State } from "./model";
import { fmt, weekdays } from "./activities";
import { ChevronLeft, ChevronRight, Flame } from "lucide-react";
export function Calendar({
  s,
  day,
  now,
  select,
  week = false,
}: {
  s: State;
  day: string;
  now: string;
  select: (d: string) => void;
  week?: boolean;
}) {
  const start = week ? C.week(now) : day.slice(0, 8) + "01";
  const shift = (n: number) => {
    const d = C.date(start);
    d.setMonth(d.getMonth() + n);
    return C.key(d);
  };
  const n = week ? 7 : C.date(C.add(shift(1), -1)).getDate(),
    offset = week ? 0 : (C.date(start).getDay() + 6) % 7;
  const pct = week ? C.stats(s, start, now).pct : 0,
    count = week ? C.streak(s, now) : 0;
  return (
    <section className="card calendar">
      {week ? (
        <header>
          <h2>Esta semana</h2>
          <b>{pct}%</b>
        </header>
      ) : (
        <header>
          <button aria-label="Mês anterior" onClick={() => select(shift(-1))}>
            <ChevronLeft />
          </button>
          <strong>{fmt(day, { month: "long", year: "numeric" })}</strong>
          <button
            aria-label="Mês seguinte"
            disabled={shift(1) > now}
            onClick={() => select(shift(1))}
          >
            <ChevronRight />
          </button>
        </header>
      )}
      <div className="grid">
        {[1, 2, 3, 4, 5, 6, 0].map((i) => (
          <small key={i}>{weekdays[i]}</small>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <span key={i} />
        ))}
        {Array.from({ length: n }, (_, i) => {
          const k = C.add(start, i),
            p = C.summary(s, k).pct;
          return (
            <button
              aria-label={fmt(k) + " · " + p + "%"}
              key={k}
              disabled={k > now}
              aria-current={day === k ? "date" : undefined}
              onClick={() => select(k)}
            >
              <span
                style={{
                  background: "conic-gradient(var(--a) " + p + "%,#373641 0)",
                }}
              >
                <i>{C.date(k).getDate()}</i>
              </span>
            </button>
          );
        })}
      </div>
      {week && (
        <footer>
          <Flame size={19} />
          Sequência de {count} {count === 1 ? "dia" : "dias"}
        </footer>
      )}
    </section>
  );
}
