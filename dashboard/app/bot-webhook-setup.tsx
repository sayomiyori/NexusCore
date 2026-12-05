"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { api, RequestError } from "../lib/client.ts";
import {
  AnimatedNotice,
  GOTHIC_EASE,
  GothicButton,
} from "./components/gothic-primitives.tsx";

export default function BotWebhookSetup({
  tenant,
  bot,
  disabled,
  onExpired,
  onConfigured,
}: {
  tenant: string;
  bot: string;
  disabled: boolean;
  onExpired: () => void;
  onConfigured: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const current = useRef<AbortController | null>(null);
  useEffect(() => () => current.current?.abort(), []);

  function cancel() {
    setConfirming(false);
    setMessage("");
    setError(false);
  }

  async function setup() {
    if (current.current || disabled) return;
    const controller = new AbortController();
    current.current = controller;
    setBusy(true);
    setMessage("");
    setError(false);
    try {
      await api(`/api/bot-webhook-setup?tenant=${tenant}&bot=${bot}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
        signal: controller.signal,
      });
      if (!controller.signal.aborted) {
        setConfirming(false);
        setMessage("Webhook configured. The stored status refreshes now.");
        onConfigured();
      }
    } catch (reason) {
      if (controller.signal.aborted) return;
      if (reason instanceof RequestError && reason.status === 401) onExpired();
      else {
        setError(true);
        setMessage(
          reason instanceof RequestError && reason.status === 409
            ? "The bot state changed. Refresh the inventory and try again."
            : reason instanceof RequestError &&
                [400, 403, 404].includes(reason.status)
              ? reason.message
              : "Webhook setup is unconfirmed. Refresh the bot inventory before retrying.",
        );
      }
    } finally {
      if (!controller.signal.aborted) {
        current.current = null;
        setBusy(false);
      }
    }
  }

  return (
    <div>
      <AnimatePresence mode="wait">
        {confirming ? (
          <motion.div
            key="confirm-setup"
            className="webhook-confirm-box"
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.22, ease: GOTHIC_EASE }}
          >
            <p>This configures the Telegram webhook for this bot.</p>
            <div className="form-actions-row">
              <GothicButton
                type="button"
                className="refresh"
                disabled={busy || disabled}
                onClick={setup}
              >
                {busy ? "Configuring…" : "Confirm setup"}
              </GothicButton>
              <GothicButton
                type="button"
                className="text-button"
                disabled={busy}
                onClick={cancel}
              >
                Cancel
              </GothicButton>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="open-setup"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
          >
            <GothicButton
              type="button"
              className="refresh"
              disabled={busy || disabled}
              onClick={() => {
                setConfirming(true);
                setMessage("");
                setError(false);
              }}
            >
              Configure webhook
            </GothicButton>
          </motion.div>
        )}
      </AnimatePresence>
      {message && (
        <AnimatedNotice
          idKey={`setup-${message}`}
          role={error ? "alert" : "status"}
          className={error ? "notice error" : "notice"}
        >
          {message}
        </AnimatedNotice>
      )}
    </div>
  );
}
