"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type MouseEvent, type ReactNode } from "react";

import { Button, ButtonLink } from "@/components/ui/Button";
import { SelectField, TextAreaField, TextField } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { Notice, type NoticeTone } from "@/components/ui/Notice";
import { Link, useRouter } from "@/i18n/navigation";
import { apiRequest } from "@/lib/api/client";
import type { CartView } from "@/lib/cart/view";
import { formatMoney, formatNumber, formatOrderNumber, isolateLtr } from "@/lib/format";
import type { AppLocale } from "@/lib/types";
import { cn } from "@/lib/ui/cn";

import { hydrateCart, refreshCart, useCart } from "./cart-store";
import { clearDraft, readDraft, writeDraft } from "./checkout-draft";
import {
  EMAIL_EXAMPLE,
  EMPTY_CHECKOUT_VALUES,
  PHONE_EXAMPLE,
  createKeyKeeper,
  errorMessageKey,
  fieldDomId,
  fieldsWithErrors,
  requestSignature,
  sortedGovernorates,
  submitProblem,
  validateCheckout,
  validateField,
  type CheckoutField,
  type CheckoutValues,
  type FieldErrorCodes,
  type SubmitProblem,
} from "./checkout-form";
import { CheckoutSummary } from "./CheckoutSummary";

type Phase = "idle" | "sending" | "done";
type ShownProblem = Exclude<SubmitProblem, { kind: "validation" }>;

/** Keeps a focused control clear of the sticky header when the error summary jumps to it. */
const FIELD = "[&_:is(input,select,textarea)]:scroll-mt-32";
/** A left-to-right value (phone, email) still starts at the reading edge of an Arabic form. */
const LTR_VALUE_IN_RTL = "[&_input]:text-end";

const TEXT_LINK =
  "font-medium text-ink underline decoration-line-strong underline-offset-4 transition-[text-decoration-color] duration-(--duration-hover) ease-out hover:decoration-ink";

function withError(errors: FieldErrorCodes, field: CheckoutField, code: string | null): FieldErrorCodes {
  const next = { ...errors };
  if (code === null) {
    delete next[field];
  } else {
    next[field] = code;
  }
  return next;
}

/**
 * Checkout in preview mode: one form that sends an order request. It never
 * takes or shows a way to pay. The only amount it sends is the total on
 * screen, so the server can refuse a request made against an old price.
 */
