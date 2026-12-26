import { useState } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { C, type State } from "./model";
import { fmt, num } from "./activities";
import { ChevronLeft, ChevronRight } from "lucide-react";
export function Stats({ s, now }: { s: State; now: string }) {
  const [period, change] = useState(1),
    [day, set] = useState(now);
  const start = [
    day,
    C.week(day),
    day.slice(0, 8) + "01",
    day.slice(0, 4) + "-01-01",
  ][period];
  function shift(n: number) {
    const d = C.date(start);
    if (period === 3) d.setFullYear(d.getFullYear() + n);
    else if (period === 2) d.setMonth(d.getMonth() + n);
    else return C.add(start, n * (period === 1 ? 7 : 1));
    return C.key(d);
  }
  const end = shift(1) > now ? now : C.add(shift(1), -1);
  const { n, total, pct, sum, weight } = C.stats(s, start, end);
  const counts = new Map<string, { n: number; t: number; name: string }>();
  for (let k = start; k <= end; k = C.add(k, 1))
    for (const x of C.list(s, k)) {
      const c = counts.get(x.id) || { n: 0, t: 0, name: x.name };
      c.t++;
      if (x.record) c.n++;
      c.name = x.name;
      counts.set(x.id, c);
    }
  return (
    <>
      <div className="tabs">
        {["Dia", "Semana", "Mês", "Ano"].map((label, i) => (
          <button
            key={i}
            className={period === i ? "primary" : ""}
            onClick={() => {
              change(i);
              set(now);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <header>
        <button aria-label="Anterior" onClick={() => set(shift(-1))}>
          <ChevronLeft />
        </button>
        <strong>
          {start !== end
            ? fmt(start, { month: "short", day: "numeric" }) + " – "
            : ""}
          {fmt(end)}
        </strong>
        <button
          aria-label="Próximo"
          disabled={shift(1) > now}
          onClick={() => set(shift(1))}
        >
          <ChevronRight />
        </button>
      </header>
      <section className="card">
        <header>
          <b>
            {n} de {total} concluídas
          </b>
          <h2>{pct}%</h2>
        </header>
        <progress value={n} max={total || 1} />
      </section>
      <div className="metrics">
        {[
          ["Exercícios", num(sum.min) + " min"],
          ["Leitura", sum["pág"] + " pág."],
          ["Corrida · " + sum.runs + " sessões", num(sum.km) + " km"],
          ["Tempo de corrida", num(sum.run) + " min"],
        ].map(([l, v]) => (
          <section className="card" key={l}>
            <small>{l}</small>
            <h2>{v}</h2>
          </section>
        ))}
      </div>
      <h2>Evolução do peso</h2>
      <section className="card">
        {weight.length ? (
          <>
            <strong>{num(weight[weight.length - 1][1])} kg</strong>
            <ResponsiveContainer width="100%" height={205}>
              <AreaChart data={weight.map(([d, kg]) => ({ data: fmt(d), kg }))}>
                <XAxis dataKey="data" fontSize={11} minTickGap={20} />
                <YAxis domain={["auto", "auto"]} width={39} fontSize={12} />
                <Tooltip contentStyle={{ background: "#292933" }} />
                <Area
                  dataKey="kg"
                  type="monotone"
                  stroke="var(--a)"
                  fill="var(--a)"
                  dot
                  strokeWidth={3}
                />
              </AreaChart>
            </ResponsiveContainer>
          </>
        ) : (
          <small>Registre uma pesagem para ver a evolução.</small>
        )}
      </section>
      <h2>Por atividade</h2>
      {[...counts].map(([id, c]) => (
        <section key={id} className="card">
          <header>
            <strong>{c.name}</strong>
            <b>{Math.round((c.n / c.t) * 100)}%</b>
          </header>
          <progress max={c.t} value={c.n} />
        </section>
      ))}
    </>
  );
}
