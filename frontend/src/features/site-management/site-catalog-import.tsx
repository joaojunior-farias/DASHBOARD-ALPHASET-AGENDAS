/** Fluxo de importação de catálogos: revisão no painel antes de persistir os álbuns selecionados. */
"use client";
import { useState } from "react";
import { Check, Download, Link2, Upload } from "lucide-react";
import type { SiteData } from "@/features/public-site/shared/company-model";
import { apiRequest } from "@/lib/api-client";
import { albumKey } from "@/features/public-site/sports/sports-model";
export type CatalogAlbum = {
  title: string;
  eventDate: string;
  city: string;
  category: string;
  externalUrl: string;
  coverUrl: string;
  availability: "available" | "pending" | "unknown";
  availableAt: string | null;
};
type Row = CatalogAlbum & { selected: boolean; duplicate: boolean };
export function SiteCatalogImport({
  data,
  reload,
}: {
  data: SiteData;
  reload: () => Promise<void>;
}) {
  const [url, setUrl] = useState(""),
    [payload, setPayload] = useState(""),
    [rows, setRows] = useState<Row[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notes, setNotes] = useState<string[]>([]),
    [published, setPublished] = useState(false),
    [result, setResult] = useState(""),
    [page, setPage] = useState(0);
  const keys = new Set(
    data.entries.filter((e) => e.segment === "sports").map((e) => albumKey(e.externalUrl)),
  );
  function receive(albums: CatalogAlbum[]) {
    if (!Array.isArray(albums) || !albums.length || albums.length > 500)
      throw new Error("Use um catálogo com 1 a 500 álbuns.");
    const seen = new Set<string | null>();
    setRows(
      albums.map((row) => {
        if (!row || typeof row.title !== "string" || typeof row.externalUrl !== "string")
          throw new Error("O arquivo não contém um catálogo válido.");
        const key = albumKey(row.externalUrl),
          duplicate = keys.has(key) || seen.has(key);
        seen.add(key);
        return {
          title: row.title.slice(0, 140),
          externalUrl: row.externalUrl,
          coverUrl: typeof row.coverUrl === "string" ? row.coverUrl : "",
          eventDate: row.eventDate || "",
          city: row.city || "",
          category: row.category || "",
          availability: ["available", "pending"].includes(row.availability)
            ? row.availability
            : "unknown",
          availableAt: row.availableAt || null,
          duplicate,
          selected: !duplicate,
        };
      }),
    );
    setPage(0);
    setResult("");
  }
  async function lookup() {
    setBusy(true);
    setError("");
    setNotes([]);
    try {
      const response = await apiRequest<{ albums: CatalogAlbum[]; warnings: string[] }>(
        { action: "catalog-preview", url },
        "/api/site",
      );
      receive(response.albums);
      setNotes(response.warnings || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível consultar o catálogo.");
    } finally {
      setBusy(false);
    }
  }
  function parse(value: string) {
    setError("");
    setNotes([]);
    try {
      if (value.length > 1_500_000) throw new Error("O arquivo deve ter até 1,5 MB.");
      const parsed = JSON.parse(value);
      receive(Array.isArray(parsed) ? parsed : parsed.albums);
      setNotes([
        "Catálogo coletado no navegador: confira datas e disponibilidade antes de importar.",
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Catálogo inválido.");
    }
  }
  function change(index: number, field: keyof CatalogAlbum, value: string) {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  }
  async function save() {
    const selected = rows.filter((row) => row.selected && !row.duplicate);
    if (!selected.length) return;
    setBusy(true);
    setError("");
    let imported = 0,
      skipped = 0;
    try {
      for (let i = 0; i < selected.length; i += 100) {
        const response = await apiRequest<{ imported: number; skipped: number }>(
          {
            action: "catalog-save",
            published,
            albums: selected.slice(i, i + 100).map(({ selected, duplicate, ...row }) => row),
          },
          "/api/site",
        );
        imported += response.imported;
        skipped += response.skipped;
      }
      await reload();
      setResult(
        `${imported} álbuns importados${published ? " na prévia" : " como rascunho"}. ${skipped} já cadastrados foram preservados.`,
      );
      setRows((current) => current.map((row) => ({ ...row, selected: false })));
    } catch (e) {
      await reload().catch(() => {});
      setError(
        `${imported ? `${imported} álbuns já foram salvos. ` : ""}${e instanceof Error ? e.message : "Não foi possível concluir."} Você pode tentar novamente; os existentes serão preservados.`,
      );
    } finally {
      setBusy(false);
    }
  }
  const selected = rows.filter((row) => row.selected && !row.duplicate).length;
  return (
    <div className="site-catalog-import">
      <h2 id="dialog-title">Importar catálogo de álbuns</h2>
      <p className="dialog-subtitle">
        Use o link público da loja ou de um álbum. Você confere os dados antes de cadastrar; os
        álbuns existentes são preservados.
      </p>
      <div className="site-catalog-source">
        <label>
          Link público
          <input
            type="url"
            value={url}
            disabled={busy}
            placeholder="https://alphaset.fotop.com/fotos/"
            onChange={(e) => setUrl(e.target.value)}
          />
        </label>
        <div className="site-catalog-quick">
          <button type="button" disabled={busy} onClick={() => setUrl(data.settings.fotopUrl)}>
            Usar minha Fotop
          </button>
          <button type="button" disabled={busy} onClick={() => setUrl(data.settings.banlekUrl)}>
            Usar minha Banlek
          </button>
        </div>
        <button className="button primary" disabled={busy || !url} onClick={() => void lookup()}>
          <Link2 size={16} />
          {busy ? "Consultando..." : "Analisar link público"}
        </button>
      </div>
      <p className="site-manager-note">
        Para um álbum individual, cole o link público de venda aqui ou use Novo álbum → Buscar
        título e capa pelo link. Links de dashboard não servem. Se a Banlek bloquear a consulta do
        servidor, será necessário cadastrar manualmente ou usar uma coleta assistida pelo navegador.
      </p>
      <details className="site-catalog-file">
        <summary>Importar catálogo coletado no navegador</summary>
        <p>
          O arquivo precisa estar pronto antes de carregar. Para obtê-lo dos álbuns já cadastrados,
          feche esta janela, filtre por Banlek ou Fotop e clique em “Baixar catálogo JSON”. Para
          trazer álbuns novos de uma plataforma que bloqueou a consulta, a coleta pelo navegador
          continua sendo assistida. O arquivo usa apenas os dados públicos dos álbuns, sem login ou
          senha.
        </p>
        <label className="site-upload">
          <Upload size={16} />
          Carregar catálogo JSON
          <input
            type="file"
            accept="application/json,.json"
            disabled={busy}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              if (file.size > 1_500_000) {
                setError("O arquivo deve ter até 1,5 MB.");
                return;
              }
              const text = await file.text();
              setPayload(text);
              parse(text);
            }}
          />
        </label>
        <label>
          Dados do catálogo JSON
          <textarea
            rows={4}
            value={payload}
            disabled={busy}
            onChange={(e) => setPayload(e.target.value)}
            placeholder='{"albums":[...]}'
          />
        </label>
        <button
          className="button outline"
          disabled={busy || !payload}
          onClick={() => parse(payload)}
        >
          Ler catálogo
        </button>
      </details>
      {notes.map((note) => (
        <p className="site-form-notice" key={note}>
          {note}
        </p>
      ))}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {result && (
        <p className="site-import-success" role="status">
          <Check size={18} />
          {result}
        </p>
      )}
      {!!rows.length && (
        <>
          <div className="site-catalog-toolbar">
            <strong>
              {rows.length} encontrados · {selected} selecionados
            </strong>
            <button
              className="button outline"
              disabled={busy}
              onClick={() =>
                setRows((current) => current.map((row) => ({ ...row, selected: !row.duplicate })))
              }
            >
              Selecionar novos
            </button>
            <button
              className="button outline"
              disabled={busy}
              onClick={() =>
                setRows((current) => current.map((row) => ({ ...row, selected: false })))
              }
            >
              Limpar seleção
            </button>
          </div>
          <div className="site-catalog-rows">
            {rows.slice(page * 20, page * 20 + 20).map((row, n) => {
              const index = page * 20 + n;
              return (
                <details key={row.externalUrl + index} className="site-catalog-row">
                  <summary>
                    <input
                      type="checkbox"
                      aria-label={`Importar ${row.title}`}
                      checked={row.selected}
                      disabled={busy || row.duplicate}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        setRows((current) =>
                          current.map((r, i) =>
                            i === index ? { ...r, selected: e.target.checked } : r,
                          ),
                        )
                      }
                    />
                    {row.coverUrl && (
                      <img src={row.coverUrl} alt="" loading="lazy" referrerPolicy="no-referrer" />
                    )}
                    <span>
                      <strong>{row.title}</strong>
                      <small>
                        {row.eventDate
                          ? row.eventDate.split("-").reverse().join("/")
                          : "Preencha a data"}{" "}
                        · {row.city || "Cidade não informada"}
                        {row.duplicate ? " · Já cadastrado" : ""}
                      </small>
                    </span>
                  </summary>
                  <div className="site-catalog-fields">
                    <label>
                      Título
                      <input
                        value={row.title}
                        disabled={busy || row.duplicate}
                        onChange={(e) => change(index, "title", e.target.value)}
                      />
                    </label>
                    <label>
                      Data do evento
                      <input
                        type="date"
                        value={row.eventDate}
                        disabled={busy || row.duplicate}
                        onChange={(e) => change(index, "eventDate", e.target.value)}
                      />
                    </label>
                    <label>
                      Cidade
                      <input
                        value={row.city}
                        disabled={busy || row.duplicate}
                        onChange={(e) => change(index, "city", e.target.value)}
                      />
                    </label>
                    <label>
                      Categoria
                      <input
                        value={row.category}
                        disabled={busy || row.duplicate}
                        placeholder="A plataforma pode não informar"
                        onChange={(e) => change(index, "category", e.target.value)}
                      />
                    </label>
                    <label>
                      Disponibilidade
                      <select
                        value={row.availability}
                        disabled={busy || row.duplicate}
                        onChange={(e) =>
                          setRows((current) =>
                            current.map((r, i) =>
                              i === index
                                ? {
                                    ...r,
                                    availability: e.target.value as Row["availability"],
                                    availableAt: null,
                                  }
                                : r,
                            ),
                          )
                        }
                      >
                        <option value="unknown">Não confirmada pela plataforma</option>
                        <option value="available">Disponível para venda</option>
                        <option value="pending">Aguardando publicação</option>
                      </select>
                    </label>
                    <label>
                      Link público
                      <input
                        value={row.externalUrl}
                        disabled={busy || row.duplicate}
                        onChange={(e) => change(index, "externalUrl", e.target.value)}
                      />
                    </label>
                    <label>
                      Capa (URL)
                      <input
                        value={row.coverUrl}
                        disabled={busy || row.duplicate}
                        onChange={(e) => change(index, "coverUrl", e.target.value)}
                      />
                    </label>
                  </div>
                </details>
              );
            })}
          </div>
          {rows.length > 20 && (
            <div className="site-admin-pagination">
              <button
                className="button outline"
                disabled={page === 0 || busy}
                onClick={() => setPage(page - 1)}
              >
                Anterior
              </button>
              <span>
                {page + 1} / {Math.ceil(rows.length / 20)}
              </span>
              <button
                className="button outline"
                disabled={(page + 1) * 20 >= rows.length || busy}
                onClick={() => setPage(page + 1)}
              >
                Próxima
              </button>
            </div>
          )}
          <label className="site-import-publish">
            <input
              type="checkbox"
              checked={published}
              disabled={busy}
              onChange={(e) => setPublished(e.target.checked)}
            />
            Disponibilizar os selecionados na prévia do site
          </label>
          <p className="site-manager-note">
            Sem esta opção, entram como rascunho. A data da corrida e a liberação do álbum são
            informações diferentes.
          </p>
          <button
            className="button primary"
            disabled={busy || selected === 0}
            onClick={() => void save()}
          >
            <Download size={16} />
            {busy ? "Importando..." : `Importar ${selected} álbuns selecionados`}
          </button>
        </>
      )}
    </div>
  );
}
