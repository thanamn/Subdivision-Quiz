import { CircleHelp, Globe2, Moon, Share2, Sun } from "lucide-react";
import type { Theme } from "../app/storage";
import type { CollectionSummary, CountrySummary, RegionSummary, Scope } from "../domain/types";
import type { QuizMode } from "../quiz/quizTypes";
import { ScopePicker } from "./ScopePicker";

export function TopBar({
  collections,
  countries,
  openTutorial,
  quizMode,
  regions,
  scope,
  setQuizMode,
  setScope,
  setTheme,
  shareResult,
  theme,
}: {
  collections: CollectionSummary[];
  countries: CountrySummary[];
  openTutorial: () => void;
  quizMode: QuizMode;
  regions: RegionSummary[];
  scope: Scope;
  setQuizMode: (mode: QuizMode) => void;
  setScope: (scope: Scope) => void;
  setTheme: (theme: Theme) => void;
  shareResult: () => void;
  theme: Theme;
}) {
  return (
    <header className="topbar">
      <a className="brand" href="./" aria-label="Subdivision Quiz home">
        <span className="brand-mark" aria-hidden="true">
          <Globe2 size={20} />
        </span>
        <h1>Subdivision Quiz</h1>
      </a>

      <ScopePicker
        collections={collections}
        countries={countries}
        quizMode={quizMode}
        regions={regions}
        scope={scope}
        setQuizMode={setQuizMode}
        setScope={setScope}
      />

      <div className="top-actions">
        <button
          type="button"
          className="icon-button"
          aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
          title={theme === "dark" ? "Light theme" : "Dark theme"}
          aria-pressed={theme === "dark"}
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        >
          {theme === "dark" ? (
            <Sun size={18} aria-hidden="true" />
          ) : (
            <Moon size={18} aria-hidden="true" />
          )}
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="How to play"
          title="How to play"
          onClick={openTutorial}
        >
          <CircleHelp size={18} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="Share result"
          title="Share result"
          onClick={shareResult}
        >
          <Share2 size={18} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
