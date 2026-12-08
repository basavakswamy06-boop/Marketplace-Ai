import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";

interface Robot3DModelProps {
  size?: number;
  hovered?: boolean;
  className?: string;
}

/**
 * Interactive Three.js 3D Robot mesh with metallic/glossy shading, blinking eyes,
 * pulsing antenna beacon, waving arms, and cursor-tracking head tilt.
 */
export const Robot3DModel: React.FC<Robot3DModelProps> = ({
  size = 56,
  hovered = false,
  className = "",
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const hoveredRef = useRef(hovered);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    hoveredRef.current = hovered;
  }, [hovered]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(size, size);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 50);
    camera.position.set(0, 0.25, 4.35);

    // Three-point studio lighting for rich 3D depth
    const ambient = new THREE.AmbientLight(0xfff7e8, 1.35);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(2.5, 3.5, 4);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xff9f1c, 1.4);
    rimLight.position.set(-3, 1.5, -2);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight(0x8ecae6, 1.2, 12);
    fillLight.position.set(2.2, -1.2, 2.5);
    scene.add(fillLight);

    // Materials
    const creamMetal = new THREE.MeshStandardMaterial({
      color: 0xfff7e8,
      metalness: 0.35,
      roughness: 0.25,
    });
    const indigoTrim = new THREE.MeshStandardMaterial({
      color: 0x1b1f4b,
      metalness: 0.45,
      roughness: 0.3,
    });
    const marigoldAccent = new THREE.MeshStandardMaterial({
      color: 0xff9f1c,
      metalness: 0.25,
      roughness: 0.28,
    });
    const visorGlass = new THREE.MeshStandardMaterial({
      color: 0x14183d,
      metalness: 0.85,
      roughness: 0.12,
    });
    const eyeGlow = new THREE.MeshStandardMaterial({
      color: 0xffb703,
      emissive: 0xff9f1c,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    const beaconGlow = new THREE.MeshStandardMaterial({
      color: 0x2ec4b6,
      emissive: 0x1e7f5c,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });

    const geometries: THREE.BufferGeometry[] = [];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };

    const robotRoot = new THREE.Group();
    scene.add(robotRoot);

    // Torso
    const torso = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.55, 0.45, 0.72, 24)),
      creamMetal
    );
    torso.position.y = -0.62;
    robotRoot.add(torso);

    // Chest core badge
    const chestRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.18, 0.045, 12, 24)),
      indigoTrim
    );
    chestRing.position.set(0, -0.58, 0.5);
    robotRoot.add(chestRing);

    const chestCore = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.12, 16, 16)),
      eyeGlow
    );
    chestCore.position.set(0, -0.58, 0.51);
    robotRoot.add(chestCore);

    // Neck
    const neck = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 0.22, 16)),
      indigoTrim
    );
    neck.position.y = -0.2;
    robotRoot.add(neck);

    // Articulated Arms
    const armGeo = trackGeo(new THREE.CapsuleGeometry(0.11, 0.34, 8, 14));
    const handGeo = trackGeo(new THREE.SphereGeometry(0.13, 14, 14));

    const leftArmGroup = new THREE.Group();
    leftArmGroup.position.set(-0.66, -0.45, 0);
    const leftArm = new THREE.Mesh(armGeo, creamMetal);
    leftArm.position.y = -0.18;
    const leftHand = new THREE.Mesh(handGeo, marigoldAccent);
    leftHand.position.y = -0.42;
    leftArmGroup.add(leftArm, leftHand);
    robotRoot.add(leftArmGroup);

    const rightArmGroup = new THREE.Group();
    rightArmGroup.position.set(0.66, -0.45, 0);
    const rightArm = new THREE.Mesh(armGeo, creamMetal);
    rightArm.position.y = -0.18;
    const rightHand = new THREE.Mesh(handGeo, marigoldAccent);
    rightHand.position.y = -0.42;
    rightArmGroup.add(rightArm, rightHand);
    robotRoot.add(rightArmGroup);

    // Head Group (rotates toward pointer)
    const headGroup = new THREE.Group();
    headGroup.position.y = 0.32;
    robotRoot.add(headGroup);

    const headSphere = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.68, 28, 24)),
      creamMetal
    );
    headSphere.scale.set(1.12, 0.92, 0.96);
    headGroup.add(headSphere);

    // Dark Visor Band
    const visor = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.64, 0.64, 0.44, 28, 1, false, -0.95, 1.9)),
      visorGlass
    );
    visor.position.set(0, 0.02, 0.14);
    visor.scale.set(1.06, 1, 0.95);
    headGroup.add(visor);

    // Glowing Eyes
    const eyeGeo = trackGeo(new THREE.SphereGeometry(0.115, 16, 16));
    const leftEye = new THREE.Mesh(eyeGeo, eyeGlow);
    leftEye.position.set(-0.24, 0.04, 0.66);
    leftEye.scale.set(0.9, 1.2, 0.5);

    const rightEye = new THREE.Mesh(eyeGeo, eyeGlow);
    rightEye.position.set(0.24, 0.04, 0.66);
    rightEye.scale.set(0.9, 1.2, 0.5);
    headGroup.add(leftEye, rightEye);

    // Side Ear Headphones
    const earGeo = trackGeo(new THREE.CylinderGeometry(0.2, 0.2, 0.14, 18));
    const leftEar = new THREE.Mesh(earGeo, marigoldAccent);
    leftEar.rotation.z = Math.PI / 2;
    leftEar.position.set(-0.77, 0.02, 0);

    const rightEar = new THREE.Mesh(earGeo, marigoldAccent);
    rightEar.rotation.z = Math.PI / 2;
    rightEar.position.set(0.77, 0.02, 0);
    headGroup.add(leftEar, rightEar);

    // Antenna Stem & Beacon
    const antennaStem = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.035, 0.045, 0.34, 12)),
      indigoTrim
    );
    antennaStem.position.set(0, 0.74, 0);
    headGroup.add(antennaStem);

    const antennaBeacon = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.12, 16, 16)),
      beaconGlow
    );
    antennaBeacon.position.set(0, 0.95, 0);
    headGroup.add(antennaBeacon);

    // Pointer tracking
    let targetYaw = 0;
    let targetPitch = 0;
    const handlePointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
      targetYaw = nx * 0.45;
      targetPitch = ny * 0.24;
    };
    window.addEventListener("pointermove", handlePointerMove, { passive: true });

    let frameId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      // Gentle 3D levitation bob
      robotRoot.position.y = Math.sin(t * 2.4) * 0.08;

      // Playful spin on hover, otherwise smooth 3D idle sway + pointer follow
      if (hoveredRef.current) {
        robotRoot.rotation.y += 0.06;
      } else {
        const idleYaw = Math.sin(t * 0.9) * 0.24 + targetYaw * 0.65;
        robotRoot.rotation.y += (idleYaw - robotRoot.rotation.y) * 0.08;
      }

      headGroup.rotation.y += (targetYaw * 0.5 - headGroup.rotation.y) * 0.1;
      headGroup.rotation.x += (targetPitch * 0.5 - headGroup.rotation.x) * 0.1;

      // Waving arms
      rightArmGroup.rotation.z = 0.25 + Math.sin(t * 4.2) * (hoveredRef.current ? 0.55 : 0.22);
      leftArmGroup.rotation.z = -0.2 + Math.cos(t * 2.4) * 0.12;

      // Periodic eye blink
      const blinkCycle = t % 3.6;
      const blinkScale = blinkCycle > 3.42 ? 0.15 : 1.2;
      leftEye.scale.y += (blinkScale - leftEye.scale.y) * 0.45;
      rightEye.scale.y = leftEye.scale.y;

      // Pulsing antenna & chest core
      const pulse = 1 + Math.sin(t * 4) * 0.14;
      antennaBeacon.scale.setScalar(pulse);
      beaconGlow.emissiveIntensity = 1.1 + Math.sin(t * 4) * 0.5;
      chestCore.scale.setScalar(0.95 + Math.cos(t * 3) * 0.08);

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("pointermove", handlePointerMove);
      geometries.forEach((g) => g.dispose());
      [creamMetal, indigoTrim, marigoldAccent, visorGlass, eyeGlow, beaconGlow].forEach((m) =>
        m.dispose()
      );
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [size]);

  if (webglFailed) {
    return (
      <span
        style={{ width: size, height: size }}
        className={`inline-flex items-center justify-center rounded-full bg-light-surface border-2 border-light-outline text-2xl ${className}`}
        aria-hidden="true"
      >
        🤖
      </span>
    );
  }

  return (
    <div
      ref={containerRef}
      style={{ width: size, height: size }}
      className={`inline-flex items-center justify-center shrink-0 ${className}`}
      aria-hidden="true"
    />
  );
};
