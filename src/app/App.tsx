import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { promptNames } from "../domain/featureNames";
import type { FindStats, MatchMode, QuizMode } from "../quiz/quizTypes";
import { EMPTY_FIND_STATS } from "../quiz/quizTypes";
import {
  initialQuizMode,
  initialScope,
  initialSpellingHelp,
  initialTheme,
  initialTutorialOpen,
  MATCH_MODE_KEY,
  SPELLING_HELP_KEY,
  THEME_KEY,
  TUTORIAL_KEY,
} from "./storage";
import { readStorage, writeStorage } from "./safeStorage";
import { mergeNativeNames } from "../domain/nativeNames";
import { wikidataIdForFeature } from "../domain/identifiers";
import type { CountryCompletionSummary } from "./featureLists";
import { useDetailGeometry } from "./useDetailGeometry";
import { useCountryLevel } from "./useCountryLevel";
import { useCompletionEffects } from "./useCompletionEffects";
import { useNativeNames } from "./useNativeNames";
import { usePersistedPreferences } from "./usePersistedPreferences";
import { useSubdivisionData, useSubdivisionMedia } from "./useSubdivisionData";
import { CompletionCard } from "../components/CompletionCard";
import { CompletionConfetti } from "../components/CompletionConfetti";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { NoticeBar } from "../components/NoticeBar";
import { ProgressStats } from "../components/ProgressStats";
import { SidePanel } from "../components/SidePanel";
import { SubdivisionMediaThumbnail } from "../components/SubdivisionMediaPreview";
import { TutorialOverlay } from "../components/TutorialOverlay";
import { TopBar } from "../components/TopBar";
import { FindActions } from "../quiz/find/FindActions";
import { FindPrompt } from "../quiz/find/FindPrompt";
import { useFindQuiz } from "../quiz/find/useFindQuiz";
import { AmbiguousMatches } from "../quiz/type/AmbiguousMatches";
import { TypeActions, TypeMatchModeSwitch } from "../quiz/type/TypeActions";
import { TypeGuessForm } from "../quiz/type/TypeGuessForm";
import { useTypeQuiz } from "../quiz/type/useTypeQuiz";
import {
  clearProgress,
  loadElapsed,
  loadProgress,
  progressStorageKey,
  saveElapsed,
  saveProgress,
} from "../quiz/progressStorage";
import { formatDuration, useQuizTimer } from "../quiz/useQuizTimer";
import QuizMap from "../map/QuizMap";
import { shareResultImage } from "../share/resultCard";
import {
  buildCountrySummaries,
  buildNameIndex,
  buildCollectionSummaries,
  buildRegionSummaries,
  byCountryThenName,
  featureInScope,
  scopeKey,
  scopeLabel,
  scopeLevelLabel,
} from "../geo/index";
import { mediaForFeature } from "../domain/subdivisionMedia";
import type { Scope, SubdivisionFeature } from "../domain/types";

