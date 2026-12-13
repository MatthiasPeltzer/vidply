/*!
 * VidPly v1.2.32 - Universal, Accessible Video Player
 * (c) 2026 Matthias Peltzer
 * Released under GPL-2.0-or-later License
 */
import {
  pauseOtherPlayers
} from "./vidply.chunk-TEGZECS6.js";

// src/renderers/StreamingShared.ts
function attachStreamingMediaEvents(player, media, signal, hooks = {}) {
  media.addEventListener(
    "loadedmetadata",
    () => {
      player.state.duration = media.duration;
      player.emit("loadedmetadata");
    },
    { signal }
  );
  media.addEventListener(
    "durationchange",
    () => {
      const duration = media.duration;
      if (duration && Number.isFinite(duration) && duration > 0) {
        player.state.duration = duration;
        player.emit("durationchange", duration);
      }
    },
    { signal }
  );
  media.addEventListener(
    "play",
    () => {
      player.state.playing = true;
      player.state.paused = false;
      player.state.ended = false;
      player.emit("play");
      player.options.onPlay?.call(player);
      if (player.options.pauseOthersOnPlay) {
        pauseOtherPlayers(player);
      }
    },
    { signal }
  );
  media.addEventListener(
    "pause",
    () => {
      player.state.playing = false;
      player.state.paused = true;
      player.emit("pause");
      player.options.onPause?.call(player);
    },
    { signal }
  );
  media.addEventListener(
    "ended",
    () => {
      player.state.playing = false;
      player.state.paused = true;
      player.state.ended = true;
      player.emit("ended");
      player.options.onEnded?.call(player);
      if (player.options.loop) {
        player.seek(0);
        void player.play();
      }
    },
    { signal }
  );
  media.addEventListener(
    "timeupdate",
    () => {
      player.state.currentTime = media.currentTime;
      player.emit("timeupdate", media.currentTime);
      player.options.onTimeUpdate?.call(player, media.currentTime);
    },
    { signal }
  );
  media.addEventListener(
    "volumechange",
    () => {
      if (!player.shouldSyncVolumeFromMedia()) {
        return;
      }
      player.state.volume = media.volume;
      player.state.muted = media.muted;
      player.emit("volumechange", media.volume);
      player.options.onVolumeChange?.call(player, media.volume);
    },
    { signal }
  );
  media.addEventListener(
    "waiting",
    () => {
      player.state.buffering = true;
      player.emit("waiting");
    },
    { signal }
  );
  media.addEventListener(
    "seeking",
    () => {
      player.state.seeking = true;
      player.emit("seeking");
      if (!isTimeBuffered(media, media.currentTime)) {
        player.state.buffering = true;
        player.emit("waiting");
      }
    },
    { signal }
  );
  media.addEventListener(
    "seeked",
    () => {
      player.state.seeking = false;
      player.emit("seeked");
      hooks.onSeeked?.();
    },
    { signal }
  );
  media.addEventListener(
    "canplay",
    () => {
      player.state.buffering = false;
      player.emit("canplay");
    },
    { signal }
  );
  media.addEventListener(
    "progress",
    () => {
      if (media.buffered.length > 0) {
        player.emit("progress", media.buffered.end(media.buffered.length - 1));
      }
    },
    { signal }
  );
  media.addEventListener(
    "ratechange",
    () => {
      player.state.playbackSpeed = media.playbackRate;
      player.emit("ratechange", media.playbackRate);
    },
    { signal }
  );
  media.addEventListener(
    "error",
    () => {
      player.handleError(media.error);
    },
    { signal }
  );
}
function isTimeBuffered(media, time) {
  const buffered = media.buffered;
  if (!buffered || buffered.length === 0) {
    return false;
  }
  const tolerance = 0.25;
  for (let index = 0; index < buffered.length; index++) {
    if (time >= buffered.start(index) - tolerance && time <= buffered.end(index) + tolerance) {
      return true;
    }
  }
  return false;
}
function isCaptionTrack(track) {
  return Boolean(track && (track.kind === "subtitles" || track.kind === "captions") && track.cues);
}
function countCaptionCues(media, skip = () => false) {
  let total = 0;
  const tracks = media.textTracks;
  if (!tracks) {
    return total;
  }
  for (let index = 0; index < tracks.length; index++) {
    const track = tracks[index];
    if (isCaptionTrack(track) && !skip(track)) {
      total += track.cues.length;
    }
  }
  return total;
}
function maxCaptionCueStart(media, skip = () => false) {
  let max = -1;
  const tracks = media.textTracks;
  if (!tracks) {
    return max;
  }
  for (let index = 0; index < tracks.length; index++) {
    const track = tracks[index];
    if (!isCaptionTrack(track) || skip(track)) {
      continue;
    }
    for (let cueIndex = 0; cueIndex < track.cues.length; cueIndex++) {
      const cue = track.cues[cueIndex];
      if (cue && cue.startTime > max) {
        max = cue.startTime;
      }
    }
  }
  return max;
}

export {
  attachStreamingMediaEvents,
  isTimeBuffered,
  countCaptionCues,
  maxCaptionCueStart
};
//# sourceMappingURL=vidply.chunk-RR2HWZIU.js.map
