import {
  Fragment,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { Check, ChevronDown, Globe2, MapPinned, Search } from "lucide-react";
import type { CollectionSummary, CountrySummary, RegionSummary, Scope } from "../domain/types";
import { isTerritoryType, normalizeGuess, scopeKey } from "../geo";
import type { QuizMode } from "../quiz/quizTypes";
import { loadProgressCount } from "../quiz/progressStorage";
import { QuizModeSwitch } from "./QuizModeSwitch";

function MiniProgressRing({
  completed,
  total,
}: {
  completed: number;
  total: number;
}) {
  if (!completed || !total) {
    return null;
  }

  const radius = 7;
  const circumference = 2 * Math.PI * radius;
  const fraction = Math.min(1, completed / total);

  return (
    <svg
      className={completed >= total ? "mini-ring is-complete" : "mini-ring"}
      viewBox="0 0 18 18"
      role="img"
      aria-label={`${completed.toLocaleString()} of ${total.toLocaleString()} completed`}
    >
      <circle className="mini-ring-track" cx="9" cy="9" r={radius} />
      <circle
        className="mini-ring-value"
        cx="9"
        cy="9"
        r={radius}
        strokeDasharray={`${circumference * fraction} ${circumference}`}
        transform="rotate(-90 9 9)"
      />
    </svg>
  );
}

type ScopeCategory = "country" | "region" | "collection";
type ScopeOption = CountrySummary | RegionSummary | CollectionSummary;

export function ScopePicker({
  collections,
  countries,
  quizMode,
  regions,
  scope,
  setQuizMode,
  setScope,
}: {
  collections: CollectionSummary[];
  countries: CountrySummary[];
  quizMode: QuizMode;
  regions: RegionSummary[];
  scope: Scope;
  setQuizMode: (mode: QuizMode) => void;
  setScope: (scope: Scope) => void;
}) {
  const panelId = useId();
  const listboxId = useId();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<ScopeCategory>(
    scope.kind === "region" || scope.kind === "collection" ? scope.kind : "country",
  );
  const [query, setQuery] = useState("");
  const [highlightIndex, setHighlightIndex] = useState(0);
  const [showTerritories, setShowTerritories] = useState(false);

  const currentLabel = useMemo(() => {
    if (scope.kind === "country") {
      return countries.find((country) => country.code === scope.value)?.name || scope.value;
    }

    if (scope.kind === "collection") {
      return collections.find((collection) => collection.id === scope.value)?.name || scope.value;
    }

    return scope.kind === "region" ? scope.value : "World";
  }, [collections, countries, scope]);

  const normalizedQuery = normalizeGuess(query);
  const matches = useMemo(() => {
    if (category === "region") {
      return regions.filter((region) =>
        normalizeGuess(region.name).includes(normalizedQuery),
      );
    }

    if (category === "collection") {
      return collections.filter((collection) =>
        normalizeGuess(collection.name).includes(normalizedQuery),
      );
    }

    // countries first, territories and special areas after them
    const found = countries.filter((country) => {
      const name = normalizeGuess(country.name);
      const code = normalizeGuess(country.code);
      return name.includes(normalizedQuery) || code === normalizedQuery;
    });
    return [
      ...found.filter((country) => !isTerritoryType(country.entityType)),
      ...found.filter((country) => isTerritoryType(country.entityType)),
    ];
  }, [category, collections, countries, normalizedQuery, regions]);

  // Progress rings are per scope: a country's own quiz is separate from World.
  const progressByValue = useMemo(() => {
    if (!open) {
      return new Map<string, number>();
    }

    const progress = new Map<string, number>();
    if (category === "country") {
      for (const country of countries) {
        progress.set(
          country.code,
          loadProgressCount(scopeKey({ kind: "country", value: country.code }), quizMode),
        );
      }
    } else if (category === "region") {
      for (const region of regions) {
        progress.set(
          region.name,
          loadProgressCount(scopeKey({ kind: "region", value: region.name }), quizMode),
        );
      }
    } else {
      for (const collection of collections) {
        progress.set(
          collection.id,
          loadProgressCount(scopeKey({ kind: "collection", value: collection.id }), quizMode),
        );
      }
    }
    return progress;
  }, [category, collections, countries, open, quizMode, regions]);

  // Territories stay folded away until searched for, opened, or already selected.
  const mainCount =
    category === "country"
      ? matches.filter((option) => !isTerritoryType((option as CountrySummary).entityType)).length
      : matches.length;
  const territoryCount = matches.length - mainCount;
  const selectedIsTerritory =
    scope.kind === "country" &&
    isTerritoryType(countries.find((country) => country.code === scope.value)?.entityType);
  const territoriesVisible = showTerritories || Boolean(normalizedQuery) || selectedIsTerritory;
  const options = territoriesVisible ? matches : matches.slice(0, mainCount);

  useEffect(() => {
    setHighlightIndex(0);
  }, [category, normalizedQuery]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const focusFrame = window.requestAnimationFrame(() => searchRef.current?.focus());
    function handlePointerDown(event: PointerEvent) {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setOpen(false);
      }
    }

    function handleEscape(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleEscape);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  const categoryNoun = category === "country" ? "countries" : category === "region" ? "regions" : "collections";

  function scopeFor(option: ScopeOption): Scope {
    if (category === "country") {
      return { kind: "country", value: (option as CountrySummary).code };
    }
    if (category === "collection") {
      return { kind: "collection", value: (option as CollectionSummary).id };
    }
    return { kind: "region", value: option.name };
  }

  function describe(option: ScopeOption) {
    if (category === "country") {
      const country = option as CountrySummary;
      const note = country.entityType === "limited-recognition" ? " · limited recognition" : "";
      return `${country.region} · ${country.count.toLocaleString()} ${country.count === 1 ? "subdivision" : "subdivisions"}${note}`;
    }
    const group = option as RegionSummary | CollectionSummary;
    return `${group.countries.toLocaleString()} ${group.countries === 1 ? "country" : "countries"} · ${group.count.toLocaleString()} ${group.count === 1 ? "subdivision" : "subdivisions"}`;
  }

  function chooseScope(nextScope: Scope) {
    setScope(nextScope);
    setQuery("");
    setOpen(false);
    triggerRef.current?.focus();
  }

  function handleSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlightIndex((current) =>
        options.length ? Math.min(current + 1, options.length - 1) : 0,
      );
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlightIndex((current) => Math.max(0, current - 1));
    } else if (event.key === "Enter" && options.length) {
      event.preventDefault();
      chooseScope(scopeFor(options[highlightIndex] || options[0]));
    }
  }

  return (
    <div className="header-controls">
      <div className="map-picker" ref={rootRef}>
        <button
          ref={triggerRef}
          type="button"
          className="map-picker-trigger"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((current) => !current)}
        >
          <MapPinned size={17} aria-hidden="true" />
          <span>
            <small>Map</small>
            <strong>{currentLabel}</strong>
          </span>
          <ChevronDown size={16} aria-hidden="true" />
        </button>

        {open ? (
          <section className="map-picker-panel" id={panelId} aria-label="Choose map">
            <div className="map-picker-heading">
              <div>
                <strong>Choose a map</strong>
                <span>World, region, collection, or country</span>
              </div>
              <button
                type="button"
                className={scope.kind === "world" ? "world-choice is-active" : "world-choice"}
                onClick={() => chooseScope({ kind: "world", value: "world" })}
              >
                <Globe2 size={17} aria-hidden="true" />
                World
                {scope.kind === "world" ? <Check size={15} aria-hidden="true" /> : null}
              </button>
            </div>

            <div className="map-picker-tabs" role="tablist" aria-label="Map type">
              <button
                type="button"
                role="tab"
                aria-selected={category === "country"}
                className={category === "country" ? "is-active" : ""}
                onClick={() => setCategory("country")}
              >
                Countries
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={category === "region"}
                className={category === "region" ? "is-active" : ""}
                onClick={() => setCategory("region")}
              >
                Regions
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={category === "collection"}
                className={category === "collection" ? "is-active" : ""}
                onClick={() => setCategory("collection")}
              >
                Collections
              </button>
            </div>

            <label className="map-picker-search">
              <span className="sr-only">
                Search {categoryNoun}
              </span>
              <Search size={17} aria-hidden="true" />
              <input
                ref={searchRef}
                value={query}
                role="combobox"
                aria-expanded="true"
                aria-controls={listboxId}
                aria-activedescendant={
                  options.length ? `${listboxId}-option-${highlightIndex}` : undefined
                }
                aria-label={`Search ${categoryNoun}`}
                placeholder={`Search ${categoryNoun}`}
                autoComplete="off"
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={handleSearchKeyDown}
              />
            </label>

            <div
              className="map-picker-results"
              id={listboxId}
              role="listbox"
              aria-label={`${category[0].toUpperCase()}${category.slice(1)} results`}
            >
              {options.length ? (
                options.map((option, index) => {
                  const optionScope = scopeFor(option);
                  const selected =
                    scope.kind === optionScope.kind && scope.value === optionScope.value;
                  const optionTotal =
                    category === "country"
                      ? (option as CountrySummary).count
                      : (option as RegionSummary | CollectionSummary).count;
                  const optionCompleted = progressByValue.get(optionScope.value) || 0;

                  return (
                    <Fragment key={optionScope.value}>
                      {index === mainCount && territoryCount ? (
                        <div className="map-picker-group" role="presentation">
                          Territories and special areas
                        </div>
                      ) : null}
                    <button
                      id={`${listboxId}-option-${index}`}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      className={index === highlightIndex ? "is-highlighted" : ""}
                      onMouseEnter={() => setHighlightIndex(index)}
                      onClick={() => chooseScope(optionScope)}
                    >
                      <span>
                        <strong>{option.name}</strong>
                        <small>{describe(option)}</small>
                      </span>
                      <MiniProgressRing completed={optionCompleted} total={optionTotal} />
                      {selected ? <Check size={16} aria-hidden="true" /> : null}
                    </button>
                    </Fragment>
                  );
                })
              ) : (
                <p className="map-picker-empty">No matching maps.</p>
              )}
            </div>

            {category === "country" && territoryCount && !normalizedQuery && !selectedIsTerritory ? (
              <button
                type="button"
                className="map-picker-fold"
                aria-expanded={showTerritories}
                onClick={() => setShowTerritories((current) => !current)}
              >
                {showTerritories ? "Hide" : "Show"} territories and special areas ({territoryCount})
              </button>
            ) : null}
          </section>
        ) : null}
      </div>

      <QuizModeSwitch quizMode={quizMode} setQuizMode={setQuizMode} />
    </div>
  );
}
