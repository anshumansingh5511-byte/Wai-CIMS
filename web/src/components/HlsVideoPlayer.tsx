import { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';

interface HlsVideoPlayerProps {
  streamUrl: string;
  fallbackImg: string;
  alt: string;
  className?: string;
  isOffline?: boolean;
}

export function HlsVideoPlayer({
  streamUrl,
  fallbackImg,
  alt,
  className = 'w-full h-44 object-cover',
  isOffline = false,
}: HlsVideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [useImageFallback, setUseImageFallback] = useState<boolean>(isOffline);

  useEffect(() => {
    if (isOffline || !streamUrl) {
      setUseImageFallback(true);
      return;
    }
    setUseImageFallback(false);

    const video = videoRef.current;
    if (!video) return;

    let hls: Hls | null = null;

    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = streamUrl;
      video.play().catch(() => {
        /* autoplay blocked; poster still shows */
      });
    } else if (Hls.isSupported()) {
      hls = new Hls({
        enableWorker: false,
        lowLatencyMode: false,
      });
      hls.loadSource(streamUrl);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        video.play().catch(() => {
          /* autoplay blocked; poster still shows */
        });
      });
      hls.on(Hls.Events.ERROR, (_evt, data) => {
        if (data.fatal) {
          setUseImageFallback(true);
        }
      });
    } else {
      setUseImageFallback(true);
    }

    return () => {
      if (hls) {
        hls.destroy();
      }
    };
  }, [streamUrl, isOffline]);

  if (useImageFallback) {
    return <img src={fallbackImg} alt={alt} className={className} />;
  }

  return (
    <video
      ref={videoRef}
      poster={fallbackImg}
      aria-label={alt}
      muted
      loop
      playsInline
      autoPlay
      onError={() => setUseImageFallback(true)}
      className={className}
    />
  );
}
