import { CoverDeck } from "@/components/landing/cover-deck";
import { HeroSection } from "@/components/landing/hero-section";
import { ProductStory } from "@/components/landing/product-story";
import { PlaylistModal } from "@/components/playlist/playlist-modal";
import { PlaylistProvider } from "@/components/playlist/playlist-provider";
import { PromptComposer } from "@/components/playlist/prompt-composer";

export default function HomePage() {
  return (
    <main className="flex-1">
      <PlaylistProvider>
        <HeroSection className="lg:py-9" composer={<PromptComposer />} stage={<CoverDeck />} />
        <ProductStory />
        <PlaylistModal />
      </PlaylistProvider>
    </main>
  );
}
