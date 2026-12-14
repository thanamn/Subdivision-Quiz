import type { CountryLevelIndex, Scope } from "../domain/types";

export function LevelPicker({
  countryLevels,
  scope,
  setScope,
}: {
  countryLevels: CountryLevelIndex;
  scope: Scope;
  setScope: (scope: Scope) => void;
}) {
  if (scope.kind !== "country") {
    return null;
  }

  const config = countryLevels[scope.value];
  if (!config || config.levels.length < 2) {
    return null;
  }

  const selected = scope.level || config.defaultLevelId;

  return (
    <label className="level-picker">
      <span>Level</span>
      <select
        aria-label="Map level"
        value={selected}
        onChange={(event) => {
          const level = event.target.value;
          setScope(
            level === config.defaultLevelId
              ? { kind: "country", value: scope.value }
              : { kind: "country", value: scope.value, level },
          );
        }}
      >
        {config.levels.map((level) => (
          <option key={level.id} value={level.id}>
            {level.label} ({level.count.toLocaleString()})
          </option>
        ))}
      </select>
    </label>
  );
}
