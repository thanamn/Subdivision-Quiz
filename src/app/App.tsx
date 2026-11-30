import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { promptNames } from "../domain/featureNames";
import type { MatchMode, QuizMode } from "../quiz/quizTypes";
import { EMPTY_FIND_STATS } from "../quiz/quizTypes";
import {
  initialQuizMode,
  initialScope,
  initialTutorialOpen,
  MATCH_MODE_KEY,
  TUTORIAL_KEY,
} from "./storage";
import { readStorage, writeStorage } from "./safeStorage";
import { mergeNativeNames } from "../domain/nativeNames";
import { wikidataIdForFeature } from "../domain/identifiers";
import {
  LARGE_SCOPE_ANSWER_LIST_LIMIT,
  LARGE_SCOPE_FEATURE_THRESHOLD,
  sortedFeaturePreview,
  STANDARD_ANSWER_LIST_LIMIT,
  type CountryCompletionSummary,
} from "./featureLists";
import { useDetailGeometry } from "./useDetailGeometry";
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
import { useQuizTimer } from "../quiz/useQuizTimer";
import QuizMap from "../map/QuizMap";
import {
  buildCountrySummaries,
  buildNameIndex,
  buildCollectionSummaries,
  buildRegionSummaries,
  featureInScope,
  scopeKey,
  scopeLabel,
} from "../geo/index";
import { mediaForFeature } from "../domain/subdivisionMedia";
import type { Scope, SubdivisionFeature } from "../domain/types";

