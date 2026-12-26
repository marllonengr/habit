import {
  useState,
  useEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  Zap,
  BookOpen,
  Footprints,
  Scale,
  Heart,
  Star,
  Droplet,
  Check,
  ChevronUp,
  ChevronDown,
  X,
  Trash2,
  GripVertical,
} from "lucide-react";
import { C, type Row, type Action, type State } from "./model";
export const symbols = [
  Zap,
  BookOpen,
  Footprints,
  Scale,
  Heart,
  Star,
  Droplet,
  Check,
];
export const weekdays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
export const fmt = (day: string, options?: Intl.DateTimeFormatOptions) =>
  C.date(day).toLocaleDateString("pt-BR", options);
export const num = (n: number) =>
  n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
export type Commit = (a: Action) => Promise<void>;
export const tint = (i: number) => ({ "--c": C.palette[i] }) as CSSProperties;
const units = ["Duração (min)", "Páginas lidas", "Distância (km)", "Peso (kg)"];
const labels = [
  "Energia",
  "Livro",
  "Passos",
  "Balança",
  "Coração",
  "Estrela",
  "Água",
  "Concluir",
];
export function Colors({
  value,
  onChange,
}: {
  value: number;
  onChange: (i: number) => void;
}) {
  return (
    <div className="choices">
      {C.palette.map((c, i) => (
        <button
          type="button"
          key={c}
          style={{ background: c, color: "#16131f" }}
          aria-label={"Cor " + (i + 1)}
          aria-pressed={i === value}
          onClick={() => onChange(i)}
        >
          {i === value && <Check />}
        </button>
      ))}
    </div>
  );
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={close}>
      <header>
        <h2>{title}</h2>
        <button aria-label="Fechar" onClick={close}>
          <X />
        </button>
      </header>
      {children}
    </dialog>
  );
}
export function Activities({
  state: s,
  day,
  manage,
  commit,
  open,
}: {
  state: State;
  day: string;
  manage: boolean;
  commit: Commit;
  open: (x: Row) => void;
}) {
  const rows = C.list(s, day, manage).filter(
    (x) =>
      !manage ||
      (!s.items.find((i) => i.id === x.id)?.end && (!x.once || x.once >= day)),
  );
  return (
    <div className="list">
      {rows.map((x, i) => {
        const Icon = symbols[C.icons.indexOf(x.icon)];
        const schedule = x.once
          ? fmt(x.once)
          : x.days.length === 7
            ? "Todos os dias"
            : x.days.map((d) => weekdays[d]).join(" · ");
        const record =
          x.record &&
          Object.entries(x.record)
            .map(([f, v]) => num(v) + " " + f)
            .join(" · ");
        return (
          <article className="activity" key={x.id} style={tint(x.color)}>
            <button className="item" onClick={() => open(x)}>
              {manage && <GripVertical size={16} />}
              <span className="glyph">
                <Icon />
              </span>
              <span>
                <strong>{x.name}</strong>
                <small>
                  {manage || !x.record ? schedule : record || "Concluído"}
                </small>
              </span>
            </button>
            {manage ? (
              <div>
                {([-1, 1] as const).map((step) => (
                  <button
                    key={step}
                    aria-label={step === 1 ? "Descer" : "Subir"}
                    disabled={!rows[i + step]}
                    onClick={() => commit({ type: "move", id: x.id, step })}
                  >
                    {step === 1 ? <ChevronDown /> : <ChevronUp />}
                  </button>
                ))}
              </div>
            ) : (
              <button
                className={"tick " + (x.record ? "checked" : "")}
                aria-label={(x.record ? "Desmarcar " : "Concluir ") + x.name}
                onClick={() => {
                  if (!record || confirm("Remover a conclusão e as medidas?"))
                    void commit({
                      type: "record",
                      day,
                      id: x.id,
                      value: x.record ? null : {},
                    });
                }}
              >
                <span>{x.record && <Check size={19} strokeWidth={3} />}</span>
              </button>
            )}
          </article>
        );
      })}
      {!rows.length && <p className="card">Nenhuma atividade programada.</p>}
    </div>
  );
}
export function Editor({
  row: x,
  day,
  detail,
  commit,
  close,
}: {
  row?: Row;
  day: string;
  detail: boolean;
  commit: Commit;
  close: () => void;
}) {
  const [mode, setMode] = useState(
    x?.once ? 3 : !x || x.days.length === 7 ? 0 : x.days.length === 1 ? 1 : 2,
  );
  const [days, setDays] = useState(x?.days.length ? x.days : [1]);
  const [color, setColor] = useState(x?.color ?? 0),
    [icon, setIcon] = useState(x?.icon || "star");
  const [error, setError] = useState("");
  const run = async (a: Action) => {
    try {
      await commit(a);
      close();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <Modal
      close={close}
      title={detail ? x!.name : x ? "Editar atividade" : "Nova atividade"}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          if (detail && x) {
            const value: Record<string, number> = {};
            for (const field of x.fields) {
              const raw = String(f.get(field)).trim().replace(",", ".");
              if (raw) {
                if (
                  !/^\d+(\.\d+)?$/.test(raw) ||
                  Number(raw) <= 0 ||
                  (field === "pág" && !Number.isInteger(+raw))
                )
                  return setError(
                    "Informe valores positivos e páginas inteiras.",
                  );
                value[field] = +raw;
              }
            }
            return void run({ type: "record", day, id: x.id, value });
          }
          if (mode === 2 && !days.length)
            return setError("Escolha pelo menos um dia.");
          void run({
            type: "save",
            id: x?.id,
            data: {
              name: String(f.get("name")).trim(),
              icon,
              color,
              days:
                mode === 0
                  ? [0, 1, 2, 3, 4, 5, 6]
                  : mode === 3
                    ? []
                    : mode === 1
                      ? [days[0] ?? 1]
                      : days,
              once: String(f.get("once") || ""),
              fields: f.getAll("field").map(String),
            },
          });
        }}
      >
        {detail && x ? (
          <>
            <small>{fmt(day)} · Medidas opcionais</small>
            {x.fields.map((field) => (
              <label key={field}>
                {units[C.units.indexOf(field)]}
                <input
                  name={field}
                  inputMode="decimal"
                  defaultValue={x.record?.[field]}
                  placeholder="Opcional"
                />
              </label>
            ))}
          </>
        ) : (
          <>
            <label>
              Nome
              <input
                name="name"
                placeholder="Ex. Meditar"
                required
                maxLength={60}
                defaultValue={x?.name}
              />
            </label>
            <label>
              Frequência
              <select value={mode} onChange={(e) => setMode(+e.target.value)}>
                {[
                  "Diária",
                  "Semanal",
                  "Dias específicos",
                  "Tarefa pontual",
                ].map((m, i) => (
                  <option key={m} value={i}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
            {mode === 3 ? (
              <label>
                Data
                <input
                  type="date"
                  required
                  name="once"
                  min={day}
                  defaultValue={x?.once || day}
                />
              </label>
            ) : (
              mode > 0 && (
                <div className="choices">
                  {weekdays.map((d, i) => (
                    <button
                      key={d}
                      type="button"
                      className={
                        (mode === 1 ? (days[0] ?? 1) === i : days.includes(i))
                          ? "primary"
                          : ""
                      }
                      onClick={() =>
                        setDays(
                          mode === 1
                            ? [i]
                            : days.includes(i)
                              ? days.filter((n) => n !== i)
                              : [...days, i],
                        )
                      }
                    >
                      {d}
                    </button>
                  ))}
                </div>
              )
            )}
            <small>Ícone</small>
            <div className="choices">
              {symbols.map((Icon, i) => (
                <button
                  type="button"
                  key={i}
                  aria-label={labels[i]}
                  className={icon === C.icons[i] ? "primary" : ""}
                  onClick={() => setIcon(C.icons[i])}
                >
                  <Icon />
                </button>
              ))}
            </div>
            <small>Cor</small>
            <Colors value={color} onChange={setColor} />
            <small>Registros opcionais</small>
            <div className="fields">
              {C.units.map((f, i) => (
                <label key={f}>
                  <input
                    type="checkbox"
                    name="field"
                    value={f}
                    defaultChecked={x?.fields.includes(f)}
                  />
                  {units[i]}
                </label>
              ))}
            </div>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <button className="primary">
          {detail && !x?.record ? "Concluir" : "Salvar"}
        </button>
        {x && !detail && (
          <button
            type="button"
            className="danger"
            onClick={() =>
              confirm("Excluir a atividade mantendo o histórico?") &&
              run({ type: "delete", id: x.id })
            }
          >
            <Trash2 size={17} />
            Excluir atividade
          </button>
        )}
        {detail && x?.record && (
          <button
            type="button"
            className="danger"
            onClick={() =>
              confirm("Remover a conclusão e as medidas?") &&
              run({ type: "record", day, id: x.id, value: null })
            }
          >
            Desmarcar
          </button>
        )}
      </form>
    </Modal>
  );
}
