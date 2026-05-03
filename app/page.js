'use client';

import React, { lazy, Suspense } from 'react';
import { useQibla } from '@/lib/useQibla';
import Compass from '@/components/Compass';
import styles from './page.module.css';

// Lazy-load the globe so Three.js doesn't bloat the initial bundle
const GlobeMap = lazy(() => import('@/components/GlobeMap'));

export default function QiblaPage() {
  const { state, requestLocation } = useQibla();
  const { status, errorMessage, bearing, visualAngle, distance, coords,
          deviceHeading, hasDeviceOrientation, userLat, userLng } = state;

  return (
    <main className={styles.main}>
      <svg className={styles.geoBg} viewBox="0 0 600 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <pattern id="geo" x="0" y="0" width="80" height="80" patternUnits="userSpaceOnUse">
            <polygon points="40,2 78,22 78,58 40,78 2,58 2,22" fill="none" stroke="#c9a84c" strokeWidth="0.4" opacity="0.18" />
            <line x1="40" y1="2" x2="40" y2="78" stroke="#c9a84c" strokeWidth="0.2" opacity="0.1" />
            <line x1="2" y1="22" x2="78" y2="58" stroke="#c9a84c" strokeWidth="0.2" opacity="0.1" />
            <line x1="78" y1="22" x2="2" y2="58" stroke="#c9a84c" strokeWidth="0.2" opacity="0.1" />
          </pattern>
        </defs>
        <rect width="600" height="800" fill="url(#geo)" />
        <circle cx="300" cy="400" r="340" fill="none" stroke="#c9a84c" strokeWidth="0.5" opacity="0.08" />
        <circle cx="300" cy="400" r="260" fill="none" stroke="#c9a84c" strokeWidth="0.5" opacity="0.06" />
      </svg>

      <h1 className={styles.title}>QIBLA</h1>
      <p className={styles.subtitle}>Direction to the Kaaba</p>

      <Compass angle={visualAngle} />

      <div className={styles.infoCard}>
        <div className={styles.infoRow}>
          <span className={styles.infoLabel}>Qibla bearing</span>
          <span className={`${styles.infoValue} ${styles.big}`}>
            {bearing !== null ? `${bearing.toFixed(1)}°` : '—'}
          </span>
        </div>
        <div className={styles.infoRow}>
          <span className={styles.infoLabel}>Your location</span>
          <span className={styles.infoValue}>{coords ?? '—'}</span>
        </div>
        <div className={styles.infoRow}>
          <span className={styles.infoLabel}>Distance to Kaaba</span>
          <span className={styles.infoValue}>{distance ?? '—'}</span>
        </div>
      </div>

      {hasDeviceOrientation && bearing !== null && (
        <div className={styles.deviceRow}>
          <span className={styles.deviceLabel}>DEVICE HEADING</span>
          <span className={styles.devicePill}>{deviceHeading}°</span>
          <span className={styles.deviceLabel}>QIBLA OFFSET</span>
          <span className={styles.devicePill}>{visualAngle !== null ? `${Math.round(visualAngle)}°` : '—'}</span>
        </div>
      )}

      <button
        className={styles.btn}
        onClick={requestLocation}
        disabled={status === 'loading'}
      >
        {status === 'loading' ? 'LOCATING…' : status === 'success' ? 'UPDATE LOCATION' : 'FIND MY QIBLA'}
      </button>

      <p className={`${styles.statusMsg} ${status === 'error' ? styles.err : ''}`}>
        {status === 'idle' && 'Tap to detect your location and calculate the Qibla direction.'}
        {status === 'loading' && 'Requesting location…'}
        {status === 'success' && !hasDeviceOrientation && `Face the gold arrow to face Mecca. Qibla is ${bearing?.toFixed(1)}° from true North.`}
        {status === 'success' && hasDeviceOrientation && 'Rotate your device — the needle tracks the Qibla in real time.'}
        {status === 'error' && errorMessage}
      </p>

      {status === 'success' && !hasDeviceOrientation && (
        <p className={styles.hint}>
          On mobile, allow device orientation access for a live tracking compass.
        </p>
      )}

      {/* 3D Globe — shown once we have a location */}
      {status === 'success' && userLat !== null && userLng !== null && (
        <Suspense fallback={<div className={styles.globeLoading}>Loading globe…</div>}>
          <GlobeMap userLat={userLat} userLng={userLng} />
        </Suspense>
      )}
    </main>
  );
}
