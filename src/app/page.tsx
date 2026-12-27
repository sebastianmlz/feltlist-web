"use client";

import { LanguageToggle } from "@/components/ui/language-toggle";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useI18n } from "@/lib/i18n";

export default function HomePage() {
  const { messages } = useI18n();

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center px-6 py-20 text-center">
      {/* Move to the top navigation in #5. */}
      <div className="absolute top-6 right-6 flex items-center gap-3">
        <LanguageToggle />
        <ThemeToggle labels={messages.theme} />
      </div>
      <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">{messages.home.title}</h1>
      <p className="mt-4 max-w-md text-balance text-muted-foreground">{messages.home.tagline}</p>
    </main>
  );
}
