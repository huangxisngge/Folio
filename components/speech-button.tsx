"use client";

import { useEffect, useState } from "react";
import { Square, Volume2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function SpeechButton({
  text,
  className,
  label,
  compact = false,
}: {
  text: string;
  className?: string;
  label?: string;
  compact?: boolean;
}) {
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => {
    return () => window.speechSynthesis?.cancel();
  }, []);

  function toggle() {
    if (!("speechSynthesis" in window) || !text.trim()) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = 0.9;
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find(
      (item) =>
        item.lang === "en-US" &&
        /natural|samantha|aria|jenny|google/i.test(item.name),
    );
    if (voice) utterance.voice = voice;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  return (
    <button
      aria-label={label ?? "朗读"}
      className={cn(compact ? "icon-button" : "button button-ghost button-small", className)}
      onClick={toggle}
      title={label ?? "朗读"}
      type="button"
    >
      {speaking ? <Square size={14} /> : <Volume2 size={15} />}
      {!compact && <span>{speaking ? "停止" : label ?? "朗读"}</span>}
    </button>
  );
}
