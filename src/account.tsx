import { useState } from "react";
import { client } from "./cloud";
export function Account({
  email,
  recovery,
  done,
}: {
  email?: string;
  recovery: boolean;
  done: () => void;
}) {
  const [msg, setMsg] = useState(""),
    [reset, setReset] = useState(false),
    [signup, join] = useState(false);
  if (!client)
    return (
      <p>
        Modo local. Exporte um backup para guardar seus dados fora deste
        navegador. A sincronização requer a configuração do Supabase.
      </p>
    );
  const auth = client.auth;
  if (email && !recovery)
    return (
      <>
        <p>{email}</p>
        <button
          onClick={async () => {
            await auth.signOut({ scope: "local" });
          }}
        >
          Sair neste dispositivo
        </button>
      </>
    );
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget),
          email = String(f.get("email")),
          password = String(f.get("password"));
        setMsg("Aguarde…");
        try {
          const { error } = recovery
            ? await auth.updateUser({ password })
            : reset
              ? await auth.resetPasswordForEmail(email, {
                  redirectTo: location.origin + "/",
                })
              : signup
                ? await auth.signUp({
                    email,
                    password,
                    options: { emailRedirectTo: location.origin + "/" },
                  })
                : await auth.signInWithPassword({ email, password });
          if (error) throw error;
          if (signup)
            setMsg(
              "Verifique o e-mail autorizado para confirmar seu cadastro.",
            );
          else if (reset) setMsg("Se a conta existir, verifique o e-mail.");
          else {
            setMsg("");
            done();
          }
        } catch {
          setMsg(
            "Não foi possível concluir. Confira sua conexão e os dados informados.",
          );
        }
      }}
    >
      {!recovery && (
        <label>
          E-mail
          <input name="email" type="email" required autoComplete="username" />
        </label>
      )}
      {!reset && (
        <label>
          {recovery ? "Nova senha" : "Senha"}
          <input
            type="password"
            name="password"
            required
            minLength={recovery || signup ? 10 : 1}
            autoComplete={
              recovery || signup ? "new-password" : "current-password"
            }
          />
        </label>
      )}
      <button className="primary">
        {recovery
          ? "Salvar senha"
          : reset
            ? "Enviar link"
            : signup
              ? "Criar conta"
              : "Entrar"}
      </button>
      {!recovery && !reset && (
        <button
          type="button"
          onClick={() => {
            join(!signup);
            setMsg("");
          }}
        >
          {signup ? "Já tenho conta" : "Primeiro acesso"}
        </button>
      )}
      {!recovery && !signup && (
        <button
          type="button"
          onClick={() => {
            setReset(!reset);
            setMsg("");
          }}
        >
          {reset ? "Voltar" : "Esqueci a senha"}
        </button>
      )}
      <p role="status">{msg}</p>
      <small>
        Acesso pessoal por convite. O perfil local fica separado. Para
        transferir dados, exporte antes de entrar e importe na conta.
      </small>
    </form>
  );
}
