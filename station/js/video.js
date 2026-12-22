// The one place that plays or pauses the demo clip. The clip is 14.8 seconds long and loops there.
// It never plays when the browser asks to save data, and a refused play() (iOS Low Power Mode,
// an autoplay policy) is caught: the poster stands on its own.
export function syncVideo(video, want) {
  const play = want && !navigator.connection?.saveData;
  if (play && video.paused) {
    video.loop = true;
    video.play().catch(() => {});
  } else if (!play && !video.paused) {
    video.pause();
  }
}
