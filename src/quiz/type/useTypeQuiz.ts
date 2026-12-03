import { useCallback, useState } from "react";
import type { Dispatch, FormEvent, RefObject, SetStateAction } from "react";
import { normalizeGuess } from "../../geo/normalization";
import {
  hasCompetingLongerName,
  nearestAcceptedNames,
} from "../../geo/nameIndex";
import { byCountryThenName } from "../../geo/scope";
import type { MatchMode } from "../quizTypes";
import type { SubdivisionFeature } from "../../domain/types";

export type GuessFeedback = {
  kind: "preview" | "success" | "duplicate" | "miss";
  title: string;
  detail?: string;
  featureId?: string;
} | null;

/** A one-place country would otherwise read "Subdivision in Vatican City". */
function featureDetail(feature: SubdivisionFeature) {
  const { country, name, typeEn } = feature.properties;
  return normalizeGuess(country) === normalizeGuess(name)
    ? typeEn
    : `${typeEn} in ${country}`;
}

/** Resolve "Name" or "Name, Country" against the active list. */
function matchesForGuess(
  index: Map<string, SubdivisionFeature[]>,
  rawGuess: string,
) {
  const comma = rawGuess.lastIndexOf(",");
  const namePart = comma > 0 ? rawGuess.slice(0, comma) : rawGuess;
  const countryPart = comma > 0 ? rawGuess.slice(comma + 1).trim() : "";
  const normalized = normalizeGuess(namePart);
  if (!normalized) {
    return { matches: [] as SubdivisionFeature[], normalized };
  }

  const matches = index.get(normalized) || [];
  if (!countryPart) {
    return { matches, normalized };
  }

  const country = normalizeGuess(countryPart);
  return {
    matches: matches.filter((feature) => {
      const { country: name, countryCode, countryIso2 } = feature.properties;
      return [name, countryCode, countryIso2].some((value) => {
        const normalizedValue = normalizeGuess(value || "");
        return normalizedValue === country || normalizedValue.includes(country);
      });
    }),
    normalized,
  };
}

