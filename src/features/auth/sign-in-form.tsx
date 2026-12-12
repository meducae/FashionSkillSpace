"use client";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition, type FormEvent } from "react";
import { Form } from "react-aria-components";
import { routes } from "@/features/shell/routes";
import { Button, Link, TextField } from "@/ui";
import { signIn } from "./api";
import { signInErrorKey, translateFieldIssues } from "./errors";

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
      setFieldErrors(translateFieldIssues(t as unknown as Parameters<typeof translateFieldIssues>[0], result.fieldIssues));
      setFormError(t(signInErrorKey(result.code)));
    });
  }

  const signUpHref = next === routes.studio ? routes.signup : `${routes.signup}?next=${encodeURIComponent(next)}`;

  return (
    <Form onSubmit={onSubmit} validationErrors={fieldErrors} className="flex flex-col gap-5" aria-busy={pending}>
      <TextField
        name="email"
        type="email"
        size="lg"
        label={t("signin.email")}
        autoComplete="email"
        inputMode="email"
        isRequired
        validate={(v) => (!v.trim() ? t("field.required") : EMAIL.test(v.trim()) ? null : t("field.invalidEmail"))}
      />
      <TextField
        name="password"
        type="password"
        size="lg"
        label={t("signin.password")}
        autoComplete="current-password"
        isRequired
        validate={(v) => (v ? null : t("field.required"))}
      />
      <p role="alert" aria-live="assertive" className="text-body-sm text-danger empty:hidden">
        {formError}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-4">
        <Button type="submit" variant="primary" size="lg" isPending={pending}>
          {pending ? t("signin.submitting") : t("signin.submit")}
        </Button>
        <p className="text-body-sm text-ink-2">
          {t("signin.noAccount")}{" "}
          <Link href={signUpHref} variant="inline">
            {t("signin.createAccount")}
          </Link>
        </p>
      </div>
    </Form>
  );
}
