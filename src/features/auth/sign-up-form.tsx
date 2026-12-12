"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition, type FormEvent } from "react";
import { Form } from "react-aria-components";
import { PROJECT_ROLES, type ProjectRole } from "@/contracts/roles";
import { routes } from "@/features/shell/routes";
import { useRoleLabels } from "@/features/shell/labels";
import { signUp } from "./api";
import { HANDLE_PATTERN, PASSWORD_MIN, signUpErrorKey, suggestHandle } from "./errors";
import { RuledRadioList, RuledTextField } from "./fields";
import { SubmitButton } from "./submit-button";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Houses onboard their representatives; everyone else can join directly. */
const SIGNUP_ROLES = PROJECT_ROLES.filter((r) => r !== "brand_rep");

export function SignUpForm({ next }: { next: string }) {
  const t = useTranslations("auth");
  const roleLabel = useRoleLabels();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [handleTouched, setHandleTouched] = useState(false);
  const shownHandle = handleTouched ? handle : suggestHandle(name);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const input = {
      name: String(data.get("name") ?? "").trim(),
      handle: String(data.get("handle") ?? "").trim(),
      email: String(data.get("email") ?? "").trim(),
      password: String(data.get("password") ?? ""),
      primaryRole: String(data.get("primaryRole") ?? "") as ProjectRole,
    };
    setFormError(null);
    setFieldErrors({});
    startTransition(async () => {
      const result = await signUp(input);
      if (result.ok) {
        router.replace(next);
        router.refresh();
        return;
      }
      const errors = { ...result.fieldErrors };
      if (result.code === "handle_taken") errors.handle = [t("signup.errors.handleTaken")];
      if (result.code === "email_taken") errors.email = [t("signup.errors.emailTaken")];
      setFieldErrors(errors);
      setFormError(t(signUpErrorKey(result.code)));
    });
  }

  return (
    <Form onSubmit={onSubmit} validationErrors={fieldErrors} className="flex flex-col gap-7" aria-busy={pending}>
      <RuledTextField
        name="name"
        label={t("signup.name")}
        autoComplete="name"
        isRequired
        value={name}
        onChange={setName}
        validate={(v) => (v.trim().length >= 2 ? null : t("field.required"))}
      />
      <RuledTextField
        name="handle"
        label={t("signup.handle")}
        autoComplete="username"
        autoCapitalize="none"
        spellCheck="false"
        isRequired
        value={shownHandle}
        onChange={(v) => {
          setHandleTouched(true);
          setHandle(v.toLowerCase());
        }}
        hint={t("signup.handleHint", { handle: shownHandle || "…" })}
        inputClassName="font-mono text-body-sm"
        validate={(v) => (HANDLE_PATTERN.test(v) ? null : t("field.handleFormat"))}
      />
      <RuledTextField
        name="email"
        type="email"
        label={t("signup.email")}
        autoComplete="email"
        inputMode="email"
        isRequired
        validate={(v) => (!v.trim() ? t("field.required") : EMAIL.test(v.trim()) ? null : t("field.invalidEmail"))}
      />
      <RuledTextField
        name="password"
        type="password"
        label={t("signup.password")}
        autoComplete="new-password"
        isRequired
        hint={t("signup.passwordHint", { min: PASSWORD_MIN })}
        validate={(v) => (v.length >= PASSWORD_MIN ? null : t("field.tooShort", { min: PASSWORD_MIN }))}
      />
      <RuledRadioList
        name="primaryRole"
        label={t("signup.role")}
        hint={t("signup.roleHint")}
        isRequired
        options={SIGNUP_ROLES.map((role) => ({
          value: role,
          label: roleLabel.name(role),
          description: roleLabel.responsibility(role) ?? undefined,
        }))}
        validate={(v) => (v ? null : t("field.required"))}
      />
      <p className="text-ui-md text-ink-3">{t("signup.privacy")}</p>
      <p role="alert" aria-live="assertive" className="text-body-sm text-danger empty:hidden">
        {formError}
      </p>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
        <SubmitButton pending={pending} label={t("signup.submit")} pendingLabel={t("signup.submitting")} />
        <p className="text-body-sm text-ink-2">
          {t("signup.haveAccount")}{" "}
          <Link
            href={next === routes.studio ? routes.signin : `${routes.signin}?next=${encodeURIComponent(next)}`}
            className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
          >
            {t("signup.signIn")}
          </Link>
        </p>
      </div>
    </Form>
  );
}
