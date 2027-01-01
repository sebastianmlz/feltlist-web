import type { Page } from "@playwright/test";

export async function mockPreviewAudio(page: Page) {
  await page.addInitScript(() => {
    const instances: OfflineAudio[] = [];
    class OfflineAudio extends EventTarget {
      constructor() {
        super();
        instances.push(this);
      }
      paused = true;
      currentTime = 0;
      duration = 30;
      volume = 1;
      muted = false;
      src = "";
      play() {
        this.paused = false;
        return Promise.resolve();
      }
      pause() {
        this.paused = true;
      }
      removeAttribute(name: string) {
        if (name === "src") this.src = "";
      }
      load() {}
    }
    Object.defineProperty(window, "Audio", { value: OfflineAudio, configurable: true });
    Object.defineProperty(window, "offlineAudioInstances", { value: instances });
  });
}

export function readPreviewAudio(page: Page) {
  return page.evaluate(() => {
    const { offlineAudioInstances } = window as typeof window & {
      offlineAudioInstances: { paused: boolean; src: string }[];
    };
    return offlineAudioInstances.map(({ paused, src }) => ({ paused, src }));
  });
}
