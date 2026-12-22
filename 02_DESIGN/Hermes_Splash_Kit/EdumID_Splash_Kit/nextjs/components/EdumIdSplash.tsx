"use client";

import React, { useEffect, useState } from "react";
import "./edumid-splash.css";

interface EdumIdSplashProps {
  /** Optional async startup hook (auth check, config fetch, etc.) */
  initializeApp?: () => Promise<void>;
  /** Called after fade-out completes */
  onFinished?: () => void;
  /** Asset paths inside /public */
  gifSrc?: string;
  mascotSrc?: string;
}

export default function EdumIdSplash({
  initializeApp,
  onFinished,
  gifSrc = "/edumid-intro.gif",
  mascotSrc = "/edumid-mascot.png",
}: EdumIdSplashProps) {
  const [progress, setProgress] = useState(0);
  const [isIdle, setIsIdle] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [removed, setRemoved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const progressDuration = 3200;
    const entranceDuration = 2100;
    const startTime = performance.now();

    // Smooth easeInOut progress bar (0% -> 100% over 3200ms)
    const easeInOut = (t: number) =>
      t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

    let rafId = 0;
    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(elapsed / progressDuration, 1);
      if (!cancelled) setProgress(Math.round(easeInOut(t) * 100));
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);

    const runSequence = async () => {
      const startup = initializeApp ? initializeApp() : Promise.resolve();
      const entranceTimer = new Promise((res) =>
        setTimeout(res, entranceDuration)
      );
      const progressTimer = new Promise((res) =>
        setTimeout(res, progressDuration)
      );

      await Promise.all([startup, entranceTimer, progressTimer]);
      if (cancelled) return;

      setIsIdle(true);
      await new Promise((res) => setTimeout(res, 350));
      if (cancelled) return;

      setLeaving(true);
      await new Promise((res) => setTimeout(res, 450));
      if (cancelled) return;

      setRemoved(true);
      onFinished?.();
    };

    runSequence();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [initializeApp, onFinished]);

  if (removed) return null;

  return (
    <div
      className={`edumid-splash-root ${leaving ? "is-leaving" : ""}`}
      aria-label="Loading EdumID"
    >
      {/* 1. Neon Portal GIF Background */}
      <img
        src={gifSrc}
        alt=""
        aria-hidden="true"
        className="edumid-splash-bg"
      />

      {/* 2. Subtle Radial Vignette */}
      <div className="edumid-splash-vignette" />

      {/* 3. Content Layer */}
      <div className="edumid-splash-content">
        <div className="edumid-splash-spacer-top" />

        {/* Sliding + Bobbing Mascot */}
        <div className={`edumid-mascot-wrap ${isIdle ? "is-idle" : ""}`}>
          <img
            src={mascotSrc}
            alt="EdumID Mascot"
            className="edumid-mascot-img"
          />
        </div>

        {/* Gold Brand Title */}
        <h1 className="edumid-title">EDUMID</h1>
        <p className="edumid-tagline">Smart Identity for a Brighter Future</p>

        <div className="edumid-splash-spacer-bottom" />

        {/* Progress Bar */}
        <div className="edumid-progress-block">
          <div className="edumid-progress-track">
            <div
              className="edumid-progress-fill"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="edumid-progress-labels">
            <span>PREPARING YOUR IDENTITY</span>
            <span>{progress}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}