export default function App() {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [scope, setScope] = useState<Scope>(initialScope);
  const [guessed, setGuessed] = useState<Set<string>>(new Set());
  const [recent, setRecent] = useState<SubdivisionFeature[]>([]);
  const [notice, setNotice] = useState("Loading map data...");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [gaveUp, setGaveUp] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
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
  const cancelPendingConfirm = useCallback(() => setPendingConfirm(null), []);
  const {
    allFeatures: worldFeatures,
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
  const shouldLoadSubdivisionMedia =
    quizMode === "find" ||
    guessed.size > 0 ||
    revealedIds.size > 0 ||
    recent.length > 0;

  const subdivisionMediaLookup = useSubdivisionMedia(shouldLoadSubdivisionMedia);

  const countries = useMemo(() => buildCountrySummaries(allFeatures), [allFeatures]);
  const regions = useMemo(() => buildRegionSummaries(allFeatures), [allFeatures]);
  const collections = useMemo(() => buildCollectionSummaries(allFeatures), [allFeatures]);
  const scopedFeatures = useMemo(
    () => allFeatures.filter((feature) => featureInScope(feature, scope)),
    [allFeatures, scope],
  );
  const key = scopeKey(scope);
  const label = scopeLabel(scope, countries);
  const { nativeNameLookup, nativeNamesLoading } = useNativeNames({
    countryRegionLookup,
    label,
    scope,
    scopeKey: key,
    scopedFeatures,
    setNotice,
  });

  const activeFeatures = useMemo(
    () =>
      scopedFeatures.map((feature) => {
        const qid = wikidataIdForFeature(feature);
        return qid ? mergeNativeNames(feature, nativeNameLookup[qid] || []) : feature;
      }),
    [nativeNameLookup, scopedFeatures],
  );
  const activeNameIndex = useMemo(() => buildNameIndex(activeFeatures), [activeFeatures]);
  const currentProgressKey = progressStorageKey(key, quizMode);
  const total = activeFeatures.length;
  const completedIds = useMemo(() => {
    if (quizMode === "type") {
      return guessed;
    }

    return new Set([...guessed, ...revealedIds]);
  }, [guessed, quizMode, revealedIds]);
  const missingCount = Math.max(0, total - completedIds.size);
  const answerListLimit =
    total > LARGE_SCOPE_FEATURE_THRESHOLD
      ? LARGE_SCOPE_ANSWER_LIST_LIMIT
      : STANDARD_ANSWER_LIST_LIMIT;
  const missingPreviewFeatures = useMemo(
    () =>
      sortedFeaturePreview(
        activeFeatures,
        (feature) => !completedIds.has(feature.properties.id),
        answerListLimit,
      ),
    [activeFeatures, answerListLimit, completedIds],
  );
  const completedReviewCount = useMemo(
    () =>
      activeFeatures.reduce((count, feature) => {
        const id = feature.properties.id;
        const isCompleted =
          quizMode === "find"
            ? guessed.has(id) || revealedIds.has(id)
            : guessed.has(id);

        return count + (isCompleted ? 1 : 0);
      }, 0),
    [activeFeatures, guessed, quizMode, revealedIds],
  );
  const completedReviewPreviewFeatures = useMemo(
    () =>
      sortedFeaturePreview(
        activeFeatures,
        (feature) => {
          const id = feature.properties.id;
          return quizMode === "find"
            ? guessed.has(id) || revealedIds.has(id)
            : guessed.has(id);
        },
        answerListLimit,
      ),
    [activeFeatures, answerListLimit, guessed, quizMode, revealedIds],
  );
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
  const complete = total > 0 && completedIds.size >= total;
  const { elapsed, resetQuizTimer, restoreQuizTimer, startQuizTimer } =
    useQuizTimer(complete);
  const typeQuiz = useTypeQuiz({
    activeNameIndex,
    guessed,
    inputRef,
    matchMode,
    setActiveId,
    setGuessed,
    setNotice,
    setRecent,
    startQuizTimer,
  });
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
  const prompt = promptNames(findQuiz.currentTarget);
  const currentTargetMedia = mediaForFeature(findQuiz.currentTarget, subdivisionMediaLookup);
  const findPromptTitle = gaveUp ? "Quiz ended" : complete ? "Complete" : prompt.primary;
  const findPromptDetail = gaveUp
    ? "The remaining subdivisions are revealed on the map and in Missing."
    : complete
      ? "Every subdivision in this quiz is completed."
      : prompt.secondary;
  const percent = total ? Math.round((completedIds.size / total) * 1000) / 10 : 0;
  const visibleNotice = complete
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
    countryCompletionSummaries,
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
    if (quizMode === "type" && window.matchMedia("(min-width: 720px)").matches) {
      inputRef.current?.focus();
    }
  }, [key, quizMode]);

  function giveUpQuiz() {
    setPendingConfirm("giveUp");
  }

  function performGiveUp() {
    setGaveUp(true);
    setActivityOpen(true);
    if (quizMode === "find") {
      findQuiz.giveUpFindQuiz();
      return;
    }

    setNotice("Quiz ended. Missing answers are revealed.");
  }

  async function shareResult() {
    const text =
      quizMode === "find"
        ? `I completed ${completedIds.size.toLocaleString()} of ${total.toLocaleString()} first-level subdivisions in ${label} (${percent}%). Correct clicks: ${guessed.size.toLocaleString()}; revealed: ${revealedIds.size.toLocaleString()}; wrong clicks: ${findQuiz.findStats.wrong.toLocaleString()}; hints: ${findQuiz.findStats.hints.toLocaleString()}.`
        : `I named ${guessed.size.toLocaleString()} of ${total.toLocaleString()} first-level subdivisions in ${label} (${percent}%).`;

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
        ? completedIds.size ||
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
    setCompletionOpen(false);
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
      {completionOpen && complete ? (
        <CompletionCard
          completed={completedIds.size}
          elapsed={elapsed}
          findStats={findQuiz.findStats}
          label={label}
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
        openTutorial={() => setShowTutorial(true)}
        quizMode={quizMode}
        regions={regions}
        scope={scope}
        setQuizMode={setQuizMode}
        setScope={setScope}
        shareResult={shareResult}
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
                  completedCount={quizMode === "find" ? completedIds.size : guessed.size}
                  countries={countries}
                  elapsed={elapsed}
                  findStats={findQuiz.findStats}
                  collections={collections}
                  label={label}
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
                        restartQuiz={restartQuiz}
                      />
                    ) : (
                      <FindActions
                        complete={complete}
                        completedCount={completedIds.size}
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
                    <NoticeBar notice={visibleNotice} />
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
                focusFeatureId={findQuiz.mapFocusRequest?.id || null}
                focusRequestNonce={findQuiz.mapFocusRequest?.nonce || 0}
                hintLevel={findQuiz.hintLevel}
                onHover={setActiveId}
                onFeatureClick={findQuiz.handleFeatureClick}
              />
            </div>
          )}
        </section>

        <SidePanel
          complete={complete}
          completedReviewCount={completedReviewCount}
          completedReviewPreviewFeatures={completedReviewPreviewFeatures}
          gaveUp={gaveUp}
          mediaLookup={subdivisionMediaLookup}
          missingCount={missingCount}
          missingPreviewFeatures={missingPreviewFeatures}
          quizMode={quizMode}
          onClose={() => setActivityOpen(false)}
          open={activityOpen}
          setActiveId={setActiveId}
          total={total}
          wrongClickFeatures={findQuiz.wrongClickFeatures}
        />
      </main>
    </div>
  );
}
