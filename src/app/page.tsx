"use client";

import { useI18n } from "@/lib/i18n";

export default function HomePage() {
  const { messages } = useI18n();

  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
      <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">{messages.home.title}</h1>
      <p className="mt-4 max-w-md text-balance text-muted-foreground">{messages.home.tagline}</p>
    </main>
  );
}
