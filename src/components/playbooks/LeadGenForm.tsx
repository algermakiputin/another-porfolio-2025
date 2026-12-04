"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { getLeadProvider } from "../../lib/leadgen";
import { trackDownloaded, trackSampleRequested } from "../../lib/playbook-analytics";

type Props = {
  /** Playbook id for source/product tagging (non-PII). */
  productId: string;
  /** Resolved free-sample PDF path. The section renders only when this resolves. */
  sampleUrl: string;
  /** Source tag for the subscription, e.g. "playbook-preview". */
  source?: string;
};

type FormValues = {
  email: string;
  name: string;
  consent: boolean;
};

type Status = "idle" | "sending" | "success" | "error";

/**
 * "Not ready to start? Get a free preview" lead-gen form: email + optional
 * name, explicit consent checkbox, privacy link, and success/error states.
 * Submits through the provider-independent lead layer (Brevo-ready); the
 * sample download link is revealed after a successful signup.
 */
export default function LeadGenForm({ productId, sampleUrl, source = "playbook-preview" }: Props) {
  const [status, setStatus] = useState<Status>("idle");
  const [errorMsg, setErrorMsg] = useState("");

  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors },
  } = useForm<FormValues>({ defaultValues: { email: "", name: "", consent: false } });

  const onValid = async (data: FormValues) => {
    setStatus("sending");
    setErrorMsg("");
    try {
      await getLeadProvider().subscribe({
        email: data.email.trim(),
        ...(data.name.trim() !== "" ? { name: data.name.trim() } : {}),
        source,
        productId,
        consent: data.consent,
      });
      setStatus("success");
      trackSampleRequested(productId, source);
    } catch (error) {
      setErrorMsg(
        error instanceof Error ? error.message : "Something went wrong. Please try again."
      );
      setStatus("error");
    }
  };

  const onInvalid = (formErrors: typeof errors) => {
    if (formErrors.email) setFocus("email");
    else if (formErrors.consent) setFocus("consent");
  };

  return (
    <div className="playbook-leadgen">
      <h3 className="playbook-leadgen__title">Not ready to start? Get a free preview</h3>
      <p className="playbook-leadgen__lede">
        Drop your email and we&apos;ll send the free sample chapter straight to your inbox — plus
        the occasional playbook update. No spam, unsubscribe anytime.
      </p>

      {status === "success" ? (
        <div className="playbook-leadgen__result" role="status">
          <p className="playbook-leadgen__result-title">You&apos;re in — check your inbox.</p>
          <p>
            The sample is on its way. You can also{" "}
            <a
              href={sampleUrl}
              onClick={() => trackDownloaded(productId, "sample", "leadgen-success")}
            >
              download it right now (PDF)
            </a>
            .
          </p>
        </div>
      ) : (
        <form
          className="playbook-leadgen__form"
          onSubmit={handleSubmit(onValid, onInvalid)}
          noValidate
        >
          <div className="playbook-leadgen__row">
            <p className="playbook-leadgen__field">
              <label htmlFor="leadgen-email">Email address</label>
              <input
                id="leadgen-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                aria-invalid={errors.email ? "true" : undefined}
                aria-describedby={errors.email ? "leadgen-email-error" : undefined}
                {...register("email", {
                  required: "Email is required.",
                  pattern: {
                    value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                    message: "Enter a valid email address.",
                  },
                })}
              />
              {errors.email && (
                <span className="playbook-leadgen__error" id="leadgen-email-error" role="alert">
                  {errors.email.message}
                </span>
              )}
            </p>
            <p className="playbook-leadgen__field">
              <label htmlFor="leadgen-name">
                Name <span className="playbook-leadgen__optional">(optional)</span>
              </label>
              <input
                id="leadgen-name"
                type="text"
                autoComplete="given-name"
                placeholder="What should we call you?"
                {...register("name", { maxLength: 80 })}
              />
            </p>
          </div>

          <p className="playbook-leadgen__consent">
            <input
              id="leadgen-consent"
              type="checkbox"
              aria-describedby={errors.consent ? "leadgen-consent-error" : undefined}
              {...register("consent", {
                validate: (value) => value === true || "Please tick the box to get the sample.",
              })}
            />
            <label htmlFor="leadgen-consent">
              Yes — email me the free sample and occasional playbook updates. See the{" "}
              <a href="/privacy/">privacy notice</a>.
            </label>
          </p>
          {errors.consent && (
            <p className="playbook-leadgen__error" id="leadgen-consent-error" role="alert">
              {errors.consent.message}
            </p>
          )}

          {status === "error" && (
            <p className="playbook-leadgen__error" role="alert">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            className="playbook-card__cta playbook-leadgen__submit"
            disabled={status === "sending"}
          >
            {status === "sending" ? "Sending…" : "Send me the free preview"}
          </button>
        </form>
      )}
    </div>
  );
}
