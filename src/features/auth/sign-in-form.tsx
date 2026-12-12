"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition, type FormEvent } from "react";
import { Form } from "react-aria-components";
import { routes } from "@/features/shell/routes";
import { signIn } from "./api";
import { signInErrorKey } from "./errors";
import { RuledTextField } from "./fields";
import { SubmitButton } from "./submit-button";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function SignInForm({ next }: { next: string }) {
  const t = useTranslations("auth");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    setFormError(null);
    setFieldErrors({});
    startTransition(async () => {
      const result = await signIn({ email, password });
      if (result.ok) {
        router.replace(next);
        router.refresh();
        return;
      }
      setFieldErrors(result.fieldErrors);
      setFormError(t(signInErrorKey(result.code)));
    });
  }

  return (
    <Form onSubmit={onSubmit} validationErrors={fieldErrors} className="flex flex-col gap-7" aria-busy={pending}>
      <RuledTextField
        name="email"
        type="email"
        label={t("signin.email")}
        autoComplete="email"
        inputMode="email"
        isRequired
        validate={(v) => (!v.trim() ? t("field.required") : EMAIL.test(v.trim()) ? null : t("field.invalidEmail"))}
      />
      <RuledTextField
        name="password"
        type="password"
        label={t("signin.password")}
        autoComplete="current-password"
        isRequired
        validate={(v) => (v ? null : t("field.required"))}
      />
      <p role="alert" aria-live="assertive" className="text-body-sm text-danger empty:hidden">
        {formError}
      </p>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
        <SubmitButton pending={pending} label={t("signin.submit")} pendingLabel={t("signin.submitting")} />
        <p className="text-body-sm text-ink-2">
          {t("signin.noAccount")}{" "}
          <Link
            href={next === routes.studio ? routes.signup : `${routes.signup}?next=${encodeURIComponent(next)}`}
            className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
          >
            {t("signin.createAccount")}
          </Link>
        </p>
      </div>
    </Form>
  );
}
