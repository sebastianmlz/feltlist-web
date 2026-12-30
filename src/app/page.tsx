import { CoverDeck } from "@/components/landing/cover-deck";
import { HeroSection } from "@/components/landing/hero-section";

export default function HomePage() {
  return (
    <main>
      <HeroSection stage={<CoverDeck />} />
    </main>
  );
}
