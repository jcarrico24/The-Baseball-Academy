"use client";

import { useEffect, useState } from "react";

// SCREENS_AND_FLOWS.md #7: "large audio Play/Pause, short cues, accessible
// transcript". Audio is the browser's built-in speech synthesis (no
// server-side audio asset exists yet — video_status on every lesson says so
// too). The transcript below is always rendered, not just on request, so
// nothing here is audio-only per the accessibility requirement in the same
// doc, and a browser without speechSynthesis still has everything it needs.
export function LessonAudioPlayer({ script }: { script: string }) {
  const [playing, setPlaying] = useState(false);
  const [unsupported, setUnsupported] = useState(false);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  function handlePlay() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setUnsupported(true);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(script);
    utterance.onend = () => setPlaying(false);
    utterance.onerror = () => setPlaying(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    setPlaying(true);
  }

  function handlePause() {
    window.speechSynthesis.cancel();
    setPlaying(false);
  }

  return (
    <section className="lesson-audio">
      <h2>Coach audio</h2>
      <button
        type="button"
        className="button button-primary audio-toggle"
        onClick={playing ? handlePause : handlePlay}
        aria-pressed={playing}
      >
        {playing ? "Pause" : "Play"}
      </button>
      {unsupported ? (
        <p className="muted">Audio playback isn&apos;t supported in this browser. Read the transcript below instead.</p>
      ) : null}
      {/* Open by default, not just on request — SCREENS_AND_FLOWS.md's "no
          audio-only instructions" means the text shouldn't be hidden behind
          an extra interaction. <details> (rather than a plain <p>) still
          gives a native collapse affordance for anyone who wants it. */}
      <details className="transcript" open>
        <summary>Transcript</summary>
        <p>{script}</p>
      </details>
    </section>
  );
}