export function CheckoutForm({ initial }: { initial: CartView }) {
  const t = useTranslations();
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const { view: stored } = useCart();
  const view = stored ?? initial;

  const [values, setValues] = useState<CheckoutValues>(() => readDraft() ?? EMPTY_CHECKOUT_VALUES);
  const [errors, setErrors] = useState<FieldErrorCodes>({});
  const [attempted, setAttempted] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [problem, setProblem] = useState<ShownProblem | null>(null);
  const [summaryFocus, setSummaryFocus] = useState(0);
  const [keeper] = useState(() => createKeyKeeper());
  const [dirty, setDirty] = useState<ReadonlySet<CheckoutField>>(() => new Set());
  const sending = useRef(false);
  const summaryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    hydrateCart(initial);
  }, [initial]);

  // After a failed submit the summary of what to fix takes the focus.
  useEffect(() => {
    if (summaryFocus > 0) {
      summaryRef.current?.focus();
    }
  }, [summaryFocus]);

  function change(field: CheckoutField, value: string) {
    const next = { ...values, [field]: value };
    setValues(next);
    writeDraft(next);
    setDirty((current) => (current.has(field) ? current : new Set(current).add(field)));
    // A field that is showing an error is re-checked as it is corrected.
    if (errors[field] !== undefined) {
      setErrors((current) => withError(current, field, validateField(next, field)));
    }
  }

  function blur(field: CheckoutField) {
    if (dirty.has(field) || attempted) {
      setErrors((current) => withError(current, field, validateField(values, field)));
    }
  }

  function showFieldErrors(found: FieldErrorCodes) {
    setErrors(found);
    setSummaryFocus((count) => count + 1);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current || phase === "done") {
      return;
    }
    setAttempted(true);
    setProblem(null);
    if (view.hasErrors) {
      setProblem({ kind: "unavailable", cart: null });
      return;
    }

    const shownTotalMinor = view.totals.totalMinor;
    const meta = { locale, expectedTotalMinor: shownTotalMinor };
    const idempotencyKey = keeper.keyFor(requestSignature(values, meta));
    const checked = validateCheckout(values, { ...meta, idempotencyKey });
    if (!checked.ok) {
      if (fieldsWithErrors(checked.errors).length > 0) {
        showFieldErrors(checked.errors);
      } else {
        setErrors({});
        setProblem({ kind: "failed" });
      }
      return;
    }
    setErrors({});

    sending.current = true;
    setPhase("sending");
    const result = await apiRequest<{ orderNumber?: unknown }>("POST", "/api/checkout/orders", checked.body);
    sending.current = false;

    if (result.ok) {
      const orderNumber = result.data?.orderNumber;
      if (typeof orderNumber === "number" && Number.isSafeInteger(orderNumber) && orderNumber > 0) {
        setPhase("done");
        clearDraft();
        void refreshCart();
        router.replace(`/checkout/confirmation/${orderNumber}`);
        return;
      }
      setPhase("idle");
      setProblem({ kind: "failed" });
      return;
    }

    setPhase("idle");
    const outcome = submitProblem(result.problem, shownTotalMinor);
    switch (outcome.kind) {
      case "validation":
        showFieldErrors(outcome.errors);
        return;
      case "priceChanged":
      case "unavailable":
        // The 409 carries the cart as the server now prices it: the summary and the total follow it.
        if (outcome.cart) {
          hydrateCart(outcome.cart);
        } else {
          void refreshCart();
        }
        break;
      case "cartEmpty":
      case "alreadyOrdered":
      case "cartChanged":
        void refreshCart();
        break;
      case "keyReused":
        keeper.reset();
        break;
      default:
        break;
    }
    setProblem(outcome);
  }

  function focusField(event: MouseEvent<HTMLAnchorElement>, field: CheckoutField) {
    event.preventDefault();
    document.getElementById(fieldDomId(field))?.focus();
  }

  // ---- Copy, computed here so the markup below only places it ----

  const phoneExample = locale === "ar" ? isolateLtr(PHONE_EXAMPLE) : PHONE_EXAMPLE;
  const emailExample = locale === "ar" ? isolateLtr(EMAIL_EXAMPLE) : EMAIL_EXAMPLE;
  const optional = t("common.optional");
  const labels: Record<CheckoutField, string> = {
    "contact.name": t("checkout.fields.name"),
    "contact.phone": t("checkout.fields.phone"),
    "contact.email": t("checkout.fields.email"),
    "address.governorate": t("checkout.fields.governorate"),
    "address.city": t("checkout.fields.city"),
    "address.street": t("checkout.fields.street"),
    "address.building": t("checkout.fields.building"),
    "address.floor": t("checkout.fields.floor"),
    "address.apartment": t("checkout.fields.apartment"),
    "address.landmark": t("checkout.fields.landmark"),
    note: t("checkout.fields.note"),
  };
  const messageFor = (field: CheckoutField): string | null => {
    const code = errors[field];
    return code === undefined
      ? null
      : t(`checkout.errors.${errorMessageKey(field, code)}`, {
          example: field === "contact.email" ? emailExample : phoneExample,
        });
  };
  const control = (field: CheckoutField) => ({
    id: fieldDomId(field),
    label: labels[field],
    value: values[field],
    error: messageFor(field),
    onBlur: () => blur(field),
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      change(field, event.target.value),
  });
  const fields = {
    name: control("contact.name"),
    phone: control("contact.phone"),
    email: control("contact.email"),
    governorate: control("address.governorate"),
    city: control("address.city"),
    street: control("address.street"),
    building: control("address.building"),
    floor: control("address.floor"),
    apartment: control("address.apartment"),
    landmark: control("address.landmark"),
    note: control("note"),
  };
  const governorates = sortedGovernorates(locale);
  const invalidFields = attempted ? fieldsWithErrors(errors) : [];
  const totalText = formatMoney(view.totals.totalMinor, locale);
  const statusText =
    phase === "sending" ? t("checkout.sending") : phase === "done" ? t("checkout.redirecting") : "";

  let problemNotice: ReactNode = null;
  if (problem) {
    const notice = (tone: NoticeTone, title: string, body: string, action?: ReactNode) => (
      <Notice tone={tone} live title={title} className="motion-sheet mb-6">
        <p>{body}</p>
        {action}
      </Notice>
    );
    const linkClass = cn(TEXT_LINK, "mt-1 inline-flex min-h-11 items-center");
    switch (problem.kind) {
      case "priceChanged":
        problemNotice = notice(
          "warning",
          t("checkout.problems.priceChangedTitle"),
          t("checkout.problems.priceChanged", {
            from: formatMoney(problem.fromMinor, locale),
            to: formatMoney(problem.toMinor ?? view.totals.totalMinor, locale),
          }),
        );
        break;
      case "unavailable":
        problemNotice = notice(
          "error",
          t("checkout.problems.unavailableTitle"),
          t("checkout.problems.unavailable"),
          <Link href="/cart" className={linkClass}>
            {t("checkout.problems.cartLink")}
          </Link>,
        );
        break;
      case "cartEmpty":
        problemNotice = notice("warning", t("checkout.problems.cartEmptyTitle"), t("checkout.problems.cartEmpty"));
        break;
      case "alreadyOrdered":
        problemNotice = notice(
          "info",
          t("checkout.problems.alreadyOrderedTitle"),
          t("checkout.problems.alreadyOrdered"),
          problem.orderNumber !== null ? (
            <Link href={`/checkout/confirmation/${problem.orderNumber}`} className={linkClass}>
              {t("checkout.problems.alreadyOrderedLink", {
                number: formatOrderNumber(problem.orderNumber, locale),
              })}
            </Link>
          ) : null,
        );
        break;
      case "keyReused":
        problemNotice = notice("warning", t("checkout.problems.keyReusedTitle"), t("checkout.problems.keyReused"));
        break;
      case "cartChanged":
        problemNotice = notice("warning", t("checkout.problems.cartChangedTitle"), t("checkout.problems.cartChanged"));
        break;
      case "rateLimited":
        problemNotice = notice("warning", t("checkout.problems.rateLimitedTitle"), t("checkout.problems.rateLimited"));
        break;
      case "network":
        problemNotice = notice("error", t("checkout.problems.networkTitle"), t("checkout.problems.network"));
        break;
      default:
        problemNotice = notice("error", t("checkout.problems.failedTitle"), t("checkout.problems.failed"));
        break;
    }
  }

  // An empty cart has nothing to send. What was typed stays in memory for when the customer comes back.
  if (view.empty && phase !== "done") {
    return (
      <div className="mt-8 max-w-2xl md:mt-10">
        {problemNotice}
        <h2 className="display-md">{t("checkout.empty.title")}</h2>
        <p className="lede mt-3 max-w-[46ch]">{t("checkout.empty.body")}</p>
        <div className="mt-8 flex flex-wrap gap-4">
          <ButtonLink href="/shop">{t("checkout.empty.shop")}</ButtonLink>
          <ButtonLink href="/studio/wall" variant="secondary">
            {t("checkout.empty.studio")}
          </ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <>
      <p className="lede mt-4 max-w-[62ch]">{t("checkout.lede")}</p>

      <div className="mt-10 grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <form noValidate onSubmit={(event) => void submit(event)} className="min-w-0">
          {invalidFields.length > 0 ? (
            <div
              ref={summaryRef}
              tabIndex={-1}
              role="group"
              aria-labelledby="checkout-errors-title"
              className="mb-10 scroll-mt-32 rounded-sm border border-error-line bg-error-bg px-4 py-4 text-sm"
            >
              <h2 id="checkout-errors-title" className="flex items-start gap-2 font-semibold text-error">
                <Icon name="alert" className="mt-0.5 size-4" />
                <span>
                  {t("checkout.errors.summaryTitle", {
                    count: invalidFields.length,
                    countText: formatNumber(invalidFields.length, locale),
                  })}
                </span>
              </h2>
              <p className="mt-1 text-ink-2">{t("checkout.errors.summaryBody")}</p>
              <ul className="mt-1">
                {invalidFields.map((field) => (
                  <li key={field}>
                    <a
                      href={`#${fieldDomId(field)}`}
                      onClick={(event) => focusField(event, field)}
                      className={cn(TEXT_LINK, "inline-flex min-h-11 items-center")}
                    >
                      {t("checkout.errors.summaryItem", { label: labels[field], message: messageFor(field) ?? "" })}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <fieldset className="min-w-0">
            <legend className="display-sm w-full border-t border-line pt-6 pb-5">{t("checkout.contactLegend")}</legend>
            <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2">
              <TextField
                {...fields.name}
                className={cn(FIELD, "sm:col-span-2")}
                name="name"
                autoComplete="name"
                required
              />
              <TextField
                {...fields.phone}
                className={cn(FIELD, locale === "ar" && LTR_VALUE_IN_RTL)}
                hint={t("checkout.fields.phoneHint", { example: phoneExample })}
                name="tel"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                dir="ltr"
                required
              />
              <TextField
                {...fields.email}
                className={cn(FIELD, locale === "ar" && LTR_VALUE_IN_RTL)}
                optionalLabel={optional}
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                dir="ltr"
              />
            </div>
          </fieldset>

          <fieldset className="mt-10 min-w-0">
            <legend className="display-sm w-full border-t border-line pt-6 pb-5">{t("checkout.addressLegend")}</legend>
            <div className="grid grid-cols-2 gap-x-5 gap-y-5 sm:grid-cols-6">
              <SelectField
                {...fields.governorate}
                className={cn(FIELD, "col-span-2 sm:col-span-3")}
                name="governorate"
                autoComplete="address-level1"
                required
              >
                <option value="">{t("checkout.fields.governoratePlaceholder")}</option>
                {governorates.map((governorate) => (
                  <option key={governorate.code} value={governorate.code}>
                    {governorate.name[locale]}
                  </option>
                ))}
              </SelectField>
              <TextField
                {...fields.city}
                className={cn(FIELD, "col-span-2 sm:col-span-3")}
                name="city"
                autoComplete="address-level2"
                required
              />
              <TextField
                {...fields.street}
                className={cn(FIELD, "col-span-2 sm:col-span-6")}
                name="street"
                autoComplete="address-line1"
                required
              />
              <TextField
                {...fields.building}
                className={cn(FIELD, "col-span-2 sm:col-span-2")}
                name="building"
                autoComplete="address-line2"
                required
              />
              <TextField
                {...fields.floor}
                className={cn(FIELD, "sm:col-span-2")}
                optionalLabel={optional}
                name="floor"
                autoComplete="off"
              />
              <TextField
                {...fields.apartment}
                className={cn(FIELD, "sm:col-span-2")}
                optionalLabel={optional}
                name="apartment"
                autoComplete="off"
              />
              <TextField
                {...fields.landmark}
                className={cn(FIELD, "col-span-2 sm:col-span-6")}
                optionalLabel={optional}
                name="landmark"
                autoComplete="off"
              />
            </div>
          </fieldset>

          <fieldset className="mt-10 min-w-0">
            <legend className="display-sm w-full border-t border-line pt-6 pb-5">{t("checkout.noteLegend")}</legend>
            <TextAreaField
              {...fields.note}
              className={FIELD}
              optionalLabel={optional}
              hint={t("checkout.fields.noteHint")}
              name="note"
              rows={3}
            />
          </fieldset>

          <div className="mt-10 border-t border-line pt-6">
            {problemNotice}
            {view.hasErrors && problem?.kind !== "unavailable" ? (
              <Notice tone="error" title={t("checkout.blocked")} className="mb-6">
                <Link href="/cart" className={cn(TEXT_LINK, "inline-flex min-h-11 items-center")}>
                  {t("checkout.problems.cartLink")}
                </Link>
              </Notice>
            ) : null}

            <p className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <span className="text-[0.9375rem] text-ink-2">{t("checkout.submitTotal")}</span>
              <span key={view.totals.totalMinor} className="display-sm motion-tick inline-block tabular-nums">
                {totalText}
              </span>
            </p>
            <Button
              type="submit"
              size="lg"
              block
              loading={phase !== "idle"}
              disabled={view.hasErrors}
              className="mt-4 sm:w-auto sm:min-w-64"
            >
              {t("checkout.submit")}
            </Button>
            <p className="label-text mt-3 max-w-[58ch]">{t("checkout.submitNote")}</p>
            <p role="status" className="sr-only">
              {statusText}
            </p>
          </div>
        </form>

        <aside aria-labelledby="checkout-summary-heading" className="min-w-0">
          <details className="group border-y border-line lg:hidden">
            <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-4 py-3 transition-colors duration-(--duration-hover) ease-out hover:text-accent-strong [&::-webkit-details-marker]:hidden">
              <span className="flex items-center gap-2 font-semibold">
                {t("checkout.summary.heading")}
                <Icon
                  name="chevronDown"
                  className="transition-transform duration-(--duration-hover) ease-out group-open:rotate-180"
                />
              </span>
              <span key={view.totals.totalMinor} className="motion-tick inline-block font-semibold tabular-nums">
                {totalText}
              </span>
            </summary>
            <div className="pb-5">
              <CheckoutSummary view={view} />
              <Link href="/cart" className={cn(TEXT_LINK, "mt-3 inline-flex min-h-11 items-center text-[0.9375rem]")}>
                {t("checkout.summary.edit")}
              </Link>
            </div>
          </details>

          <div className="hidden lg:sticky lg:top-28 lg:block">
            <h2 id="checkout-summary-heading" className="display-sm pb-4">
              {t("checkout.summary.heading")}
            </h2>
            <CheckoutSummary view={view} />
            <Link href="/cart" className={cn(TEXT_LINK, "mt-3 inline-flex min-h-11 items-center text-[0.9375rem]")}>
              {t("checkout.summary.edit")}
            </Link>
          </div>
        </aside>
      </div>
    </>
  );
}
