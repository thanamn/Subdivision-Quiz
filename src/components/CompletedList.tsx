import { Eye, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { normalizeGuess } from "../geo";
import { AnswerListItems } from "./AnswerListItems";
import type { QuizMode } from "../quiz/quizTypes";
import type { SubdivisionFeature, SubdivisionMediaLookup } from "../domain/types";

const PAGE_SIZE = 80;
type ReviewFilter = "all" | "found" | "revealed";

function searchableNames(feature: SubdivisionFeature) {
  return [
    feature.properties.name,
    feature.properties.country,
    ...feature.properties.aliases,
    ...feature.properties.localNames,
    ...feature.properties.nativeNames.map((nativeName) => nativeName.name),
  ]
    .filter(Boolean)
    .map(normalizeGuess);
}

export function CompletedList({
  complete,
  completedReviewCount,
  completedReviewFeatures,
  gaveUp,
  mediaLookup,
  missingCount,
  missingFeatures,
  onLocate,
  quizMode,
  revealedIds,
  setActiveId,
}: {
  complete: boolean;
  completedReviewCount: number;
  completedReviewFeatures: SubdivisionFeature[];
  gaveUp: boolean;
  mediaLookup: SubdivisionMediaLookup;
  missingCount: number;
  missingFeatures: SubdivisionFeature[];
  onLocate: (id: string) => void;
  quizMode: QuizMode;
  revealedIds: Set<string>;
  setActiveId: (id: string | null) => void;
}) {
  const showingMissing = gaveUp || (quizMode === "type" && complete);
  const [filter, setFilter] = useState<ReviewFilter>("all");
  const [query, setQuery] = useState("");
  const [visible, setVisible] = useState(PAGE_SIZE);

  useEffect(() => {
    setVisible(PAGE_SIZE);
  }, [filter, query, showingMissing]);

  const source = showingMissing ? missingFeatures : completedReviewFeatures;
  const normalizedQuery = normalizeGuess(query);

  const filtered = useMemo(() => {
    if (!normalizedQuery) {
      return source;
    }
    return source.filter((feature) =>
      searchableNames(feature).some((name) => name.includes(normalizedQuery)),
    );
  }, [normalizedQuery, source]);

  const shown = useMemo(() => {
    if (showingMissing || filter === "all") {
      return filtered;
    }
    return filtered.filter((feature) => {
      const revealed = revealedIds.has(feature.properties.id);
      return filter === "revealed" ? revealed : !revealed;
    });
  }, [filter, filtered, revealedIds, showingMissing]);

  const visibleFeatures = shown.slice(0, visible);
  const totalCount = showingMissing ? missingCount : completedReviewCount;
  const emptyCopy =
    quizMode === "find"
      ? "Completed territories appear here."
      : "Found answers appear here.";
  const revealedCount = source.filter((feature) =>
    revealedIds.has(feature.properties.id),
  ).length;
  const foundCount = source.length - revealedCount;

  return (
    <section className="answer-section">
      <div className="section-title">
        <Eye size={18} aria-hidden="true" />
        <h3>
          {showingMissing
            ? "Missing"
            : quizMode === "find"
              ? "Completed"
              : "Found"}
        </h3>
        <span className="section-count">{totalCount.toLocaleString()}</span>
      </div>

      {!showingMissing && quizMode === "find" ? (
        <div className="review-filters" role="group" aria-label="Review filter">
          {(
            [
              ["all", "All"],
              ["found", "Found"],
              ["revealed", "Revealed"],
            ] as const
          ).map(([value, text]) => (
            <button
              key={value}
              type="button"
              className={filter === value ? "review-filter is-active" : "review-filter"}
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {text}
              <span>
                {value === "all"
                  ? source.length.toLocaleString()
                  : value === "found"
                    ? foundCount.toLocaleString()
                    : revealedCount.toLocaleString()}
              </span>
            </button>
          ))}
        </div>
      ) : null}

      <label className="review-search">
        <span className="sr-only">
          Search {showingMissing ? "missing answers" : "answers"}
        </span>
        <Search size={16} aria-hidden="true" />
        <input
          value={query}
          placeholder={showingMissing ? "Search missing" : "Search answers"}
          autoComplete="off"
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>

      <div className="answer-list">
        {visibleFeatures.length ? (
          <AnswerListItems
            features={visibleFeatures}
            mediaLookup={mediaLookup}
            onLocate={onLocate}
            revealedIds={revealedIds}
            setActiveId={setActiveId}
          />
        ) : (
          <p>
            {normalizedQuery
              ? `No answers match “${query.trim()}”.`
              : emptyCopy}
          </p>
        )}

        {shown.length > visibleFeatures.length ? (
          <button
            type="button"
            className="review-more"
            onClick={() => setVisible((current) => current + PAGE_SIZE)}
          >
            Show {Math.min(PAGE_SIZE, shown.length - visibleFeatures.length)} more
          </button>
        ) : null}

        {shown.length > PAGE_SIZE ? (
          <p className="answer-list-note">
            Showing {visibleFeatures.length.toLocaleString()} of{" "}
            {shown.length.toLocaleString()}.
          </p>
        ) : null}
      </div>
    </section>
  );
}