export function useTypeQuiz({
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
}: {
  activeNameIndex: Map<string, SubdivisionFeature[]>;
  guessed: Set<string>;
  inputRef: RefObject<HTMLInputElement | null>;
  matchMode: MatchMode;
  setActiveId: (id: string | null) => void;
  setGuessed: Dispatch<SetStateAction<Set<string>>>;
  setNotice: (notice: string) => void;
  setRecent: Dispatch<SetStateAction<SubdivisionFeature[]>>;
  spellingHelp: boolean;
  startQuizTimer: () => void;
}) {
  const [query, setQuery] = useState("");
  const [ambiguous, setAmbiguous] = useState<SubdivisionFeature[]>([]);
  const [feedback, setFeedback] = useState<GuessFeedback>(null);

  const addGuesses = useCallback(
    (matches: SubdivisionFeature[], message?: string) => {
      const unseen = matches.filter((feature) => !guessed.has(feature.properties.id));
      if (!unseen.length) {
        setNotice("Already found.");
        setFeedback({
          kind: "duplicate",
          title: "Already found",
          detail: matches[0]
            ? `${matches[0].properties.name} · ${matches[0].properties.country}`
            : undefined,
          featureId: matches[0]?.properties.id,
        });
        return;
      }

      startQuizTimer();

      setGuessed((current) => {
        const next = new Set(current);
        for (const feature of unseen) {
          next.add(feature.properties.id);
        }
        return next;
      });
      setRecent((current) => [...unseen, ...current].slice(0, 12));
      setActiveId(unseen[0].properties.id);
      setAmbiguous([]);
      setQuery("");
      if (window.matchMedia("(min-width: 720px)").matches) {
        window.requestAnimationFrame(() => inputRef.current?.focus());
      }
      setNotice(
        message ||
          (unseen.length === 1
            ? `Added ${unseen[0].properties.name}.`
            : `Added ${unseen.length} matches.`),
      );
      setFeedback({
        kind: "success",
        title:
          unseen.length === 1
            ? `Added ${unseen[0].properties.name}`
            : `Added ${unseen.length} matching subdivisions`,
        detail: unseen.length === 1 ? featureDetail(unseen[0]) : undefined,
        featureId: unseen[0]?.properties.id,
      });
    },
    [
      guessed,
      inputRef,
      setActiveId,
      setGuessed,
      setNotice,
      setRecent,
      startQuizTimer,
    ],
  );

  const tryGuess = useCallback(
    (rawGuess: string, silent = false) => {
      const { matches, normalized } = matchesForGuess(activeNameIndex, rawGuess);
      if (!normalized) {
        return false;
      }

      const unseen = matches.filter((feature) => !guessed.has(feature.properties.id));

      if (!unseen.length) {
        if (!silent) {
          if (matches.length) {
            setNotice("Already found.");
            setFeedback({
              kind: "duplicate",
              title: "Already found",
              detail: `${matches[0].properties.name} · ${matches[0].properties.country}`,
            });
          } else {
            const suggestions = spellingHelp
              ? nearestAcceptedNames(activeNameIndex, normalized)
              : [];
            const suggestion = suggestions.length
              ? `Did you mean ${suggestions.map((name) => `"${name}"`).join(" or ")}?`
              : "";
            setNotice(
              suggestion
                ? `No exact match. ${suggestion}`
                : "No exact match in this quiz.",
            );
            setFeedback({
              kind: "miss",
              title: "No exact match",
              detail:
                suggestion ||
                "Try another spelling, a local name, or a shorter form.",
            });
          }
        }
        return false;
      }

      if (unseen.length > 1 && matchMode === "single") {
        setAmbiguous(unseen.sort(byCountryThenName));
        if (!silent) {
          setNotice(`That name appears in ${unseen.length} places.`);
          setFeedback({
            kind: "preview",
            title: `That name appears in ${unseen.length} places`,
            detail: "Choose the place you meant below.",
          });
        }
        return true;
      }

      addGuesses(
        unseen,
        unseen.length === 1
          ? `Added ${unseen[0].properties.name}.`
          : `Added ${unseen.length} matching subdivisions.`,
      );
      return true;
    },
    [activeNameIndex, addGuesses, guessed, matchMode, setNotice, spellingHelp],
  );

  function handleQueryChange(value: string) {
    setQuery(value);
    setAmbiguous([]);

    const { matches, normalized } = matchesForGuess(activeNameIndex, value);
    if (!normalized) {
      setFeedback(null);
      return;
    }

    const unseen = matches.filter((feature) => !guessed.has(feature.properties.id));
    if (unseen.length === 1) {
      setFeedback({
        kind: "preview",
        title: `Press Enter to add ${unseen[0].properties.name}`,
        detail: featureDetail(unseen[0]),
        featureId: unseen[0].properties.id,
      });
    } else if (unseen.length > 1) {
      setFeedback({
        kind: "preview",
        title: `${unseen.length} places match this name`,
        detail: "Press Enter to choose one.",
      });
    } else {
      setFeedback(null);
    }

    if (
      value.trim().length >= 2 &&
      hasCompetingLongerName(activeNameIndex, normalized, guessed)
    ) {
      // Wait for Enter instead of adding a short name mid-word.
      setNotice(`Press Enter to add "${value.trim()}", or keep typing.`);
    }
  }

  function submitGuess(event: FormEvent) {
    event.preventDefault();
    tryGuess(query);
  }

  const resetTypeQuiz = useCallback(() => {
    setAmbiguous([]);
    setQuery("");
    setFeedback(null);
  }, []);

  return {
    addGuesses,
    ambiguous,
    feedback,
    handleQueryChange,
    query,
    resetTypeQuiz,
    setAmbiguous,
    setQuery,
    submitGuess,
    tryGuess,
  };
}
