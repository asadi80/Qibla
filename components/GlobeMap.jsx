'use client';

import { useEffect, useRef } from 'react';
import styles from './GlobeMap.module.css';

const KAABA = { lat: 21.4225, lng: 39.8262 };
const EARTH_RADIUS = 2;

function latLngToVec3(lat, lng, radius) {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  return [
    -radius * Math.sin(phi) * Math.cos(theta),
     radius * Math.cos(phi),
     radius * Math.sin(phi) * Math.sin(theta),
  ];
}

// Interpolate points along a great-circle arc
function greatCirclePoints(lat1, lng1, lat2, lng2, segments, radius) {
  const toRad = (d) => (d * Math.PI) / 180;
  const p1 = [toRad(lat1), toRad(lng1)];
  const p2 = [toRad(lat2), toRad(lng2)];

  const points = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    // Slerp between the two points on the sphere
    const d = Math.acos(
      Math.sin(p1[0]) * Math.sin(p2[0]) +
      Math.cos(p1[0]) * Math.cos(p2[0]) * Math.cos(p2[1] - p1[1])
    );
    if (d === 0) { points.push(latLngToVec3(lat1, lng1, radius)); continue; }
    const sinD = Math.sin(d);
    const a = Math.sin((1 - t) * d) / sinD;
    const b = Math.sin(t * d) / sinD;
    const x = a * Math.cos(p1[0]) * Math.cos(p1[1]) + b * Math.cos(p2[0]) * Math.cos(p2[1]);
    const y = a * Math.cos(p1[0]) * Math.sin(p1[1]) + b * Math.cos(p2[0]) * Math.sin(p2[1]);
    const z = a * Math.sin(p1[0]) + b * Math.sin(p2[0]);
    const len = Math.sqrt(x * x + y * y + z * z);
    // Convert back to lat/lng
    const lat = Math.asin(z / len) * (180 / Math.PI);
    const lng = Math.atan2(y, x) * (180 / Math.PI);
    points.push(latLngToVec3(lat, lng, radius * 1.012)); // slightly above surface
  }
  return points;
}

