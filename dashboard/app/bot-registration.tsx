"use client";

import { useEffect, useRef, useState } from "react";
import { api, RequestError } from "../lib/client.ts";
import { validateBotRegistrationInput } from "../lib/form-validation.ts";
import {
  AnimatedNotice,
  GothicButton,
} from "./components/gothic-primitives.tsx";

export default function BotRegistration({
  tenant,
  onSaving,
  onCreated,
  onExpired,
}: {
  tenant: string;
  onSaving: (value: boolean) => void;
  onCreated: () => void;
  onExpired: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState("");
  const mounted = useRef(true);
  const inFlight = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      onSaving(false);
    };
  }, [onSaving]);

  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || uncertain) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const name = values.get("name");
    const token = values.get("token");
    form.reset();
    if (typeof name !== "string" || typeof token !== "string") {
      setError("Enter a name and a valid bot token.");
      return;
    }
    const validationError = validateBotRegistrationInput(name, token);
    if (validationError) {
      setError(validationError);
      return;
    }
    inFlight.current = true;
    setSaving(true);
    onSaving(true);
    setError("");
    try {
      await api(`/api/bot-registration?tenant=${tenant}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, token }),
      });
      if (mounted.current) onCreated();
    } catch (reason) {
      if (!mounted.current) return;
      if (reason instanceof RequestError && reason.status === 401) onExpired();
      else if (
        reason instanceof RequestError &&
        [400, 403, 404, 409, 429].includes(reason.status)
      )
        setError(
          reason.status === 409
            ? "This bot is already registered."
            : "Registration was rejected. Check access and details before trying again.",
        );
      else {
        setUncertain(true);
        setError(
          "Registration could not be confirmed. Refresh the bot list before trying again.",
        );
      }
    } finally {
      inFlight.current = false;
      if (mounted.current) {
        setSaving(false);
        onSaving(false);
      }
    }
  }

  return (
    <form
      className="usage-form"
      onSubmit={submit}
      autoComplete="off"
      noValidate
    >
      <label>
        Bot name
        <input
          name="name"
          maxLength={256}
          required
          disabled={saving || uncertain}
        />
      </label>
      <label>
        Telegram bot token
        <input
          name="token"
          type="password"
          maxLength={256}
          required
          autoComplete="off"
          disabled={saving || uncertain}
        />
      </label>
      <GothicButton
        type="submit"
        className="refresh"
        disabled={saving || uncertain}
      >
        {saving ? "Registering…" : "Register bot"}
      </GothicButton>
      <p className="usage-bot-id">
        Registration verifies the token. It does not configure a webhook.
      </p>
      {error && (
        <div className="usage-bot-id">
          <AnimatedNotice
            idKey={`bot-reg-${error}`}
            role="alert"
            className="notice error"
          >
            {error}
          </AnimatedNotice>
        </div>
      )}
    </form>
  );
}
