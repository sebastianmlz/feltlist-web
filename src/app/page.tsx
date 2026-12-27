import { ThemeToggle } from "@/components/ui/theme-toggle";

export default function HomePage() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center px-6 py-20 text-center">
      {/* Move to the top navigation in #5. */}
      <ThemeToggle className="absolute top-6 right-6" />
      <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">FeltList</h1>
      <p className="mt-4 max-w-md text-muted-foreground">
        Turn a mood, moment, or time limit into a verified playlist of real tracks with 30-second
        previews.
      </p>
    </main>
  );
}
