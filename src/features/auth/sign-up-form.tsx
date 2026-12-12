"use client";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition, type FormEvent } from "react";
import { Form } from "react-aria-components";
import { PROJECT_ROLES, type ProjectRole } from "@/contracts/roles";
import { useRoleLabels } from "@/features/shell/labels";
import { routes } from "@/features/shell/routes";
import { Button, Link, Radio, RadioGroup, TextField } from "@/ui";
import { signUp } from "./api";
import { HANDLE_PATTERN, PASSWORD_MIN, signUpErrorKey, suggestHandle, translateFieldIssues } from "./errors";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Houses onboard their representatives; everyone else can join directly. */
const SIGNUP_ROLES: readonly ProjectRole[] = PROJECT_ROLES.filter((r) => r !== "brand_rep");

export function SignUpForm({ next, initialRole }: { next: string; initialRole?: ProjectRole | null }) {
  const t = useTranslations("auth");
  const roleLabel = useRoleLabels();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [handleTouched, setHandleTouched] = useState(false);
  const [role, setRole] = useState<string>(initialRole && SIGNUP_ROLES.includes(initialRole) ? initialRole : "");
  const shownHandle = handleTouched ? handle : suggestHandle(name);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const input = {
      name: String(data.get("name") ?? "").trim(),
      handle: String(data.get("handle") ?? "").trim(),
      email: String(data.get("email") ?? "").trim(),
      password: String(data.get("password") ?? ""),
      primaryRole: role as ProjectRole,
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
      const errors = translateFieldIssues(t as unknown as Parameters<typeof translateFieldIssues>[0], result.fieldIssues);
      if (result.code === "handle_taken") errors.handle = [t("signup.errors.handleTaken")];
      if (result.code === "email_taken") errors.email = [t("signup.errors.emailTaken")];
      setFieldErrors(errors);
      setFormError(t(signUpErrorKey(result.code)));
    });
  }

  const signInHref = next === routes.studio ? routes.signin : `${routes.signin}?next=${encodeURIComponent(next)}`;

  return (
    <Form onSubmit={onSubmit} validationErrors={fieldErrors} className="flex flex-col gap-5" aria-busy={pending}>
      <TextField
        name="name"
        size="lg"
        label={t("signup.name")}
        autoComplete="name"
        isRequired
        value={name}
        onChange={setName}
        validate={(v) => (v.trim().length >= 2 ? null : t("field.required"))}
      />
      <TextField
        name="handle"
        size="lg"
        label={t("signup.handle")}
        autoComplete="username"
        spellCheck="false"
        isRequired
        value={shownHandle}
        onChange={(v) => {
          setHandleTouched(true);
          setHandle(v.toLowerCase());
        }}
        description={t("signup.handleHint", { handle: shownHandle || "…" })}
        validate={(v) => (HANDLE_PATTERN.test(v) ? null : t("field.handleFormat"))}
      />
      <TextField
        name="email"
        type="email"
        size="lg"
        label={t("signup.email")}
        autoComplete="email"
        inputMode="email"
        isRequired
        validate={(v) => (!v.trim() ? t("field.required") : EMAIL.test(v.trim()) ? null : t("field.invalidEmail"))}
      />
      <TextField
        name="password"
        type="password"
        size="lg"
        label={t("signup.password")}
        autoComplete="new-password"
        isRequired
        description={t("signup.passwordHint", { min: PASSWORD_MIN })}
        validate={(v) => (v.length >= PASSWORD_MIN ? null : t("field.tooShort", { min: PASSWORD_MIN }))}
      />
      <RadioGroup
        name="primaryRole"
        label={t("signup.role")}
        description={t("signup.roleHint")}
        value={role}
        onChange={setRole}
        isRequired
        validate={(v) => (v ? null : t("field.required"))}
        className="mt-2"
      >
        <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
          {SIGNUP_ROLES.map((r) => (
            <Radio key={r} value={r}>
              <span className="flex flex-col">
                <span className="text-body-sm text-ink">{roleLabel.name(r)}</span>
                {roleLabel.responsibility(r) ? (
                  <span className="text-ui-md text-ink-2">{roleLabel.responsibility(r)}</span>
                ) : null}
              </span>
            </Radio>
          ))}
        </div>
      </RadioGroup>
      <p className="text-ui-md text-ink-2">{t("signup.privacy")}</p>
      <p role="alert" aria-live="assertive" className="text-body-sm text-danger empty:hidden">
        {formError}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-4">
        <Button type="submit" variant="primary" size="lg" isPending={pending}>
          {pending ? t("signup.submitting") : t("signup.submit")}
        </Button>
        <p className="text-body-sm text-ink-2">
          {t("signup.haveAccount")}{" "}
          <Link href={signInHref} variant="inline">
            {t("signup.signIn")}
          </Link>
        </p>
      </div>
    </Form>
  );
}
