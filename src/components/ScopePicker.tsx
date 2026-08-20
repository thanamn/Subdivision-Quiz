import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { Check, ChevronDown, Globe2, MapPinned, Search } from "lucide-react";
import type { CountrySummary, RegionSummary, Scope } from "../domain/types";
import { normalizeGuess } from "../geo";
import type { QuizMode } from "../quiz/quizTypes";
import { QuizModeSwitch } from "./QuizModeSwitch";

type ScopeCategory = "country" | "region";

export function ScopePicker({
  countries,
  quizMode,
  regions,
  scope,
  setQuizMode,
  setScope,
}: {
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
    scope.kind === "region" ? "region" : "country",
  );
  const [query, setQuery] = useState("");
  const [highlightIndex, setHighlightIndex] = useState(0);

  const currentLabel = useMemo(() => {
    if (scope.kind === "country") {
      return countries.find((country) => country.code === scope.value)?.name || scope.value;
    }

    return scope.kind === "region" ? scope.value : "World";
  }, [countries, scope]);

  const normalizedQuery = normalizeGuess(query);
  const options = useMemo(() => {
    if (category === "region") {
      return regions.filter((region) =>
        normalizeGuess(region.name).includes(normalizedQuery),
      );
    }

    return countries.filter((country) => {
      const name = normalizeGuess(country.name);
      const code = normalizeGuess(country.code);
      return name.includes(normalizedQuery) || code === normalizedQuery;
    });
  }, [category, countries, normalizedQuery, regions]);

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
      const option = options[highlightIndex] || options[0];
      chooseScope(
        category === "country" && "code" in option
          ? { kind: "country", value: option.code }
          : { kind: "region", value: option.name },
      );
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
                <span>World, region, or country</span>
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
            </div>

            <label className="map-picker-search">
              <span className="sr-only">
                {category === "country" ? "Search countries" : "Search regions"}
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
                aria-label={category === "country" ? "Search countries" : "Search regions"}
                placeholder={category === "country" ? "Search countries" : "Search regions"}
                autoComplete="off"
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={handleSearchKeyDown}
              />
            </label>

            <div
              className="map-picker-results"
              id={listboxId}
              role="listbox"
              aria-label={category === "country" ? "Country results" : "Region results"}
            >
              {options.length ? (
                options.map((option, index) => {
                  const country = "code" in option ? option : null;
                  const region = country ? null : (option as RegionSummary);
                  const selected = country
                    ? scope.kind === "country" && scope.value === country.code
                    : scope.kind === "region" && scope.value === option.name;

                  return (
                    <button
                      key={country?.code || option.name}
                      id={`${listboxId}-option-${index}`}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      className={index === highlightIndex ? "is-highlighted" : ""}
                      onMouseEnter={() => setHighlightIndex(index)}
                      onClick={() =>
                        chooseScope(
                          country
                            ? { kind: "country", value: country.code }
                            : { kind: "region", value: option.name },
                        )
                      }
                    >
                      <span>
                        <strong>{option.name}</strong>
                        <small>
                          {country
                            ? `${country.region} · ${country.count.toLocaleString()} ${country.count === 1 ? "subdivision" : "subdivisions"}`
                            : `${region?.countries.toLocaleString()} ${region?.countries === 1 ? "country" : "countries"} · ${region?.count.toLocaleString()} ${region?.count === 1 ? "subdivision" : "subdivisions"}`}
                        </small>
                      </span>
                      {selected ? <Check size={16} aria-hidden="true" /> : null}
                    </button>
                  );
                })
              ) : (
                <p className="map-picker-empty">No matching maps.</p>
              )}
            </div>
          </section>
        ) : null}
      </div>

      <QuizModeSwitch quizMode={quizMode} setQuizMode={setQuizMode} />
    </div>
  );
}
