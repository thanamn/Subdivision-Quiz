// @vitest-environment jsdom

import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { StrictMode } from "react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import topology from "../../public/data/admin1.topo.json";
import countryLevels from "../../public/data/country-levels.json";
import chileProvinces from "../../public/data/levels/CHL.province.topo.json";
import countryRegions from "../../public/data/country-regions.json";
import subdivisionMedia from "../../public/data/subdivision-media.json";
import App from "../../src/app/App";
import { loadAdmin1Topology } from "../../src/geo/topology";
import type { CountryRegionLookup } from "../../src/geo/topologyTypes";
import type {
  SubdivisionFeature,
  SubdivisionMediaData,
  SubdivisionMediaLookup,
} from "../../src/domain/types";

type MockQuizMapProps = {
  activeId: string | null;
  clickable?: boolean;
  completedCountryGlowCodes?: string[];
  completedCountryGlowRun?: number;
  currentTargetId?: string | null;
  features: SubdivisionFeature[];
  guessed: Set<string>;
  hintLevel?: number;
  onFeatureClick?: (feature: SubdivisionFeature) => void;
  revealed?: boolean;
  revealedIds?: Set<string>;
  wrongIds?: Set<string>;
};

vi.mock("../../src/map/QuizMap", () => ({
  default: function MockQuizMap({
    activeId,
    clickable = false,
    completedCountryGlowCodes = [],
    completedCountryGlowRun = 0,
    currentTargetId = null,
    features,
    guessed,
    hintLevel = 0,
    onFeatureClick,
    revealed = false,
    revealedIds = new Set<string>(),
    wrongIds = new Set<string>(),
  }: MockQuizMapProps) {
    const renderButtons = clickable || features.length <= 200;

    return (
      <div
        data-testid="quiz-map"
        data-active-id={activeId || ""}
        data-current-target-id={currentTargetId || ""}
        data-feature-count={features.length}
        data-glow-codes={completedCountryGlowCodes.join(",")}
        data-glow-run={completedCountryGlowRun}
        data-hint-level={hintLevel}
      >
        {renderButtons
          ? features.map((feature) => {
              const id = feature.properties.id;
              const className = [
                guessed.has(id) ? "is-found" : "",
                wrongIds.has(id) ? "is-wrong" : "",
                revealed || revealedIds.has(id) ? "is-revealed" : "",
              ]
                .filter(Boolean)
                .join(" ");

              return (
                <button
                  key={id}
                  type="button"
                  className={className}
                  data-testid={`mock-map-feature-${id}`}
                  onClick={() => onFeatureClick?.(feature)}
                >
                  {feature.properties.name}
                </button>
              );
            })
          : null}
      </div>
    );
  },
}));

const allFeatures = loadAdmin1Topology(
  topology,
  countryRegions as CountryRegionLookup,
);
const mediaLookup = (subdivisionMedia as SubdivisionMediaData).media || {};

const QUIZ_MODE_KEY = "subdivision-quiz:quiz-mode";
const TUTORIAL_KEY = "subdivision-quiz:tutorial-dismissed:v2";

function featuresFor(countryCode: string) {
  return allFeatures.filter(
    (feature) => feature.properties.countryCode === countryCode,
  );
}

function responseFor(data: unknown) {
  return {
    ok: true,
    status: 200,
    statusText: "OK",
    json: async () => structuredClone(data),
  } as Response;
}

function installFetchMock(lookup: SubdivisionMediaLookup = mediaLookup) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);

    if (url.includes("admin1.topo.json")) {
      return responseFor(topology);
    }

    if (url.includes("country-regions.json")) {
      return responseFor(countryRegions);
    }

    if (url.includes("country-levels.json")) {
      return responseFor(countryLevels);
    }

    if (url.includes("levels/CHL.province.topo.json")) {
      return responseFor(chileProvinces);
    }

    if (url.includes("subdivision-media.json")) {
      return responseFor({ media: lookup });
    }

    if (url.startsWith("https://www.wikidata.org/")) {
      return responseFor({ entities: {} });
    }

    throw new Error(`Unexpected fetch: ${url}`);
  });

  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function deferredResponse(data: unknown) {
  let resolve!: (value: Response) => void;
  const promise = new Promise<Response>((innerResolve) => {
    resolve = innerResolve;
  });

  return {
    promise,
    resolve: () => resolve(responseFor(data)),
  };
}

