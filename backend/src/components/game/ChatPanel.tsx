"use client";

import { useCallback, useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import { apiFetch } from "@/lib/api/client";
import type { ChatMessageView } from "@/lib/chat/types";
import { Button } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";

const CHAT_POLL_INTERVAL_MS = 2000;
const CHAT_MUTE_EVENT = "ttt-chat-mute-change";
const QUICK_MESSAGES = ["Good game!", "Nice move", "Well played", "Oops", "🙂", "👏"];

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Could not send the message. Please try again.";
}

function useMutedOpponentMessages(gameId: string) {
  const storageKey = `ttt-chat-muted:${gameId}`;

  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      const onStorage = (event: StorageEvent) => {
        if (event.key === storageKey) onStoreChange();
      };
      const onLocalChange = (event: Event) => {
        if ((event as CustomEvent<string>).detail === storageKey) onStoreChange();
      };

      window.addEventListener("storage", onStorage);
      window.addEventListener(CHAT_MUTE_EVENT, onLocalChange);
      return () => {
        window.removeEventListener("storage", onStorage);
        window.removeEventListener(CHAT_MUTE_EVENT, onLocalChange);
      };
    },
    [storageKey],
  );
  const getSnapshot = useCallback(
    () => window.localStorage.getItem(storageKey) === "true",
    [storageKey],
  );
  const muted = useSyncExternalStore(subscribe, getSnapshot, () => false);

  const setMuted = useCallback(
    (next: boolean) => {
      window.localStorage.setItem(storageKey, String(next));
      window.dispatchEvent(new CustomEvent(CHAT_MUTE_EVENT, { detail: storageKey }));
    },
    [storageKey],
  );

  return { muted, setMuted };
}

export function ChatPanel({ gameId }: { gameId: string }) {
  const [messages, setMessages] = useState<ChatMessageView[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const { muted, setMuted } = useMutedOpponentMessages(gameId);
  const [reported, setReported] = useState<Set<string>>(() => new Set());
  const [reportingId, setReportingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let timer: number | undefined;

    async function pollMessages() {
      try {
        const next = await apiFetch<ChatMessageView[]>(`/games/${encodeURIComponent(gameId)}/chat`);
        if (active) {
          setMessages((current) => {
            const byId = new Map(current.map((message) => [message.id, message]));
            for (const message of next) byId.set(message.id, message);
            return [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
          });
          setReadError(null);
        }
      } catch (error) {
        if (active) setReadError(errorMessage(error));
      } finally {
        if (active) timer = window.setTimeout(pollMessages, CHAT_POLL_INTERVAL_MS);
      }
    }

    void pollMessages();
    return () => {
      active = false;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [gameId]);

  useEffect(() => {
    if (!sendError) return;
    const timer = window.setTimeout(() => setSendError(null), 3000);
    return () => window.clearTimeout(timer);
  }, [sendError]);

  async function sendMessage(text: string, clearInput: boolean) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    setSendError(null);
    setSending(true);
    try {
      const sent = await apiFetch<ChatMessageView>(`/games/${encodeURIComponent(gameId)}/chat`, {
        method: "POST",
        body: JSON.stringify({ text: trimmed }),
      });
      setMessages((current) =>
        current.some((message) => message.id === sent.id)
          ? current
          : [...current, sent].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      );
      if (clearInput) setInput("");
    } catch (error) {
      setSendError(errorMessage(error));
    } finally {
      setSending(false);
    }
  }

  function submitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(input, true);
  }

  async function report(messageId: string) {
    if (reported.has(messageId)) return;
    setReportingId(messageId);
    setSendError(null);
    try {
      await apiFetch(
        `/games/${encodeURIComponent(gameId)}/chat/${encodeURIComponent(messageId)}/report`,
        { method: "POST", body: JSON.stringify({}) },
      );
      setReported((current) => new Set(current).add(messageId));
    } catch (error) {
      setSendError(errorMessage(error));
    } finally {
      setReportingId(null);
    }
  }

  const visibleMessages = muted ? messages.filter((message) => message.isMine) : messages;

  return (
    <section
      className="flex flex-col rounded-lg border border-line bg-surface"
      aria-label="Game chat"
    >
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <h2 className="text-sm font-semibold">Chat</h2>
        <label className="flex items-center gap-2 text-[13px] text-muted">
          <input
            type="checkbox"
            role="switch"
            className="size-4 accent-[var(--ink)]"
            checked={muted}
            onChange={(event) => setMuted(event.currentTarget.checked)}
          />
          Mute opponent
        </label>
      </div>

      <div
        className="h-56 space-y-2.5 overflow-y-auto px-4 py-3 lg:h-72"
        role="log"
        aria-live="polite"
        aria-label="Game chat messages"
      >
        {visibleMessages.length === 0 ? (
          <p className="text-sm text-muted">
            {muted && messages.length > 0 ? "Opponent messages are muted." : "No messages yet."}
          </p>
        ) : (
          visibleMessages.map((message) => (
            <div key={message.id} className={`group flex ${message.isMine ? "justify-end" : ""}`}>
              <div className={`max-w-[85%] ${message.isMine ? "text-right" : ""}`}>
                <p
                  className={`inline-block rounded-lg px-3 py-1.5 text-left text-sm break-words ${
                    message.isMine ? "bg-ink text-paper" : "bg-tint"
                  }`}
                >
                  {message.text}
                </p>
                {!message.isMine && (
                  <p className="mt-0.5 flex gap-2 text-[11px] text-muted">
                    <span>{message.name}</span>
                    {reported.has(message.id) ? (
                      <span>· reported</span>
                    ) : (
                      <button
                        type="button"
                        className="underline-offset-2 hover:text-bad hover:underline sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100"
                        disabled={reportingId === message.id}
                        onClick={() => void report(message.id)}
                      >
                        {reportingId === message.id ? "reporting…" : "report"}
                      </button>
                    )}
                  </p>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <div className="space-y-3 border-t border-line px-4 py-3">
        {readError && (
          <p className="text-[13px] text-bad" role="status">
            Could not load chat: {readError}
          </p>
        )}
        {sendError && (
          <p className="text-[13px] text-bad" role="alert" aria-live="polite">
            {sendError}
          </p>
        )}

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick messages">
          {QUICK_MESSAGES.map((text) => (
            <button
              key={text}
              type="button"
              disabled={sending}
              onClick={() => void sendMessage(text, false)}
              className="h-7 rounded-full border border-line-strong px-2.5 text-[13px] hover:bg-tint disabled:opacity-45"
            >
              {text}
            </button>
          ))}
        </div>

        <form className="flex gap-2" onSubmit={submitMessage}>
          <label htmlFor={`chat-message-${gameId}`} className="sr-only">
            Chat message
          </label>
          <input
            id={`chat-message-${gameId}`}
            type="text"
            maxLength={200}
            autoComplete="off"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Write a message"
            className={inputClass}
          />
          <Button type="submit" disabled={sending || input.trim().length === 0}>
            {sending ? "…" : "Send"}
          </Button>
        </form>
      </div>
    </section>
  );
}
