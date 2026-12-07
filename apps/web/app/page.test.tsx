import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import LandingPage from "./page";

describe("LandingPage (M0/M1)", () => {
  it("shows the private-prototype notice", () => {
    render(<LandingPage />);
    expect(screen.getByRole("note")).toHaveTextContent(/private mvp prototype/i);
  });

  it("links signup to the real guardian signup page (M1)", () => {
    render(<LandingPage />);
    const signup = screen.getByRole("link", { name: /create a guardian account/i });
    expect(signup).toHaveAttribute("href", "/signup");
  });

  it("still marks unbuilt features (lesson content) as disabled", () => {
    render(<LandingPage />);
    const sampleSkill = screen.getByText(/see a sample skill/i);
    expect(sampleSkill).toHaveAttribute("aria-disabled", "true");
  });

  it("renders no coaching, medical, or pitching-limit claims", () => {
    render(<LandingPage />);
    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(/pitch count/i);
    expect(text).not.toMatch(/safe to throw/i);
    expect(text).not.toMatch(/cures|treats|diagnos/i);
  });
});
