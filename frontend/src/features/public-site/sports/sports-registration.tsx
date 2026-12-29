"use client";
import { ArrowUpRight, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { SiteCalendarEvent } from "../shared/company-model";
import {
  calendarWhatsapp,
  dateLabel,
  registrationErrors,
  registrationLabel,
  registrationWhatsapp,
} from "./sports-calendar-model";
import type { RaceRegistrationDetails, RaceRegistrationErrors } from "./sports-calendar-model";
import "./styles/sports-registration.css";

export function RaceRegistration({ event, phone }: { event: SiteCalendarEvent; phone: string }) {
  const [open, setOpen] = useState(false);
  if (!calendarWhatsapp(phone, event))
    return (
      <span className="race-registration race-registration-inactive">
        {registrationLabel(event)}
      </span>
    );
  return (
    <>
      <button
        type="button"
        className="race-registration"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        Inscrever-se <ArrowUpRight size={17} />
      </button>
      {open && <RegistrationDialog event={event} phone={phone} close={() => setOpen(false)} />}
    </>
  );
}
function RegistrationDialog({
  event: race,
  phone,
  close,
}: {
  event: SiteCalendarEvent;
  phone: string;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    id = useId();
  const [details, setDetails] = useState<RaceRegistrationDetails>({
    name: "",
    age: "",
    city: "",
    team: "",
  });
  const [errors, setErrors] = useState<RaceRegistrationErrors>({}),
    [error, setError] = useState("");
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  function change(field: keyof RaceRegistrationDetails, value: string) {
    setDetails((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setError("");
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const invalid = registrationErrors(details);
    setErrors(invalid);
    setError("");
    const first = Object.keys(invalid)[0];
    if (first) {
      (event.currentTarget.elements.namedItem(first) as HTMLInputElement | null)?.focus();
      return;
    }
    const href = registrationWhatsapp(phone, race, details);
    if (!href) {
      setError("As inscrições deste evento não estão abertas.");
      return;
    }
    // Não cadastra nem confirma inscrição: abre somente a mensagem para o organizador.
    window.open(href, "_blank", "noopener,noreferrer");
  }
  const fields = [
    { key: "name", label: "Nome", autoComplete: "name", maxLength: 120 },
    { key: "age", label: "Idade", autoComplete: "off", maxLength: 3 },
    { key: "city", label: "Cidade", autoComplete: "address-level2", maxLength: 100 },
    { key: "team", label: "Equipe (opcional)", autoComplete: "off", maxLength: 120 },
  ] as const;
  return (
    <dialog
      ref={dialog}
      className="race-registration-dialog"
      aria-labelledby={`${id}-title`}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <header>
        <h2 id={`${id}-title`}>Inscrição pelo WhatsApp</h2>
        <button type="button" aria-label="Fechar inscrição" onClick={close}>
          <X size={22} />
        </button>
      </header>
      <div className="race-registration-summary">
        <strong>{race.title}</strong>
        <time dateTime={race.eventDate}>{dateLabel(race.eventDate)}</time>
      </div>
      <form noValidate onSubmit={submit}>
        <div className="race-registration-fields">
          {fields.map(({ key, label, autoComplete, maxLength }) => (
            <label
              key={key}
              className={`race-registration-field race-registration-field-${key}`}
              htmlFor={`${id}-${key}`}
            >
              <span id={`${id}-${key}-label`}>
                {label}
                {key !== "team" && " *"}
              </span>
              <input
                id={`${id}-${key}`}
                name={key}
                type={key === "age" ? "number" : "text"}
                inputMode={key === "age" ? "numeric" : undefined}
                min={key === "age" ? 1 : undefined}
                max={key === "age" ? 120 : undefined}
                step={key === "age" ? 1 : undefined}
                maxLength={maxLength}
                autoComplete={autoComplete}
                required={key !== "team"}
                value={details[key]}
                onChange={(event) => change(key, event.target.value)}
                aria-labelledby={`${id}-${key}-label`}
                aria-invalid={Boolean(errors[key])}
                aria-describedby={
                  errors[key]
                    ? `${id}-${key}-error`
                    : key === "team"
                      ? `${id}-team-help`
                      : undefined
                }
              />
              {errors[key] && (
                <small role="alert" id={`${id}-${key}-error`}>
                  {errors[key]}
                </small>
              )}
              {key === "team" && (
                <small id={`${id}-team-help`}>
                  Deixe em branco se não participa de uma equipe.
                </small>
              )}
            </label>
          ))}
        </div>
        {error && (
          <p role="alert" className="race-registration-error">
            {error}
          </p>
        )}
        <button type="submit" className="race-registration-send">
          Enviar para o WhatsApp <ArrowUpRight size={18} />
        </button>
        <p className="race-registration-note">
          Seus dados serão incluídos na mensagem para o organizador. Revise e confirme o envio no
          WhatsApp.
        </p>
      </form>
    </dialog>
  );
}
