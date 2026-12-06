"use client";

import { useLocale, useTranslations } from "next-intl";
import { useActionState, useEffect, useState } from "react";

import { PHONE_EXAMPLE } from "@/components/commerce/checkout-form";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { isolateLtr } from "@/lib/format";
import type { AppLocale } from "@/lib/types";

import { unlockOrder } from "./actions";
import { UNLOCK_IDLE, type UnlockState } from "./unlock-state";

const PHONE_ID = "unlock-phone";

/**
 * One field: the mobile number used on the request. The number is posted to
 * a server action, never put in the URL, and the answer for a wrong number
 * is the same whether or not the request exists.
 */
export function UnlockForm({ number }: { number: string }) {
  const t = useTranslations();
  const locale = useLocale() as AppLocale;
  const [state, formAction, pending] = useActionState(unlockOrder, UNLOCK_IDLE);
  // Controlled, so a refused attempt leaves what was typed in place.
  const [phone, setPhone] = useState("");
  const [answered, setAnswered] = useState<UnlockState>(UNLOCK_IDLE);

  // A refused attempt puts the focus back on the number, where the reason is read out.
  useEffect(() => {
    if (state.status === "error" && state.code !== "TRY_LATER") {
      document.getElementById(PHONE_ID)?.focus();
    }
  }, [state]);

  const example = locale === "ar" ? isolateLtr(PHONE_EXAMPLE) : PHONE_EXAMPLE;
  // The message belongs to the attempt it answered; editing the number clears it.
  const shown = state !== answered && state.status === "error" ? state.code : null;
  const fieldError =
    shown === "INVALID_PHONE"
      ? t("order.locked.invalidPhone", { example })
      : shown === "NO_MATCH"
        ? t("order.locked.noMatch")
        : null;

  return (
    <form action={formAction} noValidate className="mt-8 max-w-md">
      {shown === "TRY_LATER" ? (
        <Notice tone="warning" live title={t("order.locked.rateLimitedTitle")} className="mb-6">
          {t("order.locked.rateLimited")}
        </Notice>
      ) : null}
      <input type="hidden" name="number" value={number} />
      <input type="hidden" name="locale" value={locale} />
      <TextField
        id={PHONE_ID}
        className={locale === "ar" ? "[&_input]:text-end" : undefined}
        label={t("order.locked.phone")}
        hint={t("order.locked.phoneHint", { example })}
        error={fieldError}
        name="phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        dir="ltr"
        required
        value={phone}
        onChange={(event) => {
          setPhone(event.target.value);
          setAnswered(state);
        }}
      />
      <Button type="submit" loading={pending} className="mt-5">
        {t("order.locked.submit")}
      </Button>
    </form>
  );
}
