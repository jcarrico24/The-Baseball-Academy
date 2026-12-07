import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { LessonChapter, LessonInstructor } from "@/lib/lessons";
import { LessonChapterPlayer } from "../lesson-chapter-player";

const CHAPTERS: LessonChapter[] = [
  { id: "intro", label: "Intro", narration: "Welcome." },
  {
    id: "stance",
    label: "Stance",
    narration: "Feet shoulder-width apart.",
    checklist: { title: "Stance", description: "Feet about shoulder-width apart." },
  },
  {
    id: "balance",
    label: "Balance",
    narration: "Knees slightly bent.",
    checklist: { title: "Balance", description: "Knees slightly bent, relaxed." },
  },
];

const INSTRUCTOR: LessonInstructor = { name: "Placeholder Instructor", title: "Head instructor", isPlaceholder: true };

// References/design/README.md's "no fabricated playback" rule and the
// checklist-tracks-actual-position requirement are both exercised here
// without touching window.speechSynthesis (jsdom doesn't implement it, and
// this project doesn't mock browser TTS anywhere — see LessonAudioPlayer,
// which has no unit test of its own for the same reason). Everything
// tested below runs from plain button clicks and component state.
describe("LessonChapterPlayer", () => {
  it("never claims a real video is playing, and keeps the full transcript visible by default", () => {
    render(<LessonChapterPlayer chapters={CHAPTERS} instructor={INSTRUCTOR} />);
    expect(screen.getByText(/no recorded instructor video yet/i)).toBeInTheDocument();
    expect(screen.getByText(/placeholder instructor — not a real person/i)).toBeInTheDocument();
    // "Full transcript" is an open <details>, not hidden behind interaction.
    expect(screen.getByText("Welcome. Feet shoulder-width apart. Knees slightly bent.")).toBeVisible();
  });

  it("starts on the first chapter, with no checklist item marked reached yet", () => {
    render(<LessonChapterPlayer chapters={CHAPTERS} instructor={INSTRUCTOR} />);
    expect(screen.getByRole("button", { name: "Intro" })).toHaveAttribute("aria-current", "step");
    const stanceItem = screen.getByText("Stance", { selector: "strong" }).closest("li")!;
    expect(stanceItem.className).not.toContain("checked");
  });

  it("clicking a later chapter updates the active chapter and marks earlier checklist items reached", () => {
    render(<LessonChapterPlayer chapters={CHAPTERS} instructor={INSTRUCTOR} />);
    fireEvent.click(screen.getByRole("button", { name: "Balance" }));

    expect(screen.getByRole("button", { name: "Balance" })).toHaveAttribute("aria-current", "step");
    expect(screen.getByRole("button", { name: "Intro" })).not.toHaveAttribute("aria-current");

    const stanceItem = screen.getByText("Stance", { selector: "strong" }).closest("li")!;
    const balanceItem = screen.getByText("Balance", { selector: "strong" }).closest("li")!;
    expect(stanceItem.className).toContain("checked");
    expect(balanceItem.className).toContain("checked");
  });

  it("toggles captions and the settings panel", () => {
    render(<LessonChapterPlayer chapters={CHAPTERS} instructor={INSTRUCTOR} />);
    const captionsButton = screen.getByRole("button", { name: /captions \(cc\)/i });
    expect(captionsButton).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(captionsButton);
    expect(captionsButton).toHaveAttribute("aria-pressed", "false");

    expect(screen.queryByLabelText("Playback speed")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    expect(screen.getByLabelText("Playback speed")).toBeInTheDocument();
  });

  it("shows an unsupported message if Play is pressed in a browser without speech synthesis (e.g. jsdom)", () => {
    render(<LessonChapterPlayer chapters={CHAPTERS} instructor={INSTRUCTOR} />);
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(screen.getByText(/audio playback isn't supported in this browser/i)).toBeInTheDocument();
  });

  it("renders no checklist panel at all for a lesson with no checklist-bearing chapters", () => {
    const { container } = render(<LessonChapterPlayer chapters={[{ id: "intro", label: "Intro", narration: "Hi." }]} />);
    expect(container.querySelector(".chapter-checklist")).not.toBeInTheDocument();
  });
});
