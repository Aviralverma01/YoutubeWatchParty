
import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";

let youtubeApiPromise = null;

const loadYouTubeAPI = () => {
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }

  if (youtubeApiPromise) {
    return youtubeApiPromise;
  }

  youtubeApiPromise = new Promise((resolve, reject) => {
    const previousCallback = window.onYouTubeIframeAPIReady;

    window.onYouTubeIframeAPIReady = () => {
      if (typeof previousCallback === "function") {
        previousCallback();
      }

      resolve(window.YT);
    };

    let script = document.querySelector(
      'script[src="https://www.youtube.com/iframe_api"]'
    );

    if (!script) {
      script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;

      script.onerror = () => {
        youtubeApiPromise = null;
        reject(new Error("Unable to load YouTube Player API"));
      };

      document.head.appendChild(script);
    }
  });

  return youtubeApiPromise;
};

const YouTubePlayer = forwardRef(
  (
    {
      videoId,
      onReady,
      onError,
      onBufferingEnd,
    },
    ref
  ) => {
    const containerRef = useRef(null);
    const playerRef = useRef(null);
    const lastLoadedVideoRef = useRef(videoId);
    const wasBufferingRef = useRef(false);

    useImperativeHandle(ref, () => ({
      play: () => {
        playerRef.current?.playVideo();
      },

      pause: () => {
        playerRef.current?.pauseVideo();
      },

      seekTo: (seconds) => {
        if (
          playerRef.current &&
          Number.isFinite(seconds) &&
          seconds >= 0
        ) {
          playerRef.current.seekTo(seconds, true);
        }
      },

      getCurrentTime: () => {
        return playerRef.current?.getCurrentTime() || 0;
      },

      getPlayerState: () => {
        return playerRef.current?.getPlayerState();
      },

      loadVideoById: (id) => {
        if (!playerRef.current || !id) return;

        playerRef.current.loadVideoById({
          videoId: id,
          startSeconds: 0,
        });

        lastLoadedVideoRef.current = id;
      },
    }));

    // Initialize the YouTube player once
    useEffect(() => {
      let cancelled = false;

      const initializePlayer = async () => {
        try {
          const YT = await loadYouTubeAPI();

          if (cancelled || !containerRef.current) return;

          playerRef.current = new YT.Player(
            containerRef.current,
            {
              width: "100%",
              height: "100%",
              videoId: videoId || undefined,

              playerVars: {
                autoplay: 0,
                controls: 0,
                disablekb: 1,
                modestbranding: 1,
                rel: 0,
                playsinline: 1,
                origin: window.location.origin,
              },

              events: {
                onReady: (event) => {
                  if (typeof onReady === "function") {
                    onReady(event.target);
                  }
                },

                onStateChange: (event) => {
                  // YouTube state 3 means buffering
                  if (event.data === 3) {
                    wasBufferingRef.current = true;
                  }

                  // State 1 means playing
                  if (
                    wasBufferingRef.current &&
                    event.data === 1
                  ) {
                    wasBufferingRef.current = false;

                    if (typeof onBufferingEnd === "function") {
                      onBufferingEnd();
                    }
                  }
                },

                onError: (event) => {
                  console.error(
                    "YouTube Player Error:",
                    event.data
                  );

                  if (typeof onError === "function") {
                    onError(event.data);
                  }
                },
              },
            }
          );
        } catch (error) {
          console.error(error.message);

          if (typeof onError === "function") {
            onError(error);
          }
        }
      };

      initializePlayer();

      return () => {
        cancelled = true;

        if (playerRef.current) {
          playerRef.current.destroy();
          playerRef.current = null;
        }
      };
    }, []);

    // Load a new video when the video ID changes
    useEffect(() => {
      if (
        !videoId ||
        !playerRef.current ||
        lastLoadedVideoRef.current === videoId
      ) {
        return;
      }

      playerRef.current.loadVideoById({
        videoId,
        startSeconds: 0,
      });

      lastLoadedVideoRef.current = videoId;
    }, [videoId]);

    return (
      <div className="youtube-player-wrapper w-full aspect-video bg-black overflow-hidden rounded-xl">
        <div
          ref={containerRef}
          className="w-full h-full"
        />
      </div>
    );
  }
);

YouTubePlayer.displayName = "YouTubePlayer";

export default YouTubePlayer;