function metricValue(label: string) {
  const metric = [...document.querySelectorAll(".metric-row > div")].find(
    (element) => within(element as HTMLElement).queryByText(label),
  ) as HTMLElement | undefined;

  if (!metric) {
    throw new Error(`Metric not found: ${label}`);
  }

  return metric.querySelector("strong")?.textContent || "";
}

async function waitForFeatureCount(count?: number) {
  await waitFor(() => {
    const value = Number(screen.getByTestId("quiz-map").dataset.featureCount);
    if (typeof count === "number") {
      expect(value).toBe(count);
    } else {
      expect(value).toBeGreaterThan(0);
    }
  });
}

async function renderLoaded(path = "/") {
  window.history.pushState(null, "", path);
  render(<App />);
  await waitForFeatureCount();
}

function mockRandomForFeature(countryCode: string, featureName: string) {
  const features = featuresFor(countryCode);
  const index = features.findIndex(
    (feature) => feature.properties.name === featureName,
  );

  expect(index).toBeGreaterThanOrEqual(0);
  vi.spyOn(Math, "random").mockReturnValue((index + 0.01) / features.length);
  return features[index];
}

beforeEach(() => {
  window.localStorage.clear();
  window.history.pushState(null, "", "/");
  installFetchMock();
  vi.spyOn(window, "confirm");
  vi.spyOn(Math, "random").mockReturnValue(0);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("App loading and shell", () => {
  it("toggles the dark study theme and remembers it", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem("subdivision-quiz:theme", "light");
    await renderLoaded("/");

    await user.click(screen.getByRole("button", { name: "Switch to dark theme" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(window.localStorage.getItem("subdivision-quiz:theme")).toBe("dark");

    await user.click(screen.getByRole("button", { name: "Switch to light theme" }));
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("shows the loading notice, then renders loaded data", async () => {
    const topologyDeferred = deferredResponse(topology);
    const countryRegionsDeferred = deferredResponse(countryRegions);
    const countryLevelsDeferred = deferredResponse(countryLevels);
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("admin1.topo.json")) {
        return topologyDeferred.promise;
      }
      if (url.includes("country-regions.json")) {
        return countryRegionsDeferred.promise;
      }
      if (url.includes("country-levels.json")) {
        return countryLevelsDeferred.promise;
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<App />);

    expect(screen.getByText("Loading map data...")).toBeInTheDocument();

    topologyDeferred.resolve();
    countryRegionsDeferred.resolve();
    countryLevelsDeferred.resolve();

    await waitForFeatureCount(allFeatures.length);
    expect(await screen.findByText("Ready for World.")).toBeInTheDocument();
  });

  it("switches a country between its default and alternate levels", async () => {
    const user = userEvent.setup();
    await renderLoaded("/?country=CHL");
    await waitForFeatureCount(16);

    const level = screen.getByRole("combobox", { name: "Map level" });
    expect(level).toHaveValue("region");

    await user.selectOptions(level, "province");
    await waitForFeatureCount(56);
    expect(window.location.search).toContain("country=CHL");
    expect(window.location.search).toContain("level=province");
    expect(await screen.findByRole("heading", { level: 2, name: /Chile/ })).toBeInTheDocument();

    await user.selectOptions(screen.getByRole("combobox", { name: "Map level" }), "region");
    await waitForFeatureCount(16);
    expect(window.location.search).not.toContain("level=province");
  });

  it("renders the top bar controls and defaults to Type mode", async () => {
    await renderLoaded("/");

    expect(
      screen.getByRole("heading", { level: 1, name: "Subdivision Quiz" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Map World/ })).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Quiz mode" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Type" })).toHaveClass("is-active");
    expect(screen.getByPlaceholderText("Type a subdivision")).toBeInTheDocument();
    expect(window.localStorage.getItem(QUIZ_MODE_KEY)).toBe("type");
  });

  it("respects URL and localStorage quiz mode preferences", async () => {
    window.localStorage.setItem(QUIZ_MODE_KEY, "find");
    await renderLoaded("/?country=jpn");

    await screen.findByRole("heading", { level: 2, name: "Japan" });
    expect(screen.getByRole("button", { name: "Click" })).toHaveClass("is-active");
    expect(window.location.search).toBe("?country=JPN&mode=find");
  });

  it("lets an explicit ?mode=type override a saved Click preference", async () => {
    window.localStorage.setItem(QUIZ_MODE_KEY, "find");
    await renderLoaded("/?country=JPN&mode=type");

    await screen.findByRole("heading", { level: 2, name: "Japan" });
    expect(screen.getByRole("button", { name: "Type" })).toHaveClass("is-active");
    expect(screen.getByRole("button", { name: "Type" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Click" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(window.location.search).toBe("?country=JPN&mode=type");
  });

  it("opens the World scope from an explicit URL even with another scope saved", async () => {
    window.localStorage.setItem(
      "subdivision-quiz:last-scope",
      JSON.stringify({ kind: "country", value: "JPN" }),
    );
    await renderLoaded("/?scope=world&mode=type");

    await screen.findByRole("heading", { level: 2, name: "World" });
    expect(window.location.search).toBe("?scope=world&mode=type");
  });

  it("keeps working when localStorage is blocked", async () => {
    const blocked = () => {
      throw new DOMException("blocked", "SecurityError");
    };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(blocked);

    await renderLoaded("/?country=MEX&mode=type");

    expect(
      await screen.findByRole("heading", { level: 2, name: "Mexico" }),
    ).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Type a subdivision")).toBeInTheDocument();
  });

  it("switches quiz modes and persists the current mode", async () => {
    const user = userEvent.setup();
    await renderLoaded("/?country=JPN&mode=type");

    await user.click(screen.getByRole("button", { name: "Click" }));

    expect(screen.getByRole("button", { name: "Click" })).toHaveClass("is-active");
    expect(screen.queryByText("Click this subdivision")).not.toBeInTheDocument();
    expect(document.querySelector(".find-prompt strong")).toHaveTextContent(/.+/);
    expect(window.localStorage.getItem(QUIZ_MODE_KEY)).toBe("find");
    expect(window.location.search).toBe("?country=JPN&mode=find");

    await user.click(screen.getByRole("button", { name: "Type" }));

    expect(screen.getByRole("button", { name: "Type" })).toHaveClass("is-active");
    expect(window.localStorage.getItem(QUIZ_MODE_KEY)).toBe("type");
    expect(window.location.search).toBe("?country=JPN&mode=type");
  });

  it("opens, filters, and keyboard-selects the country search", async () => {
    const user = userEvent.setup();
    await renderLoaded("/");

    await user.click(screen.getByRole("button", { name: /Map World/ }));
    const countryInput = screen.getByRole("combobox", { name: "Search countries" });
    await user.type(countryInput, "jap");

    const listbox = screen.getByRole("listbox", { name: "Country results" });
    expect(
      within(listbox).getByRole("option", {
        name: /Japan.*47 subdivisions/,
      }),
    ).toBeInTheDocument();

    await user.keyboard("{ArrowDown}{Enter}");

    await screen.findByRole("heading", { level: 2, name: "Japan" });
    expect(window.location.search).toBe("?country=JPN&mode=type");
    expect(window.localStorage.getItem("subdivision-quiz:last-scope")).toBe(
      JSON.stringify({ kind: "country", value: "JPN" }),
    );
  });

  it("opens, filters, and keyboard-selects the region search", async () => {
    const user = userEvent.setup();
    await renderLoaded("/");

    await user.click(screen.getByRole("button", { name: /Map World/ }));
    await user.click(screen.getByRole("tab", { name: "Regions" }));
    const regionInput = screen.getByRole("combobox", { name: "Search regions" });
    await user.type(regionInput, "oce");

    const listbox = screen.getByRole("listbox", { name: "Region results" });
    expect(
      within(listbox).getByRole("option", {
        name: /Oceania.*countries.*subdivisions/,
      }),
    ).toBeInTheDocument();

    await user.keyboard("{Enter}");

    await screen.findByRole("heading", { level: 2, name: "Oceania" });
    expect(window.location.search).toBe("?region=Oceania&mode=type");
    expect(window.localStorage.getItem("subdivision-quiz:last-scope")).toBe(
      JSON.stringify({ kind: "region", value: "Oceania" }),
    );
  });

  it("shows mode-specific metric labels and values", async () => {
    const user = userEvent.setup();
    await renderLoaded("/?country=MEX&mode=type");

    await screen.findByRole("heading", { level: 2, name: "Mexico" });
    expect(metricValue("found")).toBe("0");
    expect(metricValue("left")).toBe(String(featuresFor("MEX").length));
    expect(metricValue("time")).toBe("0:00");
    expect(document.querySelector(".metric-row")).not.toHaveTextContent("wrong");

    await user.click(screen.getByRole("button", { name: "Click" }));

    expect(metricValue("done")).toBe("0");
    expect(metricValue("left")).toBe(String(featuresFor("MEX").length));
    expect(metricValue("wrong")).toBe("0");
    expect(metricValue("hints")).toBe("0");
    expect(metricValue("time")).toBe("0:00");
  });

  it("shows and dismisses the tutorial overlay using the current localStorage key", async () => {
    const user = userEvent.setup();
    await renderLoaded("/");

    const dialog = screen.getByRole("dialog", {
      name: "First-level divisions around the world",
    });
    expect(dialog).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        "Many names can work for the same place, like Hokkaidō, Hokkaido, or 北海道.",
      ),
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Start playing" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(window.localStorage.getItem(TUTORIAL_KEY)).toBe("1");

    await user.click(screen.getByRole("button", { name: "How to play" }));
    expect(
      screen.getByRole("dialog", { name: "First-level divisions around the world" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close tutorial" }));

    cleanup();
    await renderLoaded("/");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("App Type mode", () => {
  it("accepts valid aliases, updates progress, and saves the active scope", async () => {
    const user = userEvent.setup();
    await renderLoaded("/?country=MEX&mode=type");

    await user.type(screen.getByPlaceholderText("Type a subdivision"), "CDMX");

    // Typing shows a preview and never commits a partial name.
    expect(metricValue("found")).toBe("0");
    expect(screen.getByText("Press Enter to add Mexico City")).toBeInTheDocument();

    await user.keyboard("{Enter}");

    await screen.findByText("Added Mexico City.");
    expect(metricValue("found")).toBe("1");
    expect(metricValue("left")).toBe(String(featuresFor("MEX").length - 1));
    expect(window.localStorage.getItem("subdivision-quiz:progress:country:MEX")).toBe(
      JSON.stringify(["MEX-2727"]),
    );
  });

  it("practises only the missed subdivisions and can exit", async () => {
    const user = userEvent.setup();
    await renderLoaded("/?country=MEX&mode=type");

    await user.type(screen.getByPlaceholderText("Type a subdivision"), "CDMX");
    await user.keyboard("{Enter}");
    await screen.findByText("Added Mexico City.");

    await user.click(screen.getByRole("button", { name: /Review/ }));
    await user.click(
      screen.getByRole("button", {
        name: `Practice ${(featuresFor("MEX").length - 1).toLocaleString()} missed`,
      }),
    );

    expect(
      screen.getByRole("heading", { level: 2, name: "Practice · Mexico" }),
    ).toBeInTheDocument();
    expect(metricValue("found")).toBe("0");
    expect(metricValue("left")).toBe(
      (featuresFor("MEX").length - 1).toLocaleString(),
    );

    await user.click(screen.getByRole("button", { name: "Exit practice" }));
    expect(screen.getByRole("heading", { level: 2, name: "Mexico" })).toBeInTheDocument();
    expect(metricValue("found")).toBe("1");
  });

  it("quietly announces when a country is completed inside a region", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(TUTORIAL_KEY, "1");
    await renderLoaded("/?region=Caribbean&mode=type");

    await user.type(screen.getByPlaceholderText("Type a subdivision"), "Aruba");
    await user.keyboard("{Enter}");

    expect(await screen.findByText(/Aruba complete\./)).toBeInTheDocument();
    expect(screen.getByTestId("quiz-map")).toHaveAttribute("data-glow-codes", "ABW");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("rejects invalid guesses with the current notice", async () => {
    const user = userEvent.setup();
    await renderLoaded("/?country=MEX&mode=type");

    await user.type(screen.getByPlaceholderText("Type a subdivision"), "Atlantis");
    await user.click(screen.getByRole("button", { name: "Enter" }));

    expect(screen.getByText("No exact match in this quiz.")).toBeInTheDocument();
    expect(metricValue("found")).toBe("0");
  });

  it("does not auto-add a short name while a longer name is still being typed", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(TUTORIAL_KEY, "1");
    await renderLoaded("/?scope=world&mode=type");

    const input = screen.getByPlaceholderText("Type a subdivision");
    await user.type(input, "Mon");

    expect(metricValue("found")).toBe("0");
    expect(input).toHaveValue("Mon");
    expect(screen.getByText("Press Enter to add Mon State")).toBeInTheDocument();

    await user.keyboard("{Enter}");

    expect(metricValue("found")).toBe("1");
    expect(screen.getByText("Added Mon State.")).toBeInTheDocument();
  });

  it("still completes a longer name that starts with a short one", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(TUTORIAL_KEY, "1");
    await renderLoaded("/?scope=world&mode=type");

    await user.type(screen.getByPlaceholderText("Type a subdivision"), "Monaghan");
    await user.keyboard("{Enter}");

    await screen.findByText("Added Monaghan.");
    expect(metricValue("found")).toBe("1");
  });

  it("reloads progress written by another tab", async () => {
    const features = featuresFor("MEX");
    const key = "subdivision-quiz:progress:country:MEX";
    window.localStorage.setItem(key, JSON.stringify([features[0].properties.id]));

    await renderLoaded("/?country=MEX&mode=type");
    expect(metricValue("found")).toBe("1");

    const nextValue = JSON.stringify([
      features[0].properties.id,
      features[1].properties.id,
    ]);
    window.localStorage.setItem(key, nextValue);
    window.dispatchEvent(
      new StorageEvent("storage", { key, newValue: nextValue }),
    );

    await waitFor(() => expect(metricValue("found")).toBe("2"));
  });

  it("restores elapsed time from the previous session and clears it on reset", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(TUTORIAL_KEY, "1");
    window.localStorage.setItem(
      "subdivision-quiz:progress:country:MEX",
      JSON.stringify(["MEX-2727"]),
    );
    window.localStorage.setItem(
      "subdivision-quiz:progress:country:MEX:elapsed",
      "125000",
    );
    await renderLoaded("/?country=MEX&mode=type");

    await waitFor(() => {
      const [minutes, seconds] = metricValue("time").split(":").map(Number);
      expect(minutes * 60 + seconds).toBeGreaterThanOrEqual(125);
    });

    await user.click(screen.getByText("Options"));
    await user.click(screen.getByRole("button", { name: "Reset progress" }));
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", { name: "Reset progress" }),
    );

    await waitFor(() => expect(metricValue("time")).toBe("0:00"));
    expect(
      window.localStorage.getItem("subdivision-quiz:progress:country:MEX:elapsed"),
    ).toBeNull();
  });

  it("closes the Options menu with Escape and outside clicks", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(TUTORIAL_KEY, "1");
    await renderLoaded("/?country=MEX&mode=type");

    const menu = document.querySelector("details.session-menu") as HTMLDetailsElement;
    await user.click(screen.getByText("Options"));
    await waitFor(() => expect(menu.open).toBe(true));

    await user.keyboard("{Escape}");
    await waitFor(() => expect(menu.open).toBe(false));

    await user.click(screen.getByText("Options"));
    await waitFor(() => expect(menu.open).toBe(true));
    await user.click(document.body);
    await waitFor(() => expect(menu.open).toBe(false));
  });

  it("does not suggest near matches unless spelling help is enabled", async () => {
    const user = userEvent.setup();
    await renderLoaded("/?country=JPN&mode=type");

    await user.type(screen.getByPlaceholderText("Type a subdivision"), "Hokkaid");
    await user.keyboard("{Enter}");

    expect(screen.getByText("No exact match in this quiz.")).toBeInTheDocument();
    expect(screen.queryByText(/Did you mean/)).not.toBeInTheDocument();
    expect(metricValue("found")).toBe("0");
  });

  it("suggests a near match when spelling help is enabled", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem("subdivision-quiz:spelling-help", "1");
    await renderLoaded("/?country=JPN&mode=type");

    await user.type(screen.getByPlaceholderText("Type a subdivision"), "Hokkaid");
    await user.keyboard("{Enter}");

    expect(await screen.findByText(/Did you mean/)).toBeInTheDocument();
    expect(metricValue("found")).toBe("0");
  });

  it("toggles spelling help from Options", async () => {
    const user = userEvent.setup();
    await renderLoaded("/?country=JPN&mode=type");

    await user.click(screen.getByText("Options"));
    const checkbox = screen.getByRole("checkbox", { name: /Spelling help/ });
    expect(checkbox).not.toBeChecked();

    await user.click(checkbox);
    expect(checkbox).toBeChecked();
    expect(window.localStorage.getItem("subdivision-quiz:spelling-help")).toBe("1");
  });

  it("accepts Name, Country to resolve an ambiguous name", async () => {
    const user = userEvent.setup();
    await renderLoaded("/?scope=world&mode=type");

    await user.type(screen.getByPlaceholderText("Type a subdivision"), "La Paz, Bolivia");
    await user.keyboard("{Enter}");

    await screen.findByText("Added La Paz.");
    expect(metricValue("found")).toBe("1");
  });

  it("surfaces ambiguous world guesses without choosing one automatically", async () => {
    const user = userEvent.setup();
    await renderLoaded("/?mode=type");

    await user.type(screen.getByPlaceholderText("Type a subdivision"), "La Paz");
    await user.click(screen.getByRole("button", { name: "Enter" }));

    expect(screen.getByText("That name appears in 3 places.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add all" })).toBeInTheDocument();
    expect(document.querySelectorAll(".resolver-list button")).toHaveLength(3);
    expect(screen.getByText("Bolivia")).toBeInTheDocument();
    expect(screen.getByText("El Salvador")).toBeInTheDocument();
    expect(screen.getByText("Honduras")).toBeInTheDocument();
    expect(metricValue("found")).toBe("0");
  });

  it("reset clears only the active progress key according to current behavior", async () => {
    const user = userEvent.setup();
    const otherKey = "subdivision-quiz:progress:world:world";
    const activeKey = "subdivision-quiz:progress:country:MEX";
    window.localStorage.setItem(otherKey, JSON.stringify(["keep-me"]));
    await renderLoaded("/?country=MEX&mode=type");

    await user.type(screen.getByPlaceholderText("Type a subdivision"), "CDMX");
    await user.keyboard("{Enter}");
    await screen.findByText("Added Mexico City.");
    await user.click(screen.getByText("Options"));
    await user.click(screen.getByRole("button", { name: "Reset progress" }));

    expect(screen.getByRole("alertdialog")).toHaveTextContent("Restart the Mexico quiz?");
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", { name: "Reset progress" }),
    );
    await waitFor(() => expect(window.localStorage.getItem(activeKey)).toBe("[]"));
    expect(window.localStorage.getItem(otherKey)).toBe(JSON.stringify(["keep-me"]));
    expect(screen.getByText("Progress reset.")).toBeInTheDocument();
  });
});

describe("App Find mode", () => {
  it("loads current-target media under React StrictMode in dev", async () => {
    mockRandomForFeature("JPN", "Hokkaidō");
    window.history.pushState(null, "", "/?country=JPN&mode=find");

    render(
      <StrictMode>
        <App />
      </StrictMode>,
    );

    await waitForFeatureCount(47);
    expect(
      (await screen.findAllByAltText("Flag for current subdivision")).length,
    ).toBeGreaterThan(0);
  });

  it("chooses a deterministic current target and shows media when available", async () => {
    const hokkaido = mockRandomForFeature("JPN", "Hokkaidō");

    await renderLoaded("/?country=JPN&mode=find");

    const findHud = document.querySelector(".find-map-hud") as HTMLElement;
    const prompt = await within(findHud).findByText("Hokkaidō");
    expect(findHud).toContainElement(prompt);
    expect(document.querySelector(".map-heading-actions")).toContainElement(
      screen.getByRole("button", { name: "Hint" }),
    );
    await waitFor(() =>
      expect(screen.getByTestId("quiz-map")).toHaveAttribute(
        "data-current-target-id",
        hokkaido.properties.id,
      ),
    );
    expect(screen.getAllByText("北海道").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Hokkaidō").length).toBeGreaterThan(0);
    expect(
      (await screen.findAllByAltText("Flag for current subdivision")).length,
    ).toBeGreaterThan(0);
  });

  it("clicking the correct map region marks the target completed", async () => {
    const target = mockRandomForFeature("JPN", "Hokkaidō");
    const user = userEvent.setup();
    await renderLoaded("/?country=JPN&mode=find");

    await user.click(screen.getByTestId(`mock-map-feature-${target.properties.id}`));

    expect(screen.getByText(/^Correct:/)).toBeInTheDocument();
    expect(metricValue("done")).toBe("1");
    expect(metricValue("left")).toBe("46");
    await user.click(screen.getByRole("button", { name: /Review 1/ }));
    expect(screen.getByRole("heading", { name: "Completed" })).toBeInTheDocument();
    expect(screen.getAllByText("Hokkaidō").length).toBeGreaterThan(0);
    await waitFor(() =>
      expect(screen.getAllByAltText(`Flag for ${target.properties.name}`).length).toBeGreaterThanOrEqual(1),
    );
  });

  it("wrong clicks increment wrong count, announce feedback, and keep tried regions identifiable", async () => {
    const target = mockRandomForFeature("JPN", "Hokkaidō");
    const wrong = featuresFor("JPN").find(
      (feature) => feature.properties.id !== target.properties.id,
    );
    expect(wrong).toBeTruthy();
    const user = userEvent.setup();
    await renderLoaded("/?country=JPN&mode=find");

    await user.click(screen.getByTestId(`mock-map-feature-${wrong!.properties.id}`));

    expect(metricValue("wrong")).toBe("1");
    expect(screen.getByRole("status")).toHaveTextContent(/Try again\./);
    expect(screen.getByRole("status")).toHaveClass("sr-only");
    expect(screen.getByTestId(`mock-map-feature-${wrong!.properties.id}`)).toHaveClass(
      "is-wrong",
    );
    await user.click(screen.getByRole("button", { name: /Review 0/ }));
    expect(screen.getByText("Wrong clicks")).toBeInTheDocument();
    expect(screen.getAllByText(wrong!.properties.name).length).toBeGreaterThan(0);
  });

  it("increments hints up to the current maximum", async () => {
    mockRandomForFeature("JPN", "Hokkaidō");
    const user = userEvent.setup();
    await renderLoaded("/?country=JPN&mode=find");

    const hintButton = screen.getByRole("button", { name: "Hint" });
    await user.click(hintButton);

    // The first hint names the country instead of drawing an outline.
    expect(screen.getByText("In Japan.")).toBeInTheDocument();

    await user.click(hintButton);
    await user.click(hintButton);

    expect(metricValue("hints")).toBe("3");
    expect(screen.getByTestId("quiz-map")).toHaveAttribute("data-hint-level", "3");
    expect(screen.getByText("Hint: Inside the small outline.")).toBeInTheDocument();
    expect(hintButton).toBeDisabled();
  });

  it("reveal completes the current target as revealed and saves find progress", async () => {
    const target = mockRandomForFeature("JPN", "Hokkaidō");
    const user = userEvent.setup();
    await renderLoaded("/?country=JPN&mode=find");

    await user.click(screen.getByRole("button", { name: "Show answer" }));

    expect(screen.getByText(/^Revealed:/)).toBeInTheDocument();
    expect(metricValue("done")).toBe("1");
    await waitFor(() => {
      expect(
        JSON.parse(
          window.localStorage.getItem("subdivision-quiz:find-progress:country:JPN") ||
            "{}",
        ),
      ).toMatchObject({
        correct: [],
        revealed: [target.properties.id],
        stats: { hints: 0, reveals: 1, skips: 0, wrong: 0 },
      });
    });
  });

  it("skip defers the current target and persists skip stats", async () => {
    const target = mockRandomForFeature("JPN", "Hokkaidō");
    const user = userEvent.setup();
    await renderLoaded("/?country=JPN&mode=find");

    await user.click(screen.getByRole("button", { name: "Skip" }));

    expect(screen.getByText("Skipped Hokkaidō for now. It can come back later.")).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByTestId("quiz-map")).not.toHaveAttribute(
        "data-current-target-id",
        target.properties.id,
      ),
    );
    await waitFor(() => {
      const saved = JSON.parse(
        window.localStorage.getItem("subdivision-quiz:find-progress:country:JPN") ||
          "{}",
      );
      expect(saved.stats.skips).toBe(1);
    });
  });

  it("preserves give-up and reset confirmation behavior", async () => {
    mockRandomForFeature("JPN", "Hokkaidō");
    const user = userEvent.setup();
    await renderLoaded("/?country=JPN&mode=find");

    await user.click(screen.getByRole("button", { name: "Hint" }));
    await user.click(screen.getByText("Options"));
    await user.click(screen.getByRole("button", { name: "Reset progress" }));

    let dialog = screen.getByRole("alertdialog");
    expect(dialog).toHaveTextContent("Restart the Japan quiz?");
    await user.click(within(dialog).getByRole("button", { name: "Reset progress" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.getByText("Progress reset.")).toBeInTheDocument();

    await user.click(screen.getByText("Options"));
    await user.click(screen.getByRole("button", { name: "End and reveal" }));

    dialog = screen.getByRole("alertdialog");
    expect(dialog).toHaveTextContent("End the Japan quiz and reveal the remaining answers?");
    await user.click(within(dialog).getByRole("button", { name: "Keep playing" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.queryByText("Quiz ended")).not.toBeInTheDocument();

    await user.click(screen.getByText("Options"));
    await user.click(screen.getByRole("button", { name: "End and reveal" }));
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", { name: "End and reveal" }),
    );
    expect(window.confirm).not.toHaveBeenCalled();

    expect(screen.getByText("Quiz ended. The remaining subdivisions are revealed.")).toBeInTheDocument();
    expect(screen.getAllByText("Quiz ended").length).toBeGreaterThan(0);

    const receipt = screen.getByRole("dialog", { name: "Japan" });
    expect(within(receipt).getByText("Ended")).toBeInTheDocument();
    expect(
      within(receipt).getByText("The remaining subdivisions are revealed."),
    ).toBeInTheDocument();

    await user.click(
      within(receipt).getByRole("button", { name: "Review answers" }),
    );
    expect(screen.getByRole("heading", { name: "Missing" })).toBeInTheDocument();
  });
});
