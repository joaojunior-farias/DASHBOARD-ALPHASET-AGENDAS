"use client";

import { useEffect, useState } from "react";
import { Check, Users } from "lucide-react";
import type { AdminEvent } from "@/features/agenda/agenda-model";
import { apiRequest } from "@/lib/api-client";
import { useSubmit } from "@/hooks/use-submit";

type Photographer = { id: string; name: string; email: string; onlySelectedEvents: boolean };
export type AudienceChoice = {
  audience: "team" | "selected";
  recipientIds: string[];
  audienceVersion: number;
};

export function EventAudience({
  event,
  publish,
  save,
}: {
  event: AdminEvent;
  publish: boolean;
  save: (choice: AudienceChoice) => Promise<void>;
}) {
  const [directory, setDirectory] = useState<Photographer[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [retry, setRetry] = useState(0);
  const [mode, setMode] = useState<"team" | "selected">(event.audience ?? "team");
  const [selected, setSelected] = useState<string[]>(event.recipientIds ?? []);
  const [search, setSearch] = useState("");
  const { busy, error, submit } = useSubmit();
  useEffect(() => {
    let active = true;
    void apiRequest<{ photographers: Photographer[] }>(undefined, "/api/usuarios")
      .then((data) => {
        if (!active) return;
        setDirectory(data.photographers);
        setLoadError("");
        if (event.audience !== "selected")
          setSelected(
            data.photographers
              .filter((person) => !person.onlySelectedEvents)
              .map((person) => person.id),
          );
        else
          setSelected((current) =>
            current.filter((id) => data.photographers.some((person) => person.id === id)),
          );
      })
      .catch(() => {
        if (active) setLoadError("Não foi possível carregar os fotógrafos.");
      });
    return () => {
      active = false;
    };
  }, [event.id, event.audience, retry]);
  const visible =
    directory?.filter((person) =>
      `${person.name} ${person.email}`
        .toLocaleLowerCase("pt-BR")
        .includes(search.toLocaleLowerCase("pt-BR")),
    ) ?? [];
  return (
    <form
      method="post"
      onSubmit={(submission) =>
        void submit(submission, () =>
          save({
            audience: mode,
            recipientIds: mode === "team" ? [] : selected,
            audienceVersion: event.audienceVersion,
          }),
        )
      }
    >
      <h2 id="dialog-title">{publish ? "Publicar evento" : "Quem pode ver este evento"}</h2>
      <p className="dialog-subtitle">{event.name}</p>
      <fieldset className="audience-options">
        <legend>Mostrar para</legend>
        <label>
          <input
            type="radio"
            name="audience"
            value="team"
            checked={mode === "team"}
            onChange={() => setMode("team")}
          />{" "}
          Equipe padrão
        </label>
        <p>
          Todos os fotógrafos, exceto quem está marcado como “Somente eventos selecionados”. Novos
          integrantes da equipe padrão também terão acesso.
        </p>
        <label>
          <input
            type="radio"
            name="audience"
            value="selected"
            checked={mode === "selected"}
            onChange={() => setMode("selected")}
          />{" "}
          Escolher fotógrafos
        </label>
      </fieldset>
      {!directory && !loadError && <p role="status">Carregando fotógrafos…</p>}
      {loadError && (
        <p className="form-error" role="alert">
          {loadError}{" "}
          <button
            className="text-button"
            type="button"
            onClick={() => setRetry((value) => value + 1)}
          >
            Tentar novamente
          </button>
        </p>
      )}
      {mode === "selected" && directory && (
        <div className="audience-picker">
          <label>
            Buscar fotógrafo
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.currentTarget.value)}
            />
          </label>
          <div className="publication-buttons">
            <button
              className="button outline"
              type="button"
              onClick={() => setSelected(directory.map((person) => person.id))}
            >
              Marcar todos
            </button>
            <button className="button outline" type="button" onClick={() => setSelected([])}>
              Desmarcar todos
            </button>
            <button
              className="button outline"
              type="button"
              onClick={() => setRetry((value) => value + 1)}
            >
              Atualizar lista
            </button>
            <span>
              {selected.filter((id) => directory.some((person) => person.id === id)).length}{" "}
              selecionados
            </span>
          </div>
          <div className="audience-people">
            {visible.map((person) => (
              <label key={person.id}>
                <input
                  type="checkbox"
                  checked={selected.includes(person.id)}
                  onChange={(e) => {
                    const checked = e.currentTarget.checked;
                    setSelected((current) =>
                      checked ? [...current, person.id] : current.filter((id) => id !== person.id),
                    );
                  }}
                />
                <span>
                  {person.name}
                  <small>{person.email}</small>
                  {person.onlySelectedEvents && <small>Somente eventos selecionados</small>}
                </span>
              </label>
            ))}
          </div>
          {!visible.length && <p>Nenhum fotógrafo encontrado.</p>}
          <p className="dialog-subtitle">
            Somente os nomes marcados terão acesso. Isso não confirma a participação no evento.
          </p>
        </div>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="dialog-actions">
        <button
          className="button primary"
          disabled={busy || !directory || (mode === "selected" && selected.length === 0)}
        >
          {publish ? <Users size={17} /> : <Check size={17} />}
          {busy ? "Salvando…" : publish ? "Publicar para este público" : "Salvar público"}
        </button>
      </div>
    </form>
  );
}
