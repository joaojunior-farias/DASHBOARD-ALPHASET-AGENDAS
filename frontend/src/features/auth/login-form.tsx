"use client";
import { useState } from "react";
import { apiRequest, RequestError } from "@/lib/api-client";
import { useSubmit } from "@/hooks/use-submit";
import { PasswordChangeFields, readNewPassword } from "@/components/ui/dashboard-ui";
type SecondFactor = {
  stage: "verify" | "enroll";
  secret?: string;
  otpauth?: string;
  recoveryCodes?: string[];
};
export function LoginForm() {
  const [temporary, setTemporary] = useState<{
    username: FormDataEntryValue | null;
    password: FormDataEntryValue | null;
  } | null>(null);
  const [factor, setFactor] = useState<SecondFactor | null>(null);
  const { busy, error, submit } = useSubmit();
  return (
    <form
      method="post"
      onSubmit={(event) =>
        void submit(event, async (fields) => {
          if (factor) {
            await apiRequest({ action: "verify-mfa", code: fields.get("code") }, "/api/sessao");
            window.location.replace("/");
            return;
          }
          const credentials = {
            username: fields.get("username"),
            password: fields.get("password"),
          };
          const response = await fetch("/api/sessao", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(
              temporary
                ? { ...temporary, action: "trocar-senha", newPassword: readNewPassword(fields) }
                : credentials,
            ),
          });
          const result = await response.json();
          if (response.status === 428 && result.secondFactor) {
            setFactor(result.secondFactor);
            setTemporary(null);
            return;
          }
          if (response.status === 428 && result.changeRequired) {
            setTemporary(credentials);
            return;
          }
          if (!response.ok)
            throw new RequestError(result.error || "Não foi possível entrar.", response.status);
          window.location.replace("/");
        })
      }
    >
      {factor ? (
        <div className="form-fields">
          <h2>{factor.stage === "enroll" ? "Proteja sua conta" : "Confirme seu acesso"}</h2>
          {factor.stage === "enroll" ? (
            <>
              <p>
                Adicione esta chave no Google Authenticator, Microsoft Authenticator ou outro
                aplicativo autenticador. Escolha código de tempo, com seis dígitos.
              </p>
              <label>
                Chave de configuração
                <input readOnly value={factor.secret} onFocus={(e) => e.currentTarget.select()} />
              </label>
              <a className="button outline" href={factor.otpauth}>
                Abrir no aplicativo autenticador
              </a>
              <p>
                Guarde estes códigos de recuperação em um local seguro. Cada código pode ser usado
                uma vez caso perca o autenticador. Eles são mostrados somente agora.
              </p>
              <pre style={{ fontSize: 12, whiteSpace: "pre-wrap" }}>
                {factor.recoveryCodes?.join("\n")}
              </pre>
              <label
                style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 10 }}
              >
                <input style={{ width: "auto" }} type="checkbox" required /> Guardei meus códigos de
                recuperação
              </label>
            </>
          ) : (
            <p>Informe o código atual do seu autenticador ou um código de recuperação.</p>
          )}
          <label>
            {factor.stage === "enroll"
              ? "Código de seis dígitos"
              : "Código do autenticador ou de recuperação"}
            <input
              autoFocus
              name="code"
              autoComplete="one-time-code"
              required
              minLength={6}
              maxLength={40}
            />
          </label>
        </div>
      ) : temporary ? (
        <PasswordChangeFields />
      ) : (
        <div className="form-fields">
          <label>
            Usuário
            <input
              autoFocus
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              required
              maxLength={80}
            />
          </label>
          <label>
            Senha
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
              maxLength={256}
            />
          </label>
        </div>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="dialog-actions">
        {(temporary || factor) && (
          <button
            className="button outline"
            type="button"
            disabled={busy}
            onClick={() => {
              setTemporary(null);
              setFactor(null);
            }}
          >
            Voltar
          </button>
        )}
        <button className="button primary" disabled={busy}>
          {busy
            ? "Aguarde…"
            : factor
              ? "Confirmar acesso"
              : temporary
                ? "Salvar senha e continuar"
                : "Entrar"}
        </button>
      </div>
    </form>
  );
}
