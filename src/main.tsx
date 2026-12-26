import {
  useState,
  useEffect,
  useRef,
  lazy,
  Suspense,
  type CSSProperties,
} from "react";
import { createRoot } from "react-dom/client";
import {
  CalendarDays,
  House,
  ChartNoAxesColumn,
  Settings2,
  Plus,
  ArrowLeft,
  Cloud,
  CloudOff,
  Download,
  Upload,
  RefreshCw,
  Check,
  ArrowUpRight,
  HardDrive,
} from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { client, transport } from "./cloud";
import { Account } from "./account";
import { C, download, type Action, type Row } from "./model";
import { load, save, sync, Conflict, type Local, type Remote } from "./store";
import { Calendar } from "./calendar";
import { Activities, Editor, Colors, fmt } from "./activities";
import "./style.css";
const Stats = lazy(() => import("./stats").then((m) => ({ default: m.Stats })));
const pages = ["Hoje", "Histórico", "Estatísticas", "Ajustes", "Atividades"];
const icons = [House, CalendarDays, ChartNoAxesColumn, Settings2];
const brand = (
  <div className="brand">
    <img src="/icon-192.png" alt="" />
    Habit<span>.</span>
  </div>
);
function Root() {
  const [session, set] = useState<Session | null | undefined>(
    client ? undefined : null,
  );
  const [recovery, reset] = useState(location.hash.includes("type=recovery"));
  const [error, fail] = useState("");
  useEffect(() => {
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((event, user) => {
      if (event === "PASSWORD_RECOVERY") reset(true);
      if (event === "SIGNED_OUT") reset(false);
      set(user);
    });
    client.auth.getSession().then(({ data, error }) => {
      if (error) fail("Falha na sessão. Reabra o aplicativo.");
      else set(data.session);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  if (error || session === undefined)
    return <div className="center">{error || "Abrindo Habit…"}</div>;
  if (recovery && session)
    return (
      <div className="center">
        <div className="card">
          <h2>Redefinir senha</h2>
          <Account recovery done={() => reset(false)} />
        </div>
      </div>
    );
  return <Dashboard key={session?.user.id || "local"} session={session} />;
}
function Dashboard({ session }: { session: Session | null }) {
  const id = session?.user.id || "local";
  const [local, set] = useState<Local>(),
    [message, warn] = useState(""),
    [syncMsg, status] = useState(""),
    [conflict, ask] = useState<Remote>();
  const [page, go] = useState(0),
    [day, date] = useState(C.today),
    [now, today] = useState(C.today);
  const [editor, edit] = useState<{ row?: Row; detail: boolean }>();
  const [online, connected] = useState(navigator.onLine),
    [waiting, update] = useState<ServiceWorker>();
  const lock = useRef(false),
    active = useRef(true),
    writing = useRef(false);
  const key = "habit:" + id;
  function navigate(p: number, d = C.today()) {
    go(p);
    date(d);
    window.scrollTo(0, 0);
  }
  async function refresh(decision?: {
    remote: Remote;
    useLocal: boolean;
    token: string;
  }) {
    if (lock.current || !active.current) return;
    lock.current = true;
    try {
      const current = await load(key);
      if (!active.current) return;
      set(current);
      if (session && navigator.onLine && (!conflict || decision)) {
        status("Sincronizando…");
        const result = await sync(key, transport(session), decision);
        if (active.current) {
          set(result);
          ask(undefined);
          status("");
        }
      }
    } catch (e) {
      if (e instanceof Conflict) ask(e.remote);
      else
        status(
          "Falha ao sincronizar ou abrir os dados. Verifique a conexão e a conta.",
        );
    } finally {
      lock.current = false;
    }
  }
  useEffect(() => {
    active.current = true;
    const check = () => {
      connected(navigator.onLine);
      const k = C.today();
      if (k !== now) {
        today(k);
        navigate(0, k);
        edit(undefined);
      }
      if (!document.hidden) void refresh();
    };
    check();
    const t = setInterval(check, 25000);
    for (const name of ["online", "offline", "focus"])
      window.addEventListener(name, check);
    document.addEventListener("visibilitychange", check);
    return () => {
      active.current = false;
      clearInterval(t);
      for (const name of ["online", "offline", "focus"])
        window.removeEventListener(name, check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [session, now, !!conflict]);
  useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js", { updateViaCache: "none" })
      .then((r) => {
        if (r.waiting) update(r.waiting);
        r.onupdatefound = () => {
          const w = r.installing;
          if (w)
            w.onstatechange = () => {
              if (w.state === "installed" && navigator.serviceWorker.controller)
                update(w);
            };
        };
      })
      .catch(() =>
        warn("Falha ao preparar o modo offline. Reabra com conexão."),
      );
  }, []);
  async function commit(a: Action) {
    if (!local || writing.current) {
      warn("Aguarde a gravação e tente de novo.");
      if (editor) throw Error("Gravação em andamento.");
      return;
    }
    writing.current = true;
    try {
      const next = await save(key, local.token, a);
      set(next);
      warn("");
      if (session && !conflict) void refresh();
    } catch (e) {
      warn((e as Error).message);
      if (editor) throw e;
    } finally {
      writing.current = false;
    }
  }
  if (!local)
    return <div className="center">{syncMsg || "Carregando dados…"}</div>;
  const s = local.data,
    d = C.summary(s, day);
  const syncLabel = !online
    ? "Offline"
    : !session
      ? "Neste dispositivo"
      : conflict
        ? "Conflito"
        : syncMsg
          ? syncMsg.startsWith("Falha")
            ? "Falha na nuvem"
            : syncMsg
          : local.dirty
            ? "Pendente"
            : "Sincronizado";
  const connection = (
    <button className="connection" onClick={() => navigate(3)}>
      {!online ? <CloudOff /> : session ? <Cloud /> : <HardDrive />}
      {syncLabel}
    </button>
  );
  const add = (
    <button
      className="primary add"
      aria-label="Nova atividade"
      onClick={() => edit({ detail: false })}
    >
      <Plus />
      <span>Nova atividade</span>
    </button>
  );
  const list = (
    <Activities
      state={s}
      day={day}
      manage={page === 4}
      commit={commit}
      open={(row) => edit({ row, detail: page !== 4 })}
    />
  );
  function restore(json: string) {
    try {
      const data = C.validate(JSON.parse(json));
      if (
        confirm(
          "Substituir os dados deste perfil pelo backup com " +
            data.items.length +
            " atividades? A versão anterior ficará disponível em Ajustes.",
        )
      )
        void commit({ type: "import", json });
    } catch {
      warn("Backup inválido. Escolha um JSON exportado pelo Habit.");
    }
  }
  return (
    <div
      className={"shell " + (s.compact ? "compact" : "")}
      style={{ "--a": C.palette[s.accent] } as CSSProperties}
    >
      <nav>
        {brand}
        <div>
          {icons.map((Icon, i) => (
            <button
              key={i}
              className={(page === 4 ? 3 : page) === i ? "active" : ""}
              onClick={() => navigate(i)}
            >
              <Icon />
              {pages[i]}
            </button>
          ))}
        </div>
        {connection}
      </nav>
      <main>
        <div className="mobile">
          {brand}
          {connection}
        </div>
        {message && (
          <div className="alert" role="alert">
            {message}
            <button onClick={() => warn("")}>OK</button>
          </div>
        )}
        {syncMsg.startsWith("Falha") && <p className="alert">{syncMsg}</p>}
        {waiting && (
          <button
            className="alert"
            disabled={!!editor || !!conflict || (!!session && local.dirty)}
            onClick={() => {
              if (
                confirm(
                  "Salve formulários nas outras abas e feche-as antes de continuar. Atualizar agora?",
                )
              ) {
                navigator.serviceWorker.addEventListener(
                  "controllerchange",
                  () => location.reload(),
                  { once: true },
                );
                waiting.postMessage("activate");
              }
            }}
          >
            Atualização disponível · Atualizar
          </button>
        )}
        {conflict && (
          <section className="card">
            <h2>Dados diferentes nos dois dispositivos</h2>
            <p>
              Confira as cópias antes de escolher. A outra versão ficará
              disponível em Ajustes.
            </p>
            <button onClick={() => download(s)}>Baixar local</button>
            <button onClick={() => download(conflict.payload, "Habit-nuvem")}>
              Baixar nuvem
            </button>
            {[true, false].map((useLocal) => (
              <button
                key={String(useLocal)}
                onClick={() =>
                  confirm("Confirmar substituição?") &&
                  refresh({ remote: conflict, useLocal, token: local.token })
                }
              >
                Manter {useLocal ? "local" : "nuvem"}
              </button>
            ))}
          </section>
        )}
        {page === 4 && (
          <button onClick={() => navigate(3)}>
            <ArrowLeft />
            Ajustes
          </button>
        )}
        <header className="heading">
          <div>
            <h1>{pages[page]}</h1>
            {page === 0 && (
              <p>
                {fmt(now, { weekday: "long", day: "numeric", month: "long" })}
              </p>
            )}
          </div>
          {page === 0 || page === 4 ? (
            add
          ) : page === 1 ? (
            <button onClick={() => date(now)}>Hoje</button>
          ) : null}
        </header>
        {page === 0 && (
          <>
            <div className="overview">
              <section className="hero">
                <div>
                  <small>Progresso diário</small>
                  <strong>
                    {d.n} <span>de {d.total}</span>
                  </strong>
                  atividades concluídas
                </div>
                <div className="ring">
                  <svg viewBox="0 0 120 120">
                    <circle cx="60" cy="60" r="52" />
                    <circle
                      cx="60"
                      cy="60"
                      r="52"
                      pathLength="100"
                      strokeDasharray={d.pct + " 100"}
                      opacity={d.pct ? 1 : 0}
                    />
                  </svg>
                  <b>{d.pct}%</b>
                </div>
              </section>
              <Calendar
                week
                day={day}
                now={now}
                s={s}
                select={(k) => navigate(1, k)}
              />
            </div>
            <header className="sub">
              <h2>Minhas atividades</h2>
              <button onClick={() => navigate(4)}>
                Gerenciar <ArrowUpRight size={16} />
              </button>
            </header>
            {list}
          </>
        )}
        {page === 1 && (
          <div className="history">
            <Calendar s={s} day={day} now={now} select={date} />
            <div>
              <header>
                <h2>{fmt(day)}</h2>
                <b>
                  {d.n} / {d.total}
                </b>
              </header>
              {list}
            </div>
          </div>
        )}
        {page === 2 && (
          <Suspense fallback="Carregando…">
            <Stats now={now} s={s} />
          </Suspense>
        )}
        {page === 4 && list}
        {page === 3 && (
          <div className="settings">
            <section className="card">
              <h2>Conta e sincronização</h2>
              <p>
                {syncLabel}
                {session && local.dirty ? " · Alterações pendentes" : ""}
              </p>
              <Account
                email={session?.user.email}
                recovery={false}
                done={() => {}}
              />
              {session && (
                <button onClick={() => refresh()}>
                  <RefreshCw />
                  Sincronizar
                </button>
              )}
            </section>
            <div>
              <section className="card">
                <h2>Preferências</h2>
                <button onClick={() => navigate(4)}>
                  Gerenciar atividades <ArrowUpRight />
                </button>
                <Colors
                  value={s.accent}
                  onChange={(accent) =>
                    commit({ type: "prefs", compact: s.compact, accent })
                  }
                />
                <button
                  onClick={() =>
                    commit({
                      type: "prefs",
                      compact: !s.compact,
                      accent: s.accent,
                    })
                  }
                >
                  Lista compacta {s.compact && <Check />}
                </button>
              </section>
              <section className="card">
                <h2>Dados</h2>
                <button onClick={() => download(s)}>
                  <Download />
                  Exportar backup
                </button>
                <label className="button">
                  <Upload />
                  Importar JSON · Habit 1 ou 2
                  <input
                    type="file"
                    hidden
                    accept="application/json,.json"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (f)
                        try {
                          restore(await f.text());
                        } catch {
                          warn("Falha ao ler o arquivo.");
                        }
                    }}
                  />
                </label>
                {local.previous && (
                  <button
                    onClick={() => download(local.previous!, "Habit-anterior")}
                  >
                    Baixar cópia anterior
                  </button>
                )}
                <button
                  className="danger"
                  onClick={() =>
                    confirm(
                      "Redefinir este perfil e apagar o histórico? Essa mudança será sincronizada se você estiver conectado.",
                    ) && commit({ type: "reset" })
                  }
                >
                  Redefinir dados
                </button>
              </section>
              <small>Habit 2.0.0 · PWA</small>
            </div>
          </div>
        )}
        {editor && (
          <Editor
            {...editor}
            day={day}
            commit={commit}
            close={() => edit(undefined)}
          />
        )}
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<Root />);
