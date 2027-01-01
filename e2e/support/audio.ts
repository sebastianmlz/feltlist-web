import type { Page } from "@playwright/test";

export async function mockPreviewAudio(page: Page) {
  await page.addInitScript(() => {
    class OfflineAudio extends EventTarget {
      currentTime = 0;
      duration = 30;
      volume = 1;
      muted = false;
      src = "";
      play() {
        return Promise.resolve();
      }
      pause() {}
      removeAttribute(name: string) {
        if (name === "src") this.src = "";
      }
      load() {}
    }
    Object.defineProperty(window, "Audio", { value: OfflineAudio, configurable: true });
  });
}