export default function GlobeMap({ userLat, userLng }) {
  const mountRef = useRef(null);
  const sceneRef = useRef(null);

  useEffect(() => {
    if (!mountRef.current || userLat === null || userLng === null) return;

    let animId;
    let THREE;

    async function init() {
      THREE = (await import('three')).default || await import('three');

      const W = mountRef.current.clientWidth;
      const H = mountRef.current.clientHeight;

      // Renderer
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(window.devicePixelRatio);
      renderer.setSize(W, H);
      renderer.setClearColor(0x000000, 0);
      mountRef.current.appendChild(renderer.domElement);

      // Scene & camera
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(45, W / H, 0.1, 100);
      camera.position.set(0, 0, 6);

      // Lighting
      scene.add(new THREE.AmbientLight(0xffffff, 0.4));
      const sun = new THREE.DirectionalLight(0xfff5e0, 1.2);
      sun.position.set(5, 3, 5);
      scene.add(sun);
      const fillLight = new THREE.DirectionalLight(0x4488bb, 0.3);
      fillLight.position.set(-5, -2, -3);
      scene.add(fillLight);

      // --- Earth sphere ---
      const earthGeo = new THREE.SphereGeometry(EARTH_RADIUS, 64, 64);

      // Load texture from NASA Blue Marble (public domain)
      const textureLoader = new THREE.TextureLoader();
      const earthMat = new THREE.MeshPhongMaterial({
        color: 0x1a6fa8,
        specular: 0x224466,
        shininess: 18,
      });
      // Try loading a free earth texture
      textureLoader.load(
        'https://unpkg.com/three@0.128.0/examples/textures/land_ocean_ice_cloud_2048.jpg',
        (tex) => { earthMat.map = tex; earthMat.needsUpdate = true; },
        undefined,
        () => {} // fallback: plain color is fine
      );
      const earth = new THREE.Mesh(earthGeo, earthMat);
      scene.add(earth);

      // Atmosphere glow ring
      const atmGeo = new THREE.SphereGeometry(EARTH_RADIUS * 1.03, 64, 64);
      const atmMat = new THREE.MeshPhongMaterial({
        color: 0x3399ff,
        transparent: true,
        opacity: 0.08,
        side: THREE.FrontSide,
      });
      scene.add(new THREE.Mesh(atmGeo, atmMat));

      // --- Graticule (lat/lng grid lines) ---
      const gridMat = new THREE.LineBasicMaterial({ color: 0x4488aa, transparent: true, opacity: 0.18 });
      for (let lat = -60; lat <= 60; lat += 30) {
        const pts = [];
        for (let lng = 0; lng <= 360; lng += 4) {
          const [x, y, z] = latLngToVec3(lat, lng - 180, EARTH_RADIUS * 1.001);
          pts.push(new THREE.Vector3(x, y, z));
        }
        scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), gridMat));
      }
      for (let lng = 0; lng < 360; lng += 30) {
        const pts = [];
        for (let lat = -90; lat <= 90; lat += 3) {
          const [x, y, z] = latLngToVec3(lat, lng, EARTH_RADIUS * 1.001);
          pts.push(new THREE.Vector3(x, y, z));
        }
        scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), gridMat));
      }

      // --- Great-circle arc ---
      const arcPts = greatCirclePoints(userLat, userLng, KAABA.lat, KAABA.lng, 120, EARTH_RADIUS);
      const arcVecs = arcPts.map(([x, y, z]) => new THREE.Vector3(x, y, z));
      const arcGeo = new THREE.BufferGeometry().setFromPoints(arcVecs);
      const arcMat = new THREE.LineBasicMaterial({ color: 0xc9a84c, linewidth: 2 });
      scene.add(new THREE.Line(arcGeo, arcMat));

      // Helper: glowing dot marker
      function addMarker(lat, lng, color, size = 0.07) {
        const [x, y, z] = latLngToVec3(lat, lng, EARTH_RADIUS * 1.015);
        const geo = new THREE.SphereGeometry(size, 16, 16);
        const mat = new THREE.MeshBasicMaterial({ color });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(x, y, z);
        scene.add(mesh);

        // Outer ring pulse
        const ringGeo = new THREE.RingGeometry(size * 1.4, size * 1.9, 32);
        const ringMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, side: THREE.DoubleSide });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.set(x, y, z);
        ring.lookAt(0, 0, 0);
        scene.add(ring);
        return ring;
      }

      const userRing = addMarker(userLat, userLng, 0x44aaff, 0.075);
      const meccaRing = addMarker(KAABA.lat, KAABA.lng, 0xc9a84c, 0.075);

      // Orient globe so the midpoint of the arc faces the camera
      const midLat = (userLat + KAABA.lat) / 2;
      const midLng = (userLng + KAABA.lng) / 2;
      const [mx, my, mz] = latLngToVec3(midLat, midLng, 1);
      earth.lookAt(-mx * 10, -my * 10, -mz * 10);
      // Apply same rotation to grid and markers by putting them all in a group
      // (simpler: just rotate the whole scene group)

      // Group everything attached to earth surface
      const globe = new THREE.Group();
      scene.children.forEach((obj) => {
        if (obj !== sun && obj !== fillLight && !(obj instanceof THREE.AmbientLight)) {
          // already added directly; we'll rotate earth itself
        }
      });

      // Rotate earth so midpoint faces camera
      const target = new THREE.Vector3(mx, my, mz).normalize();
      const axis = new THREE.Vector3(0, 0, 1);
      const q = new THREE.Quaternion().setFromUnitVectors(target, new THREE.Vector3(0, 0, 1));
      earth.setRotationFromQuaternion(q);

      // Apply same rotation to all surface objects
      scene.children.forEach((obj) => {
        if (obj !== sun && obj !== fillLight && !(obj instanceof THREE.AmbientLight) && obj !== earth) {
          obj.applyQuaternion(q);
        }
      });

      // Slow auto-rotate
      let isDragging = false;
      let prevMouse = { x: 0, y: 0 };
      let rotY = 0;
      let rotX = 0;

      const canvas = renderer.domElement;
      canvas.addEventListener('mousedown', (e) => { isDragging = true; prevMouse = { x: e.clientX, y: e.clientY }; });
      canvas.addEventListener('mousemove', (e) => {
        if (!isDragging) return;
        const dx = e.clientX - prevMouse.x;
        const dy = e.clientY - prevMouse.y;
        rotY += dx * 0.005;
        rotX += dy * 0.005;
        rotX = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, rotX));
        prevMouse = { x: e.clientX, y: e.clientY };
      });
      canvas.addEventListener('mouseup', () => { isDragging = false; });
      canvas.addEventListener('mouseleave', () => { isDragging = false; });
      canvas.addEventListener('touchstart', (e) => { isDragging = true; prevMouse = { x: e.touches[0].clientX, y: e.touches[0].clientY }; });
      canvas.addEventListener('touchmove', (e) => {
        if (!isDragging) return;
        const dx = e.touches[0].clientX - prevMouse.x;
        const dy = e.touches[0].clientY - prevMouse.y;
        rotY += dx * 0.005;
        rotX += dy * 0.005;
        rotX = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, rotX));
        prevMouse = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      });
      canvas.addEventListener('touchend', () => { isDragging = false; });

      let t = 0;
      function animate() {
        animId = requestAnimationFrame(animate);
        t += 0.008;

        if (!isDragging) rotY += 0.002;

        // Apply drag rotation on top of initial orientation
        const dragQ = new THREE.Quaternion()
          .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY))
          .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), rotX));

        const finalQ = dragQ.clone().multiply(q);
        earth.setRotationFromQuaternion(finalQ);
        scene.children.forEach((obj) => {
          if (obj !== sun && obj !== fillLight && !(obj instanceof THREE.AmbientLight) && obj !== earth) {
            obj.setRotationFromQuaternion(finalQ);
          }
        });

        // Pulse rings
        const pulse = 0.7 + 0.3 * Math.sin(t * 2);
        userRing.material.opacity = pulse * 0.6;
        meccaRing.material.opacity = pulse * 0.6;

        renderer.render(scene, camera);
      }
      animate();

      sceneRef.current = { renderer, animId };
    }

    init();

    return () => {
      if (sceneRef.current) {
        cancelAnimationFrame(sceneRef.current.animId);
        if (mountRef.current && sceneRef.current.renderer.domElement) {
          mountRef.current.removeChild(sceneRef.current.renderer.domElement);
        }
        sceneRef.current.renderer.dispose();
      }
    };
  }, [userLat, userLng]);

  return (
    <div className={styles.wrap}>
      <div className={styles.legend}>
        <span className={styles.dot} style={{ background: '#44aaff' }} /> You
        <span className={styles.dot} style={{ background: '#c9a84c', marginLeft: '1rem' }} /> Mecca
        <span className={styles.line} /> Qibla path
      </div>
      <div className={styles.canvas} ref={mountRef} />
      <p className={styles.hint}>Drag to rotate</p>
    </div>
  );
}
