"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { LessonChapter, LessonInstructor } from "@/lib/lessons";

// Instructor-led lesson player — references/design/README.md. Built from an
// AI-generated concept mockup (references/design/coach_lesson_concept.png)
// that is reference art only, never shipped or linked from the app. Per
// that handoff's own instructions: no fabricated video playback, no real
// photo or voice of any person, and every control here is wired to real
// state, not a static screenshot. Narration reuses the same browser
// speechSynthesis approach as LessonAudioPlayer (M2) — chapter-scoped
// instead of one long blob, so chapter navigation and the checklist can
// track actual playback position instead of just looking like they do.
export function LessonChapterPlayer({ chapters, instructor }: { chapters: LessonChapter[]; instructor?: LessonInstructor }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [unsupported, setUnsupported] = useState(false);
  const [captionsOn, setCaptionsOn] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [rate, setRate] = useState(1);
  const [volume, setVolume] = useState(1);
  const [fullscreenUnsupported, setFullscreenUnsupported] = useState(false);
  const mediaPaneRef = useRef<HTMLDivElement>(null);

  const current = chapters[currentIndex];
  const fullTranscript = useMemo(() => chapters.map((chapter) => chapter.narration).join(" "), [chapters]);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  function speak(index: number) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setUnsupported(true);
      return;
    }
    const chapter = chapters[index];
    if (!chapter) return;
    const utterance = new SpeechSynthesisUtterance(chapter.narration);
    utterance.rate = rate;
    utterance.volume = volume;
    utterance.onend = () => {
      if (index < chapters.length - 1) {
        setCurrentIndex(index + 1);
        speak(index + 1);
      } else {
        setPlaying(false);
      }
    };
    utterance.onerror = () => setPlaying(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    setPlaying(true);
  }

  function handlePlay() {
    speak(currentIndex);
  }

  function handlePause() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setPlaying(false);
  }

  function goToChapter(index: number) {
    const wasPlaying = playing;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setCurrentIndex(index);
    if (wasPlaying) speak(index);
  }

  async function toggleFullscreen() {
    const pane = mediaPaneRef.current;
    if (!pane || typeof document === "undefined" || !document.fullscreenEnabled) {
      setFullscreenUnsupported(true);
      return;
    }
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await pane.requestFullscreen();
    }
  }

  const checklistChapters = chapters.filter((chapter) => chapter.checklist);

  return (
    <section className="chapter-player">
      <h2>Lesson video (demonstration placeholder)</h2>

      <div className="chapter-player-layout">
        <div className="chapter-player-media" ref={mediaPaneRef}>
          <div className="chapter-player-media-placeholder">
            <p className="muted">
              No recorded instructor video yet — this prototype has no licensed demonstration footage. Audio
              narration and the transcript below cover the same content instead.
            </p>
            {instructor ? (
              <p className="chapter-instructor">
                <strong>{instructor.name}</strong>
                <br />
                {instructor.title}
                {instructor.isPlaceholder ? (
                  <>
                    <br />
                    <span className="muted">(placeholder instructor — not a real person)</span>
                  </>
                ) : null}
              </p>
            ) : null}
          </div>
          {captionsOn && playing ? (
            <p className="chapter-caption" aria-live="polite">
              {current?.narration}
            </p>
          ) : null}
        </div>

        {checklistChapters.length > 0 ? (
          <ul className="chapter-checklist">
            {checklistChapters.map((chapter) => {
              const chapterIndex = chapters.indexOf(chapter);
              const reached = chapterIndex <= currentIndex;
              return (
                <li key={chapter.id} className={reached ? "chapter-checklist-item checked" : "chapter-checklist-item"}>
                  <span aria-hidden="true">{reached ? "✅" : "☐"}</span> <strong>{chapter.checklist!.title}</strong>
                  <p>{chapter.checklist!.description}</p>
                  {chapter.checklist!.handednessNote ? (
                    <p className="muted">{chapter.checklist!.handednessNote}</p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>

      <div className="chapter-player-controls">
        <button
          type="button"
          className="button button-primary audio-toggle"
          onClick={playing ? handlePause : handlePlay}
          aria-pressed={playing}
        >
          {playing ? "Pause" : "Play"}
        </button>
        <button
          type="button"
          className="button button-secondary"
          onClick={() => setCaptionsOn((value) => !value)}
          aria-pressed={captionsOn}
        >
          Captions (CC): {captionsOn ? "On" : "Off"}
        </button>
        <button type="button" className="button button-secondary" onClick={() => setSettingsOpen((value) => !value)}>
          Settings
        </button>
        <button type="button" className="button button-secondary" onClick={toggleFullscreen}>
          Fullscreen
        </button>
      </div>

      {unsupported ? (
        <p className="muted">Audio playback isn&apos;t supported in this browser. Read the transcript below instead.</p>
      ) : null}
      {fullscreenUnsupported ? <p className="muted">Fullscreen isn&apos;t supported in this browser.</p> : null}

      {settingsOpen ? (
        <div className="chapter-settings" role="group" aria-label="Playback settings">
          <label htmlFor="chapter-rate">Playback speed</label>
          <select id="chapter-rate" value={rate} onChange={(event) => setRate(Number(event.target.value))}>
            <option value="0.75">0.75x</option>
            <option value="1">1x</option>
            <option value="1.25">1.25x</option>
          </select>
          <label htmlFor="chapter-volume">Volume</label>
          <input
            id="chapter-volume"
            type="range"
            min={0}
            max={1}
            step={0.1}
            value={volume}
            onChange={(event) => setVolume(Number(event.target.value))}
          />
        </div>
      ) : null}

      <nav className="chapter-nav" aria-label="Lesson chapters">
        <h3>Lesson chapters</h3>
        <ul>
          {chapters.map((chapter, index) => (
            <li key={chapter.id}>
              <button
                type="button"
                className={index === currentIndex ? "chapter-nav-button current" : "chapter-nav-button"}
                aria-current={index === currentIndex ? "step" : undefined}
                onClick={() => goToChapter(index)}
              >
                {chapter.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div className="chapter-progress" role="progressbar" aria-valuemin={0} aria-valuemax={chapters.length - 1} aria-valuenow={currentIndex}>
        <div className="chapter-progress-fill" style={{ width: `${(currentIndex / Math.max(1, chapters.length - 1)) * 100}%` }} />
      </div>

      {/* Full transcript, always visible — same "never audio-only"
          accessibility rule as LessonAudioPlayer. */}
      <details className="transcript" open>
        <summary>Full transcript</summary>
        <p>{fullTranscript}</p>
      </details>
    </section>
  );
}
