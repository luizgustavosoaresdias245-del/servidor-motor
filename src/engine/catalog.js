import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const catalogPath = resolve(here, "../../profiles/catalog.json");
const catalog = JSON.parse(readFileSync(catalogPath, "utf8"));

export function listProfiles() {
  return catalog.profiles;
}

export function getProfile(id) {
  return catalog.profiles.find((profile) => profile.id === id) ?? null;
}
