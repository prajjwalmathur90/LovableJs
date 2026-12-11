import { useState } from "react";
import { PROMPT_TEMPLATES } from "../constants/templates";
import { Navbar } from "../components/navbar";
import { ProjectForm } from "../components/project-form";
import { ProjectsList } from "../components/projects-list";

const STEPS = [
  {
    number: "01",
    title: "Describe",
    description: "Say what you want in plain language.",
  },
  {
    number: "02",
    title: "Generate",
    description: "The agent builds in a sandbox while you wait.",
  },
  {
    number: "03",
    title: "Preview",
    description: "Inspect the live UI and iterate in chat.",
  },
];

export function HomePage() {
  const [prompt, setPrompt] = useState("");

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <Navbar />

      <main className="mx-auto max-w-[768px] px-4 pt-28 pb-20 sm:px-6 sm:pt-32">
        <section className="text-center">
          <h1 className="text-[32px] font-semibold leading-[1.15] tracking-tight text-[var(--text)] sm:text-[40px]">
            Build apps by chatting
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-[14px] leading-relaxed text-[var(--text-muted)] sm:text-[15px]">
            Describe an idea. LovableJS plans, codes, and ships a preview you
            can open and refine.
          </p>
        </section>

        <section className="mt-8">
          <ProjectForm value={prompt} onChange={setPrompt} />

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {PROMPT_TEMPLATES.map((template) => (
              <button
                key={template.label}
                type="button"
                onClick={() => setPrompt(template.prompt)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[12px] font-medium text-[var(--text)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:bg-[var(--surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-strong)] cursor-pointer"
              >
                <span aria-hidden="true">{template.emoji}</span>
                <span>{template.label}</span>
              </button>
            ))}
          </div>
        </section>

        <section
          aria-label="How it works"
          className="my-12 grid grid-cols-1 gap-6 border-y border-[var(--border)] py-7 sm:grid-cols-3 sm:gap-8"
        >
          {STEPS.map((step) => (
            <div key={step.number}>
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--text-muted)]">
                {step.number} — {step.title}
              </p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--text-muted)]">
                {step.description}
              </p>
            </div>
          ))}
        </section>

        <ProjectsList />
      </main>
    </div>
  );
}