export default function App() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const normalTimerRef = useRef<{ elapsed: number; running: boolean } | null>(null);

  const [scope, setScope] = useState<Scope>(initialScope);
  const [guessed, setGuessed] = useState<Set<string>>(new Set());
  const [recent, setRecent] = useState<SubdivisionFeature[]>([]);
  const [notice, setNotice] = useState("Loading map data...");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [gaveUp, setGaveUp] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  const [practiceIds, setPracticeIds] = useState<Set<string> | null>(null);
  const [practiceBaseline, setPracticeBaseline] = useState<FindStats | null>(null);
  const [reviewFocus, setReviewFocus] = useState<{ id: string; nonce: number } | null>(
    null,
  );
  const [quizMode, setQuizMode] = useState<QuizMode>(initialQuizMode);
  const [matchMode, setMatchMode] = useState<MatchMode>(() => {
    if (typeof window === "undefined") {
      return "single";
    }
    return readStorage(MATCH_MODE_KEY) === "all" ? "all" : "single";
  });
  const [revealedIds, setRevealedIds] = useState<Set<string>>(new Set());
  const [progressReady, setProgressReady] = useState(false);
  const [progressKey, setProgressKey] = useState<string | null>(null);
  const [showTutorial, setShowTutorial] = useState(initialTutorialOpen);
  const [pendingConfirm, setPendingConfirm] = useState<"giveUp" | "restart" | null>(
    null,
  );
  const [completionOpen, setCompletionOpen] = useState(false);
  const [theme, setTheme] = useState(initialTheme);
  const [spellingHelp, setSpellingHelp] = useState(initialSpellingHelp);
  const cancelPendingConfirm = useCallback(() => setPendingConfirm(null), []);
  const {
    allFeatures: worldFeatures,
    countryLevels,
    countryRegionLookup,
    detailChunks,
    loadingError,
  } = useSubdivisionData(setNotice);
  const allFeatures = useDetailGeometry({
    chunks: detailChunks,
    countryRegionLookup,
    features: worldFeatures,
    scope,
  });
  const countryLevel = useCountryLevel({
    countryLevels,
    countryRegionLookup,
    scope,
  });
  const countries = useMemo(() => buildCountrySummaries(allFeatures), [allFeatures]);
  const regions = useMemo(() => buildRegionSummaries(allFeatures), [allFeatures]);
  const collections = useMemo(() => buildCollectionSummaries(allFeatures), [allFeatures]);
  const scopedFeatures = useMemo(() => {
    if (scope.kind === "country" && countryLevel.level?.chunk) {
      return countryLevel.features ?? [];
    }

    return allFeatures.filter((feature) => featureInScope(feature, scope));
  }, [allFeatures, countryLevel.features, countryLevel.level?.chunk, scope]);
  const key = scopeKey(scope);
  const baseLabel = scopeLabel(scope, countries);
  const levelLabel = scopeLevelLabel(scope, countryLevels);
  const label = levelLabel ? `${baseLabel} · ${levelLabel}` : baseLabel;

  useEffect(() => {
    if (scope.kind !== "country" || !scope.level || !Object.keys(countryLevels).length) {
      return;
    }

    const config = countryLevels[scope.value];
    if (!config?.levels.some((level) => level.id === scope.level)) {
      setScope({ kind: "country", value: scope.value });
    }
  }, [countryLevels, scope, setScope]);
  const { nativeNameLookup, nativeNamesLoading } = useNativeNames({
    countryRegionLookup,
    label,
    scope,
    scopeKey: key,
    scopedFeatures,
    setNotice,
  });

  const activeFeatures = useMemo(() => {
    const withNames = scopedFeatures.map((feature) => {
      const qid = wikidataIdForFeature(feature);
      return qid ? mergeNativeNames(feature, nativeNameLookup[qid] || []) : feature;
    });

    return practiceIds
      ? withNames.filter((feature) => practiceIds.has(feature.properties.id))
      : withNames;
  }, [nativeNameLookup, practiceIds, scopedFeatures]);
  const activeNameIndex = useMemo(() => buildNameIndex(activeFeatures), [activeFeatures]);
  const currentProgressKey = progressStorageKey(key, quizMode);
  const total = activeFeatures.length;
  const completedIds = useMemo(() => {
    if (quizMode === "type") {
      return guessed;
    }

    return new Set([...guessed, ...revealedIds]);
  }, [guessed, quizMode, revealedIds]);
  const completedActiveCount = useMemo(
    () =>
      activeFeatures.reduce(
        (count, feature) => count + (completedIds.has(feature.properties.id) ? 1 : 0),
        0,
      ),
    [activeFeatures, completedIds],
  );
  const missingCount = Math.max(0, total - completedActiveCount);
  const completedReviewCount = completedActiveCount;
  // The drawer filters and searches the full list; it renders a page at a time.
  const completedReviewFeatures = useMemo(() => {
    if (!activityOpen) {
      return [];
    }
    return activeFeatures
      .filter((feature) => completedIds.has(feature.properties.id))
      .sort(byCountryThenName);
  }, [activeFeatures, activityOpen, completedIds]);
  const missingFeatures = useMemo(() => {
    if (!activityOpen) {
      return [];
    }
    return activeFeatures
      .filter((feature) => !completedIds.has(feature.properties.id))
      .sort(byCountryThenName);
  }, [activeFeatures, activityOpen, completedIds]);
  const countryCompletionSummaries = useMemo(() => {
    const countrySummaries = new Map<string, CountryCompletionSummary>();

    for (const feature of activeFeatures) {
      const { countryCode, country, id } = feature.properties;
      const current = countrySummaries.get(countryCode);
      if (current) {
        current.total += 1;
        current.completed += completedIds.has(id) ? 1 : 0;
        continue;
      }

      countrySummaries.set(countryCode, {
        code: countryCode,
        completed: completedIds.has(id) ? 1 : 0,
        name: country,
        total: 1,
      });
    }

    return [...countrySummaries.values()];
  }, [activeFeatures, completedIds]);
  const complete = total > 0 && completedActiveCount >= total;
  const {
    elapsed,
    resetQuizTimer,
    restoreQuizTimer,
    running: normalTimerRunning,
    startQuizTimer,
  } = useQuizTimer(complete);
  const practiceTimer = useQuizTimer(complete);
  const typeQuiz = useTypeQuiz({
    activeNameIndex,
    guessed,
    inputRef,
    matchMode,
    setActiveId,
    setGuessed,
    setNotice,
    setRecent,
    spellingHelp,
    startQuizTimer,
  });
  const shouldLoadSubdivisionMedia =
    quizMode === "find" ||
    guessed.size > 0 ||
    revealedIds.size > 0 ||
    recent.length > 0 ||
    Boolean(typeQuiz.feedback?.featureId);
  const subdivisionMediaLookup = useSubdivisionMedia(shouldLoadSubdivisionMedia);
  const previewFeature = typeQuiz.feedback?.featureId
    ? activeFeatures.find(
        (feature) => feature.properties.id === typeQuiz.feedback?.featureId,
      )
    : undefined;
  const previewMedia = mediaForFeature(previewFeature, subdivisionMediaLookup);
  const noticeFeature =
    quizMode === "type" &&
    (!typeQuiz.feedback || typeQuiz.feedback.kind === "success")
      ? recent[0]
      : undefined;
  const noticeMedia = mediaForFeature(noticeFeature, subdivisionMediaLookup);

  const findQuiz = useFindQuiz({
    activeFeatures,
    complete,
    completedIds,
    gaveUp,
    quizMode,
    setActiveId,
    setGuessed,
    setNotice,
    setRecent,
    setRevealedIds,
    startQuizTimer,
  });
  const practiceActive = Boolean(practiceIds);
  const displayElapsed = practiceActive ? practiceTimer.elapsed : elapsed;
  const displayFindStats: FindStats =
    practiceActive && practiceBaseline
      ? {
          hints: Math.max(0, findQuiz.findStats.hints - practiceBaseline.hints),
          reveals: Math.max(0, findQuiz.findStats.reveals - practiceBaseline.reveals),
          skips: Math.max(0, findQuiz.findStats.skips - practiceBaseline.skips),
          wrong: Math.max(0, findQuiz.findStats.wrong - practiceBaseline.wrong),
        }
      : findQuiz.findStats;
  const mapFocus =
    reviewFocus &&
    (!findQuiz.mapFocusRequest || reviewFocus.nonce > findQuiz.mapFocusRequest.nonce)
      ? reviewFocus
      : findQuiz.mapFocusRequest;
  const prompt = promptNames(findQuiz.currentTarget);
  const currentTargetMedia = mediaForFeature(findQuiz.currentTarget, subdivisionMediaLookup);
  const findPromptTitle = gaveUp ? "Quiz ended" : complete ? "Complete" : prompt.primary;
  const findPromptDetail = gaveUp
    ? "The remaining subdivisions are revealed on the map and in Missing."
    : complete
      ? "Every subdivision in this quiz is completed."
      : prompt.secondary;
  const percent = total ? Math.round((completedActiveCount / total) * 1000) / 10 : 0;
  const displayLabel = practiceIds ? `Practice · ${label}` : label;
  const visibleNotice = countryLevel.error
    ? countryLevel.error
    : countryLevel.loading
      ? `Loading ${countryLevel.level?.label.toLowerCase() || "level"}...`
      : complete
        ? "Complete. Every visible subdivision is completed."
        : nativeNamesLoading
          ? `Loading native names for ${label}...`
          : notice;
  const sourceSupplementalNameCount = useMemo(
    () =>
      scopedFeatures.filter(
        (feature) =>
          feature.properties.localNames.length || feature.properties.nativeNames.length,
      ).length,
    [scopedFeatures],
  );

  usePersistedPreferences({ matchMode, quizMode, scope });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    writeStorage(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    writeStorage(SPELLING_HELP_KEY, spellingHelp ? "1" : "0");
  }, [spellingHelp]);

  useEffect(() => {
    function handlePopState() {
      setScope(initialScope());
      setQuizMode(initialQuizMode());
    }

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    if (total) {
      setNotice(
        sourceSupplementalNameCount
          ? quizMode === "find"
            ? `Click mode ready for ${label}.`
            : `Ready for ${label}.`
          : `Ready for ${label}. No local or native names are available in the source data.`,
      );
    }
  }, [key, label, quizMode, sourceSupplementalNameCount, total]);

  const { clearCountryGlow, completedCountryGlow, confettiRun } = useCompletionEffects({
    complete,
    countryCompletionSummaries: practiceIds ? [] : countryCompletionSummaries,
    currentProgressKey,
    gaveUp,
    progressKey,
    progressReady,
    scopeKind: scope.kind,
    setNotice,
    total,
  });

  useEffect(() => {
    if (confettiRun) {
      setCompletionOpen(true);
    }
  }, [confettiRun]);

  useEffect(() => {
    setProgressReady(false);
    setGaveUp(false);
    setActivityOpen(false);
    setCompletionOpen(false);
    normalTimerRef.current = null;
    setPracticeIds(null);
    setPracticeBaseline(null);
    practiceTimer.resetQuizTimer();
    setReviewFocus(null);
    typeQuiz.resetTypeQuiz();
    setRecent([]);
    setActiveId(null);
    setRevealedIds(new Set());
    clearCountryGlow();
    findQuiz.resetFindQuiz();

    try {
      const loaded = loadProgress(currentProgressKey, quizMode);
      setGuessed(loaded.guessed);
      setRevealedIds(loaded.revealedIds);
      findQuiz.setFindStats(loaded.findStats);
      restoreQuizTimer(
        loaded.hasStarted ? loadElapsed(currentProgressKey) : 0,
        loaded.hasStarted,
      );
    } catch {
      setGuessed(new Set());
      setRevealedIds(new Set());
      findQuiz.setFindStats(EMPTY_FIND_STATS);
      restoreQuizTimer(0, false);
    }

    setProgressKey(currentProgressKey);
    setProgressReady(true);
  }, [clearCountryGlow, currentProgressKey, findQuiz.resetFindQuiz, findQuiz.setFindStats, quizMode, restoreQuizTimer, typeQuiz.resetTypeQuiz]);

  useEffect(() => {
    if (!progressReady || progressKey !== currentProgressKey) {
      return;
    }

    saveProgress({
      findStats: findQuiz.findStats,
      guessed,
      progressKey: currentProgressKey,
      quizMode,
      revealedIds,
    });
  }, [
    currentProgressKey,
    findQuiz.findStats,
    guessed,
    progressKey,
    progressReady,
    quizMode,
    revealedIds,
  ]);

  useEffect(() => {
    if (!progressReady || progressKey !== currentProgressKey) {
      return;
    }

    saveElapsed(currentProgressKey, elapsed);
  }, [currentProgressKey, elapsed, progressKey, progressReady]);

  useEffect(() => {
    if (!progressReady || progressKey !== currentProgressKey) {
      return undefined;
    }

    function handleStorage(event: StorageEvent) {
      if (event.key !== currentProgressKey) {
        return;
      }

      try {
        const loaded = loadProgress(currentProgressKey, quizMode);
        setGuessed(loaded.guessed);
        setRevealedIds(loaded.revealedIds);
        findQuiz.setFindStats(loaded.findStats);
        setNotice("Progress updated from another tab.");
      } catch {
        // A malformed write from another tab leaves this tab unchanged.
      }
    }

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [
    currentProgressKey,
    findQuiz.setFindStats,
    progressKey,
    progressReady,
    quizMode,
  ]);

  useEffect(() => {
    if (quizMode === "type" && window.matchMedia("(min-width: 720px)").matches) {
      inputRef.current?.focus();
    }
  }, [key, quizMode]);

  function giveUpQuiz() {
    setPendingConfirm("giveUp");
  }

  function performGiveUp() {
    setGaveUp(true);
    setActivityOpen(false);
    setCompletionOpen(true);
    if (quizMode === "find") {
      findQuiz.giveUpFindQuiz();
      return;
    }

    setNotice("Quiz ended. Missing answers are revealed.");
  }

  function startPractice() {
    const ids = activeFeatures
      .filter((feature) => !completedIds.has(feature.properties.id))
      .map((feature) => feature.properties.id);
    if (!ids.length) {
      setNotice("Nothing left to practise in this map.");
      return;
    }

    normalTimerRef.current = { elapsed, running: normalTimerRunning };
    restoreQuizTimer(elapsed, false);
    setPracticeIds(new Set(ids));
    setPracticeBaseline(findQuiz.findStats);
    practiceTimer.resetQuizTimer();
    practiceTimer.startQuizTimer();
    setActivityOpen(false);
    setGaveUp(false);
    setActiveId(null);
    setNotice(`Practising ${ids.length} missed subdivision${ids.length === 1 ? "" : "s"}.`);
  }

  function stopPractice() {
    const saved = normalTimerRef.current;
    normalTimerRef.current = null;
    if (saved) {
      restoreQuizTimer(saved.elapsed, saved.running);
    }
    setPracticeIds(null);
    setPracticeBaseline(null);
    practiceTimer.resetQuizTimer();
    setNotice(`Back to ${label}.`);
  }

  function locateReviewFeature(id: string) {
    setActiveId(id);
    setReviewFocus({ id, nonce: Date.now() });
    if (window.matchMedia("(max-width: 720px)").matches) {
      setActivityOpen(false);
    }
  }

  async function shareResult() {
    const text =
      quizMode === "find"
        ? `I completed ${completedActiveCount.toLocaleString()} of ${total.toLocaleString()} subdivisions in ${displayLabel} (${percent}%). Correct clicks: ${guessed.size.toLocaleString()}; revealed: ${revealedIds.size.toLocaleString()}; wrong clicks: ${displayFindStats.wrong.toLocaleString()}; hints: ${displayFindStats.hints.toLocaleString()}.`
        : `I named ${completedActiveCount.toLocaleString()} of ${total.toLocaleString()} subdivisions in ${displayLabel} (${percent}%).`;

    try {
      const result = await shareResultImage({
        completed: completedActiveCount,
        elapsed: formatDuration(displayElapsed),
        features: activeFeatures,
        hints: displayFindStats.hints,
        label: displayLabel,
        percent,
        quizMode,
        total,
      });
      if (result === "shared") {
        setNotice("Result shared.");
        return;
      }
      if (result === "downloaded") {
        setNotice("Result image downloaded.");
        return;
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        return;
      }
    }

    try {
      await navigator.clipboard.writeText(text);
      setNotice("Result copied to clipboard.");
    } catch {
      setNotice(text);
    }
  }

  function restartQuiz() {
    const hasProgress =
      quizMode === "find"
        ? completedActiveCount ||
          findQuiz.findStats.wrong ||
          findQuiz.findStats.hints ||
          findQuiz.findStats.reveals ||
          findQuiz.findStats.skips
        : guessed.size;

    if (hasProgress) {
      setPendingConfirm("restart");
      return;
    }

    performRestart();
  }

  function performRestart() {
    clearProgress(currentProgressKey);
    normalTimerRef.current = null;
    setCompletionOpen(false);
    setPracticeIds(null);
    setPracticeBaseline(null);
    practiceTimer.resetQuizTimer();
    setReviewFocus(null);
    setGuessed(new Set());
    setRevealedIds(new Set());
    findQuiz.resetFindQuiz();
    typeQuiz.resetTypeQuiz();
    setRecent([]);
    setGaveUp(false);
    setActivityOpen(false);
    setActiveId(null);
    resetQuizTimer();
    setNotice("Progress reset.");
  }

  const dismissTutorial = useCallback(() => {
    writeStorage(TUTORIAL_KEY, "1");
    setShowTutorial(false);
    if (quizMode === "type" && window.matchMedia("(min-width: 720px)").matches) {
      window.requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [quizMode]);

  return (
    <div className="app">
      <a className="skip-link" href="#quiz-main">
        Skip to quiz
      </a>
      <CompletionConfetti run={confettiRun} />
      {showTutorial ? <TutorialOverlay dismissTutorial={dismissTutorial} /> : null}
      {pendingConfirm === "giveUp" ? (
        <ConfirmDialog
          title="End this quiz?"
          message={`End the ${label} quiz and reveal the remaining answers?`}
          confirmLabel="End and reveal"
          cancelLabel="Keep playing"
          onCancel={cancelPendingConfirm}
          onConfirm={() => {
            setPendingConfirm(null);
            performGiveUp();
          }}
        />
      ) : null}
      {pendingConfirm === "restart" ? (
        <ConfirmDialog
          title="Reset progress?"
          message={`Restart the ${label} quiz? Your progress in this map will be cleared.`}
          confirmLabel="Reset progress"
          cancelLabel="Keep progress"
          onCancel={cancelPendingConfirm}
          onConfirm={() => {
            setPendingConfirm(null);
            performRestart();
          }}
        />
      ) : null}
      {completionOpen && (complete || gaveUp) ? (
        <CompletionCard
          completed={completedActiveCount}
          elapsed={displayElapsed}
          findStats={displayFindStats}
          gaveUp={gaveUp}
          label={displayLabel}
          onExitPractice={() => {
            setCompletionOpen(false);
            stopPractice();
          }}
          practiceActive={practiceActive}
          onClose={() => setCompletionOpen(false)}
          onRestart={() => {
            setCompletionOpen(false);
            restartQuiz();
          }}
          onReview={() => {
            setCompletionOpen(false);
            setActivityOpen(true);
          }}
          onShare={shareResult}
          percent={percent}
          quizMode={quizMode}
          total={total}
        />
      ) : null}

      <TopBar
        collections={collections}
        countries={countries}
        countryLevels={countryLevels}
        openTutorial={() => setShowTutorial(true)}
        quizMode={quizMode}
        regions={regions}
        scope={scope}
        setQuizMode={setQuizMode}
        setScope={setScope}
        setTheme={setTheme}
        shareResult={shareResult}
        theme={theme}
      />

      <main className="workspace" id="quiz-main" tabIndex={-1}>
        <section className="play-area">
          {loadingError ? (
            <div className="map-stage has-map-error">
              <div className="error-panel">
                <strong>Map data failed to load.</strong>
                <span>{loadingError}</span>
                <button type="button" onClick={() => window.location.reload()}>
                  Try again
                </button>
              </div>
            </div>
          ) : (
            <div className={quizMode === "find" ? "map-stage is-find-stage" : "map-stage"}>
              <div className="map-session-hud">
                <ProgressStats
                  completedCount={completedActiveCount}
                  countries={countries}
                  elapsed={displayElapsed}
                  findStats={displayFindStats}
                  collections={collections}
                  label={displayLabel}
                  onExitPractice={stopPractice}
                  practiceActive={Boolean(practiceIds)}
                  missingCount={missingCount}
                  percent={percent}
                  quizMode={quizMode}
                  reviewCount={completedReviewCount}
                  reviewOpen={activityOpen}
                  regions={regions}
                  scope={scope}
                  sessionActions={
                    quizMode === "type" ? (
                      <TypeActions
                        complete={complete}
                        gaveUp={gaveUp}
                        giveUpQuiz={giveUpQuiz}
                        guessedCount={guessed.size}
                        onToggleSpellingHelp={() =>
                          setSpellingHelp((current) => !current)
                        }
                        restartQuiz={restartQuiz}
                        spellingHelp={spellingHelp}
                      />
                    ) : (
                      <FindActions
                        complete={complete}
                        completedCount={completedActiveCount}
                        currentTarget={findQuiz.currentTarget}
                        findStats={findQuiz.findStats}
                        gaveUp={gaveUp}
                        giveUpQuiz={giveUpQuiz}
                        hintLevel={findQuiz.hintLevel}
                        requestHint={findQuiz.requestHint}
                        restartQuiz={restartQuiz}
                        revealFindTarget={findQuiz.revealFindTarget}
                        skipFindTarget={findQuiz.skipFindTarget}
                      />
                    )
                  }
                  setReviewOpen={setActivityOpen}
                  total={total}
                />
              </div>

              {quizMode === "type" ? (
                <div className="type-map-hud">
                  <div className="quiz-bar">
                    <TypeGuessForm
                      feedback={typeQuiz.feedback}
                      handleQueryChange={typeQuiz.handleQueryChange}
                      inputRef={inputRef}
                      query={typeQuiz.query}
                      submitGuess={typeQuiz.submitGuess}
                    />
                    <TypeMatchModeSwitch matchMode={matchMode} setMatchMode={setMatchMode} />
                    {typeQuiz.feedback?.kind === "preview" &&
                    !typeQuiz.ambiguous.length ? (
                      <div
                        className="notice guess-notice is-preview"
                        role="status"
                        aria-live="polite"
                      >
                        <SubdivisionMediaThumbnail
                          media={previewMedia}
                          name={previewFeature?.properties.name || ""}
                        />
                        <strong>{typeQuiz.feedback.title}</strong>
                        {typeQuiz.feedback.detail ? (
                          <span>{typeQuiz.feedback.detail}</span>
                        ) : null}
                      </div>
                    ) : (
                      <NoticeBar
                        media={noticeMedia}
                        mediaName={noticeFeature?.properties.name}
                        notice={visibleNotice}
                      />
                    )}
                  </div>
                  <AmbiguousMatches
                    addGuesses={typeQuiz.addGuesses}
                    ambiguous={typeQuiz.ambiguous}
                    setActiveId={setActiveId}
                  />
                </div>
              ) : null}

              {quizMode === "find" ? (
                <div className="find-map-hud">
                  <FindPrompt
                    currentTargetMedia={currentTargetMedia}
                    findPromptDetail={findPromptDetail}
                    findPromptTitle={findPromptTitle}
                    hintText={findQuiz.hintText}
                  />
                  <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
                    {visibleNotice}
                  </div>
                </div>
              ) : null}

              <QuizMap
                features={activeFeatures}
                guessed={guessed}
                revealed={gaveUp || complete}
                revealedIds={revealedIds}
                wrongIds={findQuiz.wrongIdSet}
                wrongFlashId={findQuiz.wrongFlashId}
                activeId={activeId}
                completedCountryGlowCodes={completedCountryGlow.codes}
                completedCountryGlowRun={completedCountryGlow.run}
                scope={scope}
                clickable={quizMode === "find" && !complete && !gaveUp}
                currentTargetId={findQuiz.currentTarget?.properties.id || null}
                focusFeatureId={mapFocus?.id || null}
                focusRequestNonce={mapFocus?.nonce || 0}
                hintLevel={findQuiz.hintLevel}
                onHover={setActiveId}
                onFeatureClick={findQuiz.handleFeatureClick}
              />
            </div>
          )}
        </section>

        <SidePanel
          canPractice={completedActiveCount > 0 && missingCount > 0 && !gaveUp}
          complete={complete}
          completedReviewCount={completedReviewCount}
          completedReviewFeatures={completedReviewFeatures}
          gaveUp={gaveUp}
          mediaLookup={subdivisionMediaLookup}
          missingCount={missingCount}
          missingFeatures={missingFeatures}
          quizMode={quizMode}
          onClose={() => setActivityOpen(false)}
          onLocate={locateReviewFeature}
          onPractice={startPractice}
          open={activityOpen}
          revealedIds={revealedIds}
          setActiveId={setActiveId}
          total={total}
          wrongClickFeatures={findQuiz.wrongClickFeatures}
        />
      </main>
    </div>
  );
}
