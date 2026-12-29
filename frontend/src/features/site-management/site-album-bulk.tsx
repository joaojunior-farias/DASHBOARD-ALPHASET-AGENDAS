"use client";
import { useState, type FormEvent } from "react";
import type { SiteEntry } from "@/features/public-site/shared/company-model";
import { apiRequest } from "@/lib/api-client";

type Props = {
  entries: SiteEntry[];
  pageEntries: SiteEntry[];
  selected: SiteEntry[];
  select: (ids: string[]) => void;
  busy: boolean;
  setBusy: (value: boolean) => void;
  reload: () => Promise<void>;
};
export function SiteAlbumBulk({
  entries,
  pageEntries,
  selected,
  select,
  busy,
  setBusy,
  reload,
}: Props) {
  const [published, setPublished] = useState("show"),
    [availability, setAvailability] = useState("available");
  const [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const selectedIds = new Set(selected.map((row) => row.id));
  async function apply(event: FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!selected.length || (published === "keep" && availability === "keep")) {
      setError("Selecione os álbuns e escolha pelo menos uma alteração.");
      return;
    }
    setBusy(true);
    try {
      const result = await apiRequest<{ updated: number }>(
        {
          action: "album-bulk-update",
          segment: "sports",
          entries: selected.map(({ id, version }) => ({ id, version })),
          ...(published === "keep" ? {} : { published: published === "show" }),
          ...(availability === "keep" ? {} : { availability }),
        },
        "/api/site",
      );
      select([]);
      setMessage(`${result.updated} álbuns atualizados.`);
      try {
        await reload();
      } catch {
        setMessage(
          `${result.updated} álbuns atualizados. Recarregue a página para conferir a lista.`,
        );
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível atualizar os álbuns.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="site-album-bulk" aria-label="Ações em lote dos álbuns">
      <div className="site-bulk-selection">
        <strong>{selected.length} álbuns selecionados</strong>
        <button
          type="button"
          className="button outline"
          disabled={
            busy || !pageEntries.length || pageEntries.every((row) => selectedIds.has(row.id))
          }
          onClick={() => {
            select([...new Set([...selectedIds, ...pageEntries.map((row) => row.id)])]);
            setMessage("");
            setError("");
          }}
        >
          Selecionar página atual ({pageEntries.length})
        </button>
        <button
          type="button"
          className="button outline"
          disabled={busy || !entries.length || selected.length === entries.length}
          onClick={() => {
            select(entries.map((row) => row.id));
            setMessage("");
            setError("");
          }}
        >
          Selecionar todos os resultados ({entries.length})
        </button>
        <button
          type="button"
          className="button outline"
          disabled={busy || !selected.length}
          onClick={() => {
            select([]);
            setError("");
          }}
        >
          Limpar seleção
        </button>
      </div>
      {!!selected.length && (
        <form className="site-bulk-form" onSubmit={(event) => void apply(event)}>
          <div className="site-bulk-fields">
            <label>
              Na página desta área
              <select
                aria-label="Publicação dos álbuns selecionados"
                value={published}
                disabled={busy}
                onChange={(event) => setPublished(event.target.value)}
              >
                <option value="show">Disponibilizar na página</option>
                <option value="hide">Manter como rascunho</option>
                <option value="keep">Não alterar</option>
              </select>
            </label>
            <label>
              Disponibilidade para venda
              <select
                aria-label="Venda dos álbuns selecionados"
                value={availability}
                disabled={busy}
                onChange={(event) => setAvailability(event.target.value)}
              >
                <option value="available">Disponível para venda</option>
                <option value="pending">Aguardando publicação</option>
                <option value="unknown">Não confirmada</option>
                <option value="keep">Não alterar</option>
              </select>
            </label>
          </div>
          <p>
            As alterações serão aplicadas aos {selected.length} álbuns selecionados, inclusive em
            outras páginas da lista. Estes status controlam os cards da Alpha Set; a liberação das
            vendas na Banlek/Fotop é feita na própria plataforma.
          </p>
          <button
            className="button primary"
            disabled={
              busy || selected.length > 1000 || (published === "keep" && availability === "keep")
            }
          >
            {busy ? "Aplicando alterações..." : `Aplicar a ${selected.length} álbuns`}
          </button>
          {selected.length > 1000 && (
            <p role="alert" className="error">
              Selecione até 1.000 álbuns por vez.
            </p>
          )}
        </form>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="site-form-notice" role="status">
          {message}
        </p>
      )}
    </section>
  );
}
