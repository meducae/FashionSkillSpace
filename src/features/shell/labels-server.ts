import "server-only";
import { getTranslations } from "next-intl/server";
import { roleApi, skillApi, type RoleLabels, type SkillLabels, type T } from "./labels";

export async function getRoleLabels(): Promise<RoleLabels> {
  return roleApi((await getTranslations("roles.roles")) as unknown as T);
}

export async function getSkillLabels(): Promise<SkillLabels> {
  return skillApi((await getTranslations("skills.skills")) as unknown as T);
}
