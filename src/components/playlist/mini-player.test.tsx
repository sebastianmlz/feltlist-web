import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { LanguageProvider, type Locale } from "@/lib/i18n";
import type { PlaylistTrack } from "@/lib/api";
import { MiniPlayer } from "./mini-player";
import type { useAudioPreview } from "./use-audio-preview";

const track: PlaylistTrack = {
  deezerTrackId: "1",
  title: "Sunlit Pace",
  artist: "The Runners",
  album: "Miles",
  durationSec: 210,
  explicit: false,
  popularityRank: 1,
  coverUrl: null,
  previewUrl: "https://example.test/1.mp3",
  previewSource: "deezer",
  externalUrl: "https://example.test/1",
  reason: "Bright",
  isrc: "USRC17607839",
};
function setup(status: ReturnType<typeof useAudioPreview>["status"], locale: Locale = "en") {
  const player = {
    activeTrack: track,
    status,
    position: status === "playing" ? 4.7 : 0,
    duration: 18,
    volume: 0.7,
    muted: false,
    play: vi.fn(),
    pause: vi.fn(),
    toggle: vi.fn(),
    seek: vi.fn(),
    stop: vi.fn(),
    next: vi.fn(),
    setMuted: vi.fn(),
    setVolume: vi.fn(),
  };
  const view = (current: typeof status) => (
    <LanguageProvider defaultLocale={locale}>
      <MiniPlayer
        player={{ ...player, status: current }}
        tracks={[track, { ...track, deezerTrackId: "2", previewUrl: null, previewSource: "none" }]}
      />
    </LanguageProvider>
  );
  const { rerender } = render(view(status));
  return { ...player, updateStatus: (current: typeof status) => rerender(view(current)) };
}
afterEach(cleanup);

it.each(["ended", "error", "loading"] as const)(
  "returns focus from position to the toggle on %s",
  (status) => {
    const player = setup("playing");
    const position = screen.getByRole("slider", { name: "Preview position" });
    position.focus();
    player.updateStatus(status);
    expect(position.hasAttribute("disabled")).toBe(true);
    const name = status === "loading" ? "Pause preview" : "Play preview";
    expect(document.activeElement).toBe(screen.getByRole("button", { name }));
  },
);

it("leaves focus on volume when playback ends", () => {
  const player = setup("playing");
  const volume = screen.getByRole("slider", { name: "Volume" });
  screen.getByRole("slider", { name: "Preview position" }).focus();
  volume.focus();
  player.updateStatus("ended");
  expect(document.activeElement).toBe(volume);
});

it("shows the active song and delegates transport, position and sound", async () => {
  const user = userEvent.setup();
  const player = setup("playing");
  screen.getByText(track.title);
  screen.getByText(track.artist);
  screen.getByText("0:04");
  screen.getByText("0:18");
  const seek = screen.getByRole("slider", { name: "Preview position" });
  expect(seek.getAttribute("max")).toBe("18");
  fireEvent.change(seek, { target: { value: "12" } });
  expect(player.seek).toHaveBeenCalledWith(12);
  fireEvent.change(screen.getByRole("slider", { name: "Volume" }), { target: { value: "40" } });
  expect(player.setVolume).toHaveBeenCalledWith(0.4);
  await user.click(screen.getByRole("button", { name: "Mute" }));
  expect(player.setMuted).toHaveBeenCalledWith(true);
  await user.click(screen.getByRole("button", { name: "Pause preview" }));
  expect(player.toggle).toHaveBeenCalledWith(track);
  expect(screen.getByRole("button", { name: "Next preview" }).hasAttribute("disabled")).toBe(true);
});
it.each(["ended", "error"] as const)("allows replay after %s in Spanish", async (status) => {
  const player = setup(status, "es");
  if (status === "error") expect(screen.getByRole("alert").textContent).toContain("avance");
  expect(screen.getByRole("slider", { name: "Posición del avance" }).hasAttribute("disabled")).toBe(
    true,
  );
  await userEvent.click(screen.getByRole("button", { name: "Reproducir avance" }));
  expect(player.toggle).toHaveBeenCalledWith(track);
});
