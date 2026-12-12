/**
 * Role and skill labels come from atelier-product's namespaces (messages/<locale>/roles.json, skills.json).
 * Both files wrap their content in a key of the same name, so the full paths are:
 *   roles.roles.<role>.{name,short,responsibility,contribution} · roles.capabilities.<cap…>
 *   skills.skills.<skill>.{name,description,evidence} · skills.skills.bands.<band>.{name,meaning} · skills.skills.method
 * If a key is missing (namespace not landed yet) we show the stable id rather than a broken key path.
 */
import { useTranslations } from "next-intl";
import type { ProjectRole } from "@/contracts/roles";
import type { SkillBand, SkillId } from "@/contracts/skills";

export type T = {
  (key: string, values?: Record<string, string | number>): string;
  has: (key: string) => boolean;
};

const humanise = (id: string) => id.replace(/_/g, " ");

export function roleApi(t: T) {
  return {
    name: (role: ProjectRole) => (t.has(`${role}.name`) ? t(`${role}.name`) : humanise(role)),
    short: (role: ProjectRole) =>
      t.has(`${role}.short`) ? t(`${role}.short`) : t.has(`${role}.name`) ? t(`${role}.name`) : humanise(role),
    responsibility: (role: ProjectRole) => (t.has(`${role}.responsibility`) ? t(`${role}.responsibility`) : null),
    contribution: (role: ProjectRole) => (t.has(`${role}.contribution`) ? t(`${role}.contribution`) : null),
  };
}

export function skillApi(t: T) {
  return {
    name: (skill: SkillId) => (t.has(`${skill}.name`) ? t(`${skill}.name`) : humanise(skill)),
    description: (skill: SkillId) => (t.has(`${skill}.description`) ? t(`${skill}.description`) : null),
    evidence: (skill: SkillId) => (t.has(`${skill}.evidence`) ? t(`${skill}.evidence`) : null),
    method: () => (t.has("method") ? t("method") : null),
    band: (band: SkillBand) => (t.has(`bands.${band}.name`) ? t(`bands.${band}.name`) : humanise(band)),
    bandMeaning: (band: SkillBand) => (t.has(`bands.${band}.meaning`) ? t(`bands.${band}.meaning`) : null),
  };
}

export type RoleLabels = ReturnType<typeof roleApi>;
export type SkillLabels = ReturnType<typeof skillApi>;

export function useRoleLabels(): RoleLabels {
  return roleApi(useTranslations("roles.roles") as unknown as T);
}

export function useSkillLabels(): SkillLabels {
  return skillApi(useTranslations("skills.skills") as unknown as T);
}
