import { CoverDeck } from "@/components/landing/cover-deck";
import { HeroSection } from "@/components/landing/hero-section";
import { ProductStory } from "@/components/landing/product-story";

export default function HomePage() {
  return (
    <main className="flex-1">
      <HeroSection stage={<CoverDeck />} />
      <ProductStory />
    </main>
  );
}
