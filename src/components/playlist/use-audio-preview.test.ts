import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { PlaylistTrack } from "@/lib/api";
import { useAudioPreview } from "./use-audio-preview";

function track(id: string): PlaylistTrack {
  return {
    deezerTrackId: id,
    isrc: id,
    title: id,
    artist: "artist",
    album: "album",
    durationSec: 200,
    explicit: false,
    popularityRank: 1,
    coverUrl: null,
    previewUrl: "https://offline.test/" + id,
    previewSource: "deezer",
    externalUrl: "https://offline.test",
  };
}
const first = track("1"),
  last = track("4");
const missing: PlaylistTrack = { ...track("2"), previewUrl: null, previewSource: "none" };
const tracks = [first, missing, { ...track("3"), previewUrl: "data:audio/mp3,invalid" }, last];
const instances: FakeAudio[] = [];
class FakeAudio extends EventTarget {
  src = "";
  currentTime = 0;
  duration = NaN;
  volume = 1;
  muted = false;
  play = vi.fn(() => Promise.resolve());
  pause = vi.fn();
  load = vi.fn();
  removeAttribute(name: string) {
    if (name === "src") this.src = "";
  }
  constructor() {
    super();
    instances.push(this);
    vi.spyOn(this as EventTarget, "addEventListener");
    vi.spyOn(this as EventTarget, "removeEventListener");
  }
  emit(name: string) {
    this.dispatchEvent(new Event(name));
  }
}
function audio() {
  return instances.at(-1)!;
}
function setup() {
  return renderHook(
    ({ list, open }: { list: PlaylistTrack[]; open: boolean }) => useAudioPreview(list, open),
    { initialProps: { list: tracks, open: true }, reactStrictMode: true },
  );
}
beforeEach(() => {
  vi.stubGlobal("Audio", FakeAudio);
});
afterEach(() => {
  cleanup();
  instances.length = 0;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("starts lazily, toggles in place and stops before switching", async () => {
  const { result } = setup();
  act(() => result.current.play(missing));
  expect(instances).toHaveLength(0);
  await act(async () => result.current.toggle(first));
  const previous = audio();
  expect(previous.src).toBe(first.previewUrl);
  expect(result.current.status).toBe("playing");
  previous.currentTime = 5;
  act(() => result.current.toggle(first));
  expect(result.current.status).toBe("paused");
  await act(async () => result.current.play(first));
  expect(previous.currentTime).toBe(5);
  expect(previous.play).toHaveBeenCalledTimes(2);
  previous.pause.mockClear();
  await act(async () => result.current.play(last));
  expect(previous.pause).toHaveBeenCalledBefore(audio().play);
  expect(previous.src).toBe("");
  act(() => previous.emit("error"));
  expect(result.current.activeTrack).toBe(last);
  expect(result.current.status).toBe("playing");
});

it("ignores late failures after pause and allows retry after a media error", async () => {
  const { result } = setup();
  let reject!: (reason: Error) => void;

  await act(async () => result.current.play(first));
  act(() => result.current.pause());
  audio().play.mockImplementationOnce(
    () =>
      new Promise<void>((_, fail) => {
        reject = fail;
      }),
  );
  act(() => result.current.play(first));
  expect(result.current.status).toBe("loading");
  act(() => result.current.pause());
  await act(async () => {
    reject(new Error("aborted"));
  });
  expect(result.current.status).toBe("paused");
  act(() => audio().emit("error"));
  expect(result.current.status).toBe("error");
  await act(async () => result.current.toggle(first));
  expect(result.current.status).toBe("playing");
  audio().play.mockRejectedValueOnce(new Error("blocked"));
  act(() => result.current.pause());
  await act(async () => result.current.play(first));
  expect(result.current.status).toBe("error");
});

it.each(["close", "replace", "unmount"])("releases a pending preview on %s", async (reason) => {
  const { result, rerender, unmount } = setup();
  act(() => result.current.play(first));
  const old = audio();
  if (reason === "unmount") unmount();
  else rerender({ list: reason === "replace" ? [last] : tracks, open: reason !== "close" });
  await act(async () => {});
  expect(old.pause).toHaveBeenCalled();
  expect(old.src).toBe("");
  expect(old.load).toHaveBeenCalled();
  for (const [name, listener] of vi.mocked(old.addEventListener).mock.calls) {
    expect(old.removeEventListener).toHaveBeenCalledWith(name, listener);
  }
  if (reason === "close") {
    act(() => result.current.play(first));
    expect(instances).toHaveLength(1);
    rerender({ list: tracks, open: true });
  }
  if (reason !== "unmount")
    expect(result.current).toMatchObject({ status: "idle", activeTrack: null });
});

it("skips unavailable tracks without wrapping and retains independent sound controls", async () => {
  const { result } = setup();
  act(() => {
    result.current.setVolume(-1);
    result.current.setMuted(true);
  });
  await act(async () => result.current.next());
  expect(audio()).toMatchObject({ volume: 0, muted: true, src: first.previewUrl });
  act(() => result.current.setVolume(2));
  expect(audio().volume).toBe(1);
  act(() => result.current.setVolume(0.4));
  await act(async () => result.current.next());
  expect(audio()).toMatchObject({ src: last.previewUrl, volume: 0.4, muted: true });
  act(() => {
    result.current.next();
    result.current.setMuted(false);
  });
  expect(instances).toHaveLength(2);
  expect(audio()).toMatchObject({ volume: 0.4, muted: false });
  act(() => result.current.stop());
  expect(result.current).toMatchObject({ status: "idle", volume: 1, muted: false });
});

it("limits short previews, clamps seek and resets at the end", async () => {
  const { result } = setup();
  await act(async () => result.current.play(first));
  audio().duration = 12;
  audio().currentTime = 4;
  act(() => audio().emit("durationchange"));
  expect(result.current).toMatchObject({ duration: 12, position: 4 });
  act(() => result.current.seek(-1));
  expect(audio().currentTime).toBe(0);
  act(() => result.current.seek(45));
  expect(result.current).toMatchObject({ status: "ended", position: 0 });
  expect(audio().pause).toHaveBeenCalled();
  await act(async () => result.current.play(first));
  act(() => audio().emit("ended"));
  expect(result.current.status).toBe("ended");
});

it("schedules a 30s cutoff against media time and cancels it on pause and close", async () => {
  vi.useFakeTimers();
  const { result, rerender } = setup();
  await act(async () => result.current.play(first));
  audio().duration = 100;
  act(() => audio().emit("durationchange"));
  expect(result.current.duration).toBe(30);
  act(() => result.current.seek(29));
  expect(audio().currentTime).toBe(29);
  act(() => vi.advanceTimersByTime(1000));
  expect(result.current.status).toBe("playing");
  act(() => result.current.pause());
  expect(vi.getTimerCount()).toBe(0);
  await act(async () => result.current.play(first));
  audio().currentTime = 30;
  act(() => vi.advanceTimersByTime(1000));
  expect(result.current.status).toBe("ended");
  expect(audio().pause).toHaveBeenCalledTimes(2);
  await act(async () => result.current.play(first));
  rerender({ list: tracks, open: false });
  expect(vi.getTimerCount()).toBe(0);
});
