import { useEffect, useRef, useState } from 'react';

const HERO_POSTER_URL = '/src/assets/images/hero_luxury_sleeper_bus_1795571775133.jpg';
const HERO_VIDEO_MP4_URL = '/src/assets/videos/luxury_sleeper_highway.mp4';
const HERO_VIDEO_WEBM_URL = '/src/assets/videos/luxury_sleeper_highway.webm';

interface HeroBusVideoProps {
  variant?: 'ambient' | 'card';
}

export function HeroBusVideo({ variant = 'ambient' }: HeroBusVideoProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoErrored, setVideoErrored] = useState(false);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;

    el.muted = true;
    el.defaultMuted = true;
    el.playsInline = true;
    el.playbackRate = 0.85;

    const attemptPlay = () => {
      el.playbackRate = 0.85;
      if (el.paused) {
        const playPromise = el.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            // Silently keep poster / first frame if browser autoplay policy blocks playback
          });
        }
      }
    };

    attemptPlay();
    el.addEventListener('canplay', attemptPlay);
    el.addEventListener('loadeddata', attemptPlay);
    return () => {
      el.removeEventListener('canplay', attemptPlay);
      el.removeEventListener('loadeddata', attemptPlay);
    };
  }, []);

  return (
    <div
      data-testid="hero-video-stage"
      className="relative w-full h-full overflow-hidden bg-[#12100E] pointer-events-none select-none"
    >
      {videoErrored ? (
        <img
          src={HERO_POSTER_URL}
          alt="Jay Goga Travels luxury sleeper coach cruising an open Gujarat expressway"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-80 brightness-[0.82] saturate-[0.85] sepia-[0.16]"
        />
      ) : (
        <video
          ref={videoRef}
          data-testid="hero-bus-video-player"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          controls={false}
          disablePictureInPicture
          disableRemotePlayback
          tabIndex={-1}
          aria-hidden="true"
          poster={HERO_POSTER_URL}
          onError={() => setVideoErrored(true)}
          className="w-full h-full object-cover pointer-events-none select-none brightness-[0.82] contrast-[1.06] saturate-[0.85] sepia-[0.16]"
        >
          <source src={HERO_VIDEO_WEBM_URL} type="video/webm" />
          <source src={HERO_VIDEO_MP4_URL} type="video/mp4" />
        </video>
      )}

      {variant === 'ambient' ? (
        <>
          <div className="pointer-events-none absolute inset-0 bg-[#12100E]/35" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#12100E]/70 via-[#12100E]/25 to-[#12100E]" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#12100E]/75 via-transparent to-[#12100E]/70" />
        </>
      ) : (
        <>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#12100E]/85 via-[#12100E]/40 to-[#12100E]/15" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#12100E] via-transparent to-[#12100E]/40" />
        </>
      )}
    </div>
  );
}
