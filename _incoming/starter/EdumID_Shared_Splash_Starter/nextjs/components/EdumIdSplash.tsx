"use client";

import { useEffect, useState } from "react";
import "./edumid-splash.css";

type EdumIdSplashProps = {
  /** Set true when your app has finished its own startup work. */
  ready?: boolean;
  /** Called after the animation has played and ready is true. */
  onComplete?: () => void;
};

export default function EdumIdSplash({
  ready = true,
  onComplete,
}: EdumIdSplashProps) {
  const [progress, setProgress] = useState(0);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const start = performance.now();
    let frame = 0;

    const tick = (now: number) => {
      const next = Math.min(100, Math.round(((now - start) / 2600) * 100));
      setProgress(next);
      if (next < 100) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!ready || progress < 100) return;
    const timer = window.setTimeout(() => {
      setLeaving(true);
      window.setTimeout(() => onComplete?.(), 550);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [ready, progress, onComplete]);

  return (
    <main className={`edumid-splash${leaving ? " is-leaving" : ""}`}>
      <div className="edumid-splash__grid" aria-hidden="true" />
      <div className="edumid-splash__portal" aria-hidden="true" />
      <div className="edumid-splash__glow" aria-hidden="true" />

      <section className="edumid-splash__content" aria-label="EdumID loading">
        <img
          className="edumid-splash__mascot"
          src="/edumid-mascot.png"
          alt="EdumID walking identity-card mascot"
          draggable={false}
        />
        <div className="edumid-splash__brand">EDUMID</div>
        <p className="edumid-splash__tagline">
          Smart Identity for a Brighter Future
        </p>

        <div className="edumid-splash__loader" role="status" aria-live="polite">
          <div className="edumid-splash__track">
            <div
              className="edumid-splash__fill"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="edumid-splash__status">
            <span>Preparing your identity</span>
            <span>{progress}%</span>
          </div>
        </div>
      </section>
    </main>
  );
}
