import entityTable from "../../data/canonical/policies/entities.json";

export type EntityType = "sovereign" | "limited-recognition" | "territory" | "other";

export type EntityInfo = {
  code: string;
  entityType: EntityType;
  continent: string;
};

const ENTITIES = new Map<string, EntityInfo>(
  entityTable.entities.map((entity) => [
    entity.code,
    {
      code: entity.code,
      entityType: entity.entityType as EntityType,
      continent: entity.continent,
    },
  ]),
);

/** What a runtime country code is and which continent it is on (Wikipedia-derived). */
export function entityFor(code: string) {
  return ENTITIES.get(code);
}

/** Sovereign and limited-recognition states are the "countries"; the rest are territories and special areas. */
export function isTerritoryType(type: EntityType | undefined) {
  return type === "territory" || type === "other";
}
