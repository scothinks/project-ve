"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/utils";

type AssessmentOption = {
  id: string;
  label: string;
  description: string | null;
};

type AssessmentQuestion = {
  id: string;
  prompt: string;
  helperText: string | null;
  options: AssessmentOption[];
};

type AssessmentData = {
  id: string;
  description?: string | null;
  introductionCopy?: string | null;
  title: string;
  xpAward: number;
  questions: AssessmentQuestion[];
};

type ValuesAssessmentFlowProps = {
  action: (formData: FormData) => void | Promise<void>;
  assessment: AssessmentData;
  contextLabel?: string;
  errorMessage?: string | null;
  heading?: string;
  hiddenFields?: Array<{ name: string; value: string }>;
  introCopy?: string | null;
  nextLabel?: string;
  preferredName?: string | null;
  unitLabel?: string;
  variant?: "default" | "organization";
};

function FinishButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();

  return (
    <Button className="w-full sm:w-auto" disabled={disabled || pending} type="submit">
      {pending ? "Saving..." : "Finish"}
    </Button>
  );
}

export function ValuesAssessmentFlow({
  action,
  assessment,
  contextLabel,
  errorMessage,
  heading,
  hiddenFields = [],
  introCopy,
  nextLabel = "Next",
  preferredName,
  unitLabel = "XP",
  variant = "default",
}: ValuesAssessmentFlowProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  const question = assessment.questions[currentIndex];
  const totalQuestions = assessment.questions.length;
  const selectedOptionId = answers[question.id] ?? "";
  const allAnswered = assessment.questions.every((item) => Boolean(answers[item.id]));
  const progressPercent = Math.round(((currentIndex + 1) / totalQuestions) * 100);
  const isLastQuestion = currentIndex === totalQuestions - 1;
  const currentAnswered = Boolean(selectedOptionId);
  const displayHeading = heading ?? (preferredName ? `Welcome, ${preferredName}` : "Welcome");
  const displayIntro = introCopy
    ?? assessment.introductionCopy
    ?? assessment.description
    ?? "Answer a few quick questions so we can choose a better place for you to start. There are no right or wrong answers.";

  function handleSelect(optionId: string) {
    setAnswers((current) => ({
      ...current,
      [question.id]: optionId,
    }));
  }

  function goBack() {
    setCurrentIndex((current) => Math.max(0, current - 1));
  }

  function goNext() {
    if (!currentAnswered) {
      return;
    }

    setCurrentIndex((current) => Math.min(totalQuestions - 1, current + 1));
  }

  const isOrganization = variant === "organization";

  if (isOrganization) {
    return (
      <div className="values-assessment-flow values-assessment-flow--organization mx-auto max-w-[390px]">
        <h1 className="text-[1.1rem] font-[650] leading-6 text-[var(--ui-text)]">
          {displayHeading}
        </h1>
        {currentIndex === 0 ? (
          <>
            <p className="mt-3 text-[0.78rem] font-medium leading-5 text-[var(--ui-text-muted)]">
              {displayIntro}
            </p>
            <p className="mt-3 inline-flex rounded-full border border-[color:color-mix(in_srgb,var(--ui-text)_22%,var(--ui-border-subtle))] px-3 py-1 text-[0.68rem] font-semibold text-[var(--ui-text)]">
              {assessment.xpAward} {unitLabel} reward
            </p>
          </>
        ) : null}
        {errorMessage ? (
          <div className="mt-3 rounded-lg border border-[color:color-mix(in_srgb,var(--ui-info)_28%,var(--ui-border-subtle))] bg-[color:color-mix(in_srgb,var(--ui-info)_10%,var(--ui-surface))] px-3 py-2 text-[0.72rem] font-semibold text-[var(--ui-text)]">
            {errorMessage}
          </div>
        ) : null}

        <form action={action} className="values-assessment-flow__form mt-4">
          <input name="assessmentVersionId" type="hidden" value={assessment.id} />
          {hiddenFields.map((field) => (
            <input key={field.name} name={field.name} type="hidden" value={field.value} />
          ))}
          {assessment.questions.map((item) => (
            <input
              key={item.id}
              name={`question:${item.id}`}
              type="hidden"
              value={answers[item.id] ?? ""}
            />
          ))}

          <div className="values-assessment-flow__progress-labels flex items-center justify-between gap-4">
            <p className="text-[0.68rem] font-[650] leading-4 text-[var(--ui-text)]">
              Question {currentIndex + 1} of {totalQuestions}
            </p>
            <p className="text-[0.62rem] font-[650] leading-4 text-[var(--ui-text-muted)]">
              {progressPercent}%
            </p>
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-[color:color-mix(in_srgb,var(--ui-action)_15%,transparent)]">
            <div
              className="h-full rounded-full bg-[var(--ui-action)] transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <section className="values-assessment-flow__question mt-4 rounded-lg bg-[color:color-mix(in_srgb,var(--ui-surface)_72%,var(--ui-surface))] p-4">
            <h2 className="text-[1.05rem] font-[650] leading-6 text-[var(--ui-text)]">
              {question.prompt}
            </h2>
            {question.helperText ? (
              <p className="mt-2 text-[0.68rem] font-medium leading-4 text-[var(--ui-text-muted)]">
                {question.helperText}
              </p>
            ) : null}
          </section>

          <div className="values-assessment-flow__options mt-4 grid gap-2">
            {question.options.map((option, optionIndex) => {
              const isSelected = selectedOptionId === option.id;

              return (
                <button
                  aria-pressed={isSelected}
                  className={cn(
                    "w-full border p-3 text-left transition",
                    isSelected
                      ? "border-[var(--ui-current-rail)] bg-[var(--ui-current-bg)] text-[var(--ui-current-text)]"
                      : "border-[var(--ui-border-subtle)] bg-transparent",
                  )}
                  key={option.id}
                  onClick={() => handleSelect(option.id)}
                  type="button"
                >
                  <div className="flex gap-3">
                    <span
                      className={cn(
                        "mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border text-[0.68rem] font-[650]",
                        isSelected
                          ? "border-[var(--ui-action)] bg-[var(--ui-action)] text-[var(--ui-on-action)]"
                          : "border-[var(--ui-border)] text-[var(--ui-text-muted)]",
                      )}
                    >
                      {String.fromCharCode(65 + optionIndex)}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[0.72rem] font-[650] leading-5 text-[var(--ui-text)]">
                        {option.label}
                      </span>
                      {option.description ? (
                        <span className="mt-1 block text-[0.62rem] font-medium leading-4 text-[var(--ui-text-muted)]">
                          {option.description}
                        </span>
                      ) : null}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="values-assessment-flow__actions mt-5 grid grid-cols-2 gap-3">
            <Button
              className="h-10 w-full text-[0.72rem]"
              disabled={currentIndex === 0}
              onClick={goBack}
              type="button"
              variant="outline"
            >
              Back
            </Button>
            {isLastQuestion ? (
              <FinishButton disabled={!currentAnswered || !allAnswered} />
            ) : (
              <Button
                className="h-10 w-full text-[0.72rem]"
                disabled={!currentAnswered}
                onClick={goNext}
                type="button"
              >
                {nextLabel}
              </Button>
            )}
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="values-assessment-flow values-assessment-flow--default mx-auto max-w-[40rem]">
      <Card className="values-assessment-flow__intro p-6 md:px-7 md:py-5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-full border border-[var(--ui-border-subtle)] px-3 py-1 text-xs font-semibold text-[var(--ui-text-muted)]">
            About 2 minutes
          </span>
          <span className="rounded-full border border-[color:color-mix(in_srgb,var(--ui-info)_18%,var(--ui-border-subtle))] px-3 py-1 text-xs font-semibold text-[var(--ui-info)]">
            {assessment.xpAward} {unitLabel} reward
          </span>
        </div>
        <h1 className="mt-4 text-[2rem] font-black tracking-[-0.04em] text-[var(--ui-text)] md:mt-3 md:text-[1.75rem] md:leading-[1.15]">
          {displayHeading}
        </h1>
        {contextLabel ? (
          <p className="mt-2 text-xs font-black uppercase tracking-[0.14em] text-[var(--ui-text)]">
            {contextLabel}
          </p>
        ) : null}
        <p className="mt-3 max-w-2xl text-[0.98rem] font-medium leading-7 text-[var(--ui-text-muted)] md:mt-2 md:text-[0.95rem] md:leading-6">
          {displayIntro}
        </p>
        {errorMessage ? (
          <div className="mt-5 rounded-[18px] border border-[color:color-mix(in_srgb,var(--ui-info)_28%,var(--ui-border-subtle))] bg-[color:color-mix(in_srgb,var(--ui-info)_10%,var(--ui-surface))] px-4 py-3 text-sm font-semibold text-[var(--ui-text)]">
            {errorMessage}
          </div>
        ) : null}
      </Card>

      <form action={action} className="mt-5 md:mt-4">
        <input name="assessmentVersionId" type="hidden" value={assessment.id} />
        {hiddenFields.map((field) => (
          <input key={field.name} name={field.name} type="hidden" value={field.value} />
        ))}
        {assessment.questions.map((item) => (
          <input
            key={item.id}
            name={`question:${item.id}`}
            type="hidden"
            value={answers[item.id] ?? ""}
          />
        ))}

        <Card className="values-assessment-flow__card overflow-hidden p-6 md:px-7 md:py-6" variant="quiet">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.16em] text-[var(--ui-text)]">
                Question {currentIndex + 1} of {totalQuestions}
              </p>
              <p className="values-assessment-flow__subtitle mt-2 text-sm font-semibold text-[var(--ui-text-muted)] md:mt-1">
                A few quick scenarios to personalize your starting lessons.
              </p>
            </div>
            <div className="min-w-[72px] text-right text-sm font-black text-[var(--ui-text-muted)]">
              {progressPercent}%
            </div>
          </div>

          <div className="mt-4 h-2 rounded-full bg-[var(--ui-surface-inset)] md:mt-3">
            <div
              className="h-full rounded-full bg-[var(--ui-current-text)] transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <div className="values-assessment-flow__prompt mt-7 md:mt-5">
            <h2 className="text-[1.5rem] font-black leading-[1.28] tracking-[-0.03em] text-[var(--ui-text)] md:text-[1.375rem]">
              {question.prompt}
            </h2>
            {question.helperText ? (
              <p className="mt-3 text-sm font-medium leading-6 text-[var(--ui-text-muted)]">
                {question.helperText}
              </p>
            ) : null}
          </div>

          <div className="values-assessment-flow__choices mt-6 space-y-3 md:mt-5 md:space-y-2.5">
            {question.options.map((option, optionIndex) => {
              const isSelected = selectedOptionId === option.id;

              return (
                <button
                  aria-pressed={isSelected}
                  className={cn(
                    "w-full rounded-[22px] border px-4 py-4 text-left transition md:py-3",
                    isSelected
                      ? "border-[var(--ui-current-text)] bg-[var(--ui-current-bg)] shadow-[0_12px_28px_rgba(var(--ui-shadow-rgb),0.08)]"
                      : "border-[var(--ui-border-subtle)] bg-[var(--ui-surface)] hover:border-[color:color-mix(in_srgb,var(--ui-action)_30%,var(--ui-border-subtle))] hover:bg-[var(--ui-surface-raised)]",
                  )}
                  key={option.id}
                  onClick={() => handleSelect(option.id)}
                  type="button"
                >
                  <div className="flex gap-4 md:items-center">
                    <div
                      className={cn(
                        "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full border text-sm font-black md:mt-0",
                        isSelected
                          ? "border-[var(--ui-current-text)] bg-[var(--ui-current-text)] text-[var(--ui-on-action)]"
                          : "border-[var(--ui-border)] text-[var(--ui-text-muted)]",
                      )}
                    >
                      {String.fromCharCode(65 + optionIndex)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[1rem] font-semibold leading-7 text-[var(--ui-text)]">
                        {option.label}
                      </p>
                      {option.description ? (
                        <p className="mt-1 text-sm font-medium leading-6 text-[var(--ui-text-muted)]">
                          {option.description}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="values-assessment-flow__footer mt-8 border-t border-[var(--ui-border-subtle)] pt-5 md:mt-6 md:flex md:items-center md:justify-between md:gap-6 md:pt-4">
            <div className="text-sm font-semibold leading-6 text-[var(--ui-text-muted)]">
              {isLastQuestion
                ? "Answer the last question to unlock your starting path."
                : "Pick the answer that feels closest to what you would do."}
            </div>
            <div className="mt-4 grid w-full grid-cols-2 gap-3 sm:flex sm:w-auto sm:justify-end md:mt-0 md:shrink-0">
              <Button
                className="w-full sm:min-w-[120px]"
                disabled={currentIndex === 0}
                onClick={goBack}
                type="button"
                variant="outline"
              >
                Back
              </Button>
              {isLastQuestion ? (
                <FinishButton disabled={!currentAnswered || !allAnswered} />
              ) : (
                <Button
                  className="w-full sm:min-w-[120px]"
                  disabled={!currentAnswered}
                  onClick={goNext}
                  type="button"
                >
                  {nextLabel}
                </Button>
              )}
            </div>
          </div>
        </Card>
      </form>
    </div>
  );
}
