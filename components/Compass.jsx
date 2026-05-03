'use client';

import React, { useEffect, useRef } from 'react';
import styles from './Compass.module.css';

const CARDINALS = ['N', 'E', 'S', 'W'];

export default function Compass({ angle }) {
  const needleRef = useRef(null);
  const labelRef = useRef(null);

  useEffect(() => {
    if (angle === null || !needleRef.current || !labelRef.current) return;
    needleRef.current.style.transform = `rotate(${angle}deg)`;
    labelRef.current.style.transform = `rotate(${angle}deg) translateY(-130px) translateX(-50%)`;
  }, [angle]);

  return (
    <div className={styles.outer}>
      <div className={styles.ring}>
        {Array.from({ length: 72 }).map((_, i) => {
          const deg = i * 5;
          const major = deg % 45 === 0;
          return (
            <div
              key={deg}
              className={`${styles.tick} ${major ? styles.major : styles.minor}`}
              style={{ transform: `translateX(-50%) rotate(${deg}deg)` }}
            />
          );
        })}
        {CARDINALS.map((c, i) => (
          <div
            key={c}
            className={styles.cardinal}
            style={{ transform: `translateX(-50%) rotate(${i * 90}deg)` }}
          >
            {c}
          </div>
        ))}
      </div>

      <div className={styles.needleWrap} ref={needleRef}>
        <svg
          className={styles.needleSvg}
          viewBox="0 0 180 180"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <defs>
            <filter id="needleGlow">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <g filter="url(#needleGlow)">
            <polygon points="90,12 98,86 90,94 82,86" fill="#c9a84c" opacity="0.95" />
            <polygon points="90,168 98,94 90,86 82,94" fill="#2a4060" opacity="0.9" />
          </g>
        </svg>
      </div>

      {angle !== null && (
        <div className={styles.kaabaLabel} ref={labelRef}>
          ▼ Mecca
        </div>
      )}

      <div className={styles.centerDot} />
    </div>
  );
}
