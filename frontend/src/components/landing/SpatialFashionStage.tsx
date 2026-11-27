"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { motion, useReducedMotion } from "framer-motion";
import {
  RotateCcw,
  Sparkles,
  Layers,
  Wand2,
  Compass,
  Sun,
  Moon,
  Sunset,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface SilhouettePreset {
  id: string;
  name: string;
  subtitle: string;
  colorHex: number;
  roughness: number;
  metalness: number;
  clearcoat: number;
  wireframeColor: number;
  imageUrl: string;
  tag: string;
  specs: string;
}

export const SILHOUETTES: SilhouettePreset[] = [
  {
    id: "burgundy-dress",
    name: "Burgundy Silk Draped Gown",
    subtitle: "Fluid bias-cut silk organza with cascading drape",
    colorHex: 0x6e1026,
    roughness: 0.28,
    metalness: 0.15,
    clearcoat: 0.85,
    wireframeColor: 0xffd700,
    imageUrl: "/media/generations/46ef238f-264c-4f88-9736-491256fb119f.png",
    tag: "COUTURE GOWN · BIAS DRAPE",
    specs: "100% SILK ORGANZA · 120 GSM · SALON N° 01",
  },
  {
    id: "cocoa-trench",
    name: "Muted Cocoa Belted Trench",
    subtitle: "Architectural 320 GSM raw linen with structured storm collar",
    colorHex: 0x61483c,
    roughness: 0.72,
    metalness: 0.05,
    clearcoat: 0.1,
    wireframeColor: 0xe6c8a0,
    imageUrl: "/media/generations/906b0bc8-20c3-4916-a466-5fd491cb251e.png",
    tag: "STRUCTURED COAT · BESPOKE",
    specs: "320 GSM RAW LINEN · STORM COLLAR · CAPSULE II",
  },
  {
    id: "espresso-suit",
    name: "Obsidian Wool Tailored Suit",
    subtitle: "Double-faced Italian wool gabardine with sharp peak lapels",
    colorHex: 0x18181c,
    roughness: 0.45,
    metalness: 0.25,
    clearcoat: 0.4,
    wireframeColor: 0xc8a46e,
    imageUrl: "/media/generations/647c7d5c-7a7a-4e3a-902a-8bc0082ca63f.png",
    tag: "HAUTE TAILORING · SUIT",
    specs: "380 GSM WOOL GABARDINE · HAND-STITCHED",
  },
];

export interface SpatialFashionStageProps {
  className?: string;
  variant?: "card" | "full-bleed";
  children?: React.ReactNode;
}

export const SpatialFashionStage: React.FC<SpatialFashionStageProps> = ({
  className,
  variant = "card",
  children,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const shouldReduceMotion = useReducedMotion();

  const [activeIdx, setActiveIdx] = useState(0);
  const [wireframeMode, setWireframeMode] = useState(false);
  const [viewAngle, setViewAngle] = useState<"front" | "side" | "orbit">("orbit");
  const [isDragging, setIsDragging] = useState(false);

  // Three.js internal refs
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const garmentGroupRef = useRef<THREE.Group | null>(null);
  const particlesRef = useRef<THREE.Points | null>(null);
  const mainMaterialRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
  const wireframeMaterialRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
  const ambientLightRef = useRef<THREE.AmbientLight | null>(null);
  const rimLightRef = useRef<THREE.DirectionalLight | null>(null);
  const accentLightRef = useRef<THREE.PointLight | null>(null);
  const [lightingMode, setLightingMode] = useState<"studio" | "noir" | "amber">("studio");
  const mouseTargetRotation = useRef({ x: 0, y: 0 });
  const mouseCurrentRotation = useRef({ x: 0, y: 0 });
  const pointerStart = useRef({ x: 0, y: 0, rotX: 0, rotY: 0 });

  const activeSilhouette = SILHOUETTES[activeIdx];

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    // 1. Scene setup
    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // 2. Camera setup
    const width = container.clientWidth || 1200;
    const height = container.clientHeight || 700;
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.18, 4.3);
    cameraRef.current = camera;

    // 3. Renderer setup
    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    rendererRef.current = renderer;

    // 4. Studio Lighting
    const ambientLight = new THREE.AmbientLight(0xfff6ea, 0.95);
    ambientLightRef.current = ambientLight;
    scene.add(ambientLight);

    // Warm high-fashion key light
    const keyLight = new THREE.DirectionalLight(0xfffaed, 2.4);
    keyLight.position.set(3.5, 4.0, 3.5);
    keyLightRef.current = keyLight;
    scene.add(keyLight);

    // Deep cool rim light
    const rimLight = new THREE.DirectionalLight(0xb4d4ff, 1.8);
    rimLight.position.set(-4.0, 2.5, -3.0);
    rimLightRef.current = rimLight;
    scene.add(rimLight);

    // Rich burgundy accent bounce light
    const accentLight = new THREE.PointLight(0xa51833, 2.5, 12);
    accentLight.position.set(0, -2.5, 2.0);
    accentLightRef.current = accentLight;
    scene.add(accentLight);

    // 5. Build Architectural Atelier Hanging Rail & Luxury Suspended Dress (No Mannequin)
    // Background Architectural Clothes Rail & Ceiling Suspension Cables
    const railGroup = new THREE.Group();
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xd4af37, // Champagne gold / brushed brass
      metalness: 0.9,
      roughness: 0.2,
    });
    const railGeom = new THREE.CylinderGeometry(0.016, 0.016, 4.4, 32);
    const railMesh = new THREE.Mesh(railGeom, railMat);
    railMesh.rotation.z = Math.PI / 2;
    railMesh.position.set(0, 1.58, 0);
    railGroup.add(railMesh);

    // Rail end finials
    const finialGeom = new THREE.SphereGeometry(0.035, 24, 24);
    const leftFinial = new THREE.Mesh(finialGeom, railMat);
    leftFinial.position.set(-2.2, 1.58, 0);
    const rightFinial = new THREE.Mesh(finialGeom, railMat);
    rightFinial.position.set(2.2, 1.58, 0);
    railGroup.add(leftFinial);
    railGroup.add(rightFinial);

    // Ceiling suspension cables
    const cableMat = new THREE.MeshStandardMaterial({
      color: 0x8e8275,
      metalness: 0.85,
      roughness: 0.35,
    });
    const cableGeom = new THREE.CylinderGeometry(0.003, 0.003, 2.8, 8);
    const leftCable = new THREE.Mesh(cableGeom, cableMat);
    leftCable.position.set(-1.45, 2.9, 0);
    const rightCable = new THREE.Mesh(cableGeom, cableMat);
    rightCable.position.set(1.45, 2.9, 0);
    railGroup.add(leftCable);
    railGroup.add(rightCable);
    scene.add(railGroup);

    // Interactive Garment Group (Suspended Hanger + Draped Dress)
    const garmentGroup = new THREE.Group();
    garmentGroup.position.set(0, 0.08, 0);
    garmentGroupRef.current = garmentGroup;
    scene.add(garmentGroup);

    // Materials with PBR Sheen and Organza Translucency
    const mainMaterial = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(activeSilhouette.colorHex),
      roughness: activeSilhouette.roughness,
      metalness: activeSilhouette.metalness,
      clearcoat: activeSilhouette.clearcoat,
      clearcoatRoughness: 0.15,
      sheen: 0.85,
      sheenColor: new THREE.Color(activeSilhouette.id === "burgundy-dress" ? 0xd47a8a : 0xe6c8a0),
      sheenRoughness: 0.25,
      transmission: activeSilhouette.id === "burgundy-dress" ? 0.22 : 0.05,
      side: THREE.DoubleSide,
    });
    mainMaterialRef.current = mainMaterial;

    const wireMaterial = new THREE.MeshBasicMaterial({
      color: new THREE.Color(activeSilhouette.wireframeColor),
      wireframe: true,
      transparent: true,
      opacity: 0.45,
    });
    wireframeMaterialRef.current = wireMaterial;

    // --- Shared Atelier Luxury Hanger Components ---
    // Curved brass hook over the rail (hangs over rail at y = 1.58)
    const hookCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.44, 0),
      new THREE.Vector3(0, 1.53, 0),
      new THREE.Vector3(0.028, 1.595, 0),
      new THREE.Vector3(0.0, 1.62, 0),
      new THREE.Vector3(-0.028, 1.595, 0),
      new THREE.Vector3(-0.035, 1.55, 0),
    ]);
    const hookGeom = new THREE.TubeGeometry(hookCurve, 32, 0.008, 12, false);
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      metalness: 0.92,
      roughness: 0.18,
    });

    // Contoured dark espresso walnut hanger shoulders
    const hangerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.52, 1.25, 0),
      new THREE.Vector3(-0.32, 1.35, 0),
      new THREE.Vector3(0, 1.44, 0),
      new THREE.Vector3(0.32, 1.35, 0),
      new THREE.Vector3(0.52, 1.25, 0),
    ]);
    const hangerGeom = new THREE.TubeGeometry(hangerCurve, 48, 0.02, 16, false);
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x221711, // Dark walnut wood
      roughness: 0.55,
      metalness: 0.1,
    });

    // Hanger crossbar
    const crossbarCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.46, 1.23, 0),
      new THREE.Vector3(0.46, 1.23, 0),
    ]);
    const crossbarGeom = new THREE.TubeGeometry(crossbarCurve, 20, 0.007, 12, false);

    // Center Hanger Added to Interactive Hero Group
    const heroHookMesh = new THREE.Mesh(hookGeom, brassMat);
    const heroHangerMesh = new THREE.Mesh(hangerGeom, woodMat);
    const heroCrossbarMesh = new THREE.Mesh(crossbarGeom, woodMat);
    garmentGroup.add(heroHookMesh);
    garmentGroup.add(heroHangerMesh);
    garmentGroup.add(heroCrossbarMesh);

    // --- Center Hero Hollow Draped Gown (Interactive) ---
    const dressHeight = 2.65;
    const dressGeom = new THREE.CylinderGeometry(1.0, 1.0, dressHeight, 64, 48, true);
    const heroPos = dressGeom.attributes.position;
    for (let i = 0; i < heroPos.count; i++) {
      const origX = heroPos.getX(i);
      const origY = heroPos.getY(i);
      const origZ = heroPos.getZ(i);

      const normY = (origY + dressHeight / 2) / dressHeight;
      const angle = Math.atan2(origZ, origX);

      let radiusX = 0.50 * normY + 0.62 * Math.pow(1 - normY, 1.4);
      let radiusZ = 0.09 * normY + 0.32 * Math.pow(1 - normY, 1.2);

      const waistFactor = Math.exp(-Math.pow((normY - 0.66) / 0.22, 2));
      radiusX -= 0.18 * waistFactor;
      radiusZ -= 0.05 * waistFactor;

      const pleatWave =
        Math.sin(angle * 7) * 0.045 * (1 - normY * 0.75) +
        Math.cos(angle * 4 + normY * 3.5) * 0.025 * (1 - normY * 0.5);

      let finalX = (radiusX + pleatWave) * Math.cos(angle);
      let finalZ = (radiusZ + pleatWave) * Math.sin(angle);
      let finalY = origY - 0.05;

      if (normY > 0.82 && Math.sin(angle) > 0.3) {
        finalY -= (normY - 0.82) * 1.1 * Math.sin(angle);
      }
      heroPos.setXYZ(i, finalX, finalY, finalZ);
    }
    dressGeom.computeVertexNormals();

    const garmentMesh = new THREE.Mesh(dressGeom, mainMaterial);
    garmentMesh.name = "garmentMesh";
    garmentGroup.add(garmentMesh);

    // Center Gold Silk Bias Drape Ribbon
    const spiralCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.35, 0.85, 0.12),
      new THREE.Vector3(-0.20, 0.55, 0.16),
      new THREE.Vector3(0.08, 0.38, 0.18),
      new THREE.Vector3(0.28, 0.15, 0.14),
      new THREE.Vector3(0.38, -0.32, 0.12),
      new THREE.Vector3(0.28, -0.85, -0.06),
      new THREE.Vector3(0.12, -1.35, 0.14),
    ]);
    const ribbonGeom = new THREE.TubeGeometry(spiralCurve, 72, 0.04, 12, false);
    const ribbonMaterial = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0xd4af37),
      metalness: 0.8,
      roughness: 0.2,
      clearcoat: 0.9,
    });
    const ribbonMesh = new THREE.Mesh(ribbonGeom, ribbonMaterial);
    garmentGroup.add(ribbonMesh);

    // --- Flanking Wardrobe Capsule Garments Along the Rail ---
    // Geometry 2: Tailored Trench / Architectural Outerwear (Straight, structured silhouette)
    const trenchGeom = new THREE.CylinderGeometry(1.0, 1.0, 2.5, 48, 36, true);
    const trenchPos = trenchGeom.attributes.position;
    for (let i = 0; i < trenchPos.count; i++) {
      const origX = trenchPos.getX(i);
      const origY = trenchPos.getY(i);
      const origZ = trenchPos.getZ(i);
      const normY = (origY + 1.25) / 2.5;
      const angle = Math.atan2(origZ, origX);

      let radiusX = 0.53 * normY + 0.48 * (1 - normY);
      let radiusZ = 0.11 * normY + 0.24 * (1 - normY);

      // Belt cinching
      const beltFactor = Math.exp(-Math.pow((normY - 0.55) / 0.12, 2));
      radiusX -= 0.12 * beltFactor;
      radiusZ -= 0.04 * beltFactor;

      const seamCrease = Math.sin(angle * 4) * 0.02 * (1 - normY * 0.4);
      let finalX = (radiusX + seamCrease) * Math.cos(angle);
      let finalZ = (radiusZ + seamCrease) * Math.sin(angle);
      let finalY = origY - 0.08;

      if (normY > 0.84 && Math.sin(angle) > 0.4) {
        finalY -= (normY - 0.84) * 0.8 * Math.sin(angle);
      }
      trenchPos.setXYZ(i, finalX, finalY, finalZ);
    }
    trenchGeom.computeVertexNormals();

    // Geometry 3: Fluid Bias-Cut Slip Dress (Sleek, delicate column silhouette)
    const slipGeom = new THREE.CylinderGeometry(1.0, 1.0, 2.45, 48, 36, true);
    const slipPos = slipGeom.attributes.position;
    for (let i = 0; i < slipPos.count; i++) {
      const origX = slipPos.getX(i);
      const origY = slipPos.getY(i);
      const origZ = slipPos.getZ(i);
      const normY = (origY + 1.225) / 2.45;
      const angle = Math.atan2(origZ, origX);

      let radiusX = 0.44 * normY + 0.48 * Math.pow(1 - normY, 1.3);
      let radiusZ = 0.08 * normY + 0.22 * Math.pow(1 - normY, 1.1);

      const subtleRipple = Math.sin(angle * 5 + normY * 3) * 0.025;
      let finalX = (radiusX + subtleRipple) * Math.cos(angle);
      let finalZ = (radiusZ + subtleRipple) * Math.sin(angle);
      let finalY = origY - 0.04;

      if (normY > 0.86 && Math.sin(angle) > 0.3) {
        finalY -= (normY - 0.86) * 1.2 * Math.sin(angle);
      }
      slipPos.setXYZ(i, finalX, finalY, finalZ);
    }
    slipGeom.computeVertexNormals();

    // Flanking Garment Materials
    const cocoaTrenchMat = new THREE.MeshPhysicalMaterial({
      color: 0x5e4537, // Muted raw linen cocoa
      roughness: 0.72,
      metalness: 0.08,
      clearcoat: 0.15,
      side: THREE.DoubleSide,
    });
    const obsidianSuitMat = new THREE.MeshPhysicalMaterial({
      color: 0x18181c, // Obsidian tailored wool
      roughness: 0.48,
      metalness: 0.22,
      clearcoat: 0.35,
      side: THREE.DoubleSide,
    });
    const champagneSlipMat = new THREE.MeshPhysicalMaterial({
      color: 0xd6c6b2, // Champagne ivory fluid silk
      roughness: 0.28,
      metalness: 0.18,
      clearcoat: 0.8,
      sheen: 0.9,
      sheenColor: new THREE.Color(0xffeedd),
      transmission: 0.15,
      side: THREE.DoubleSide,
    });
    const plumCoutureMat = new THREE.MeshPhysicalMaterial({
      color: 0x361622, // Midnight plum / deep blackberry velvet
      roughness: 0.65,
      metalness: 0.12,
      clearcoat: 0.45,
      sheen: 0.8,
      sheenColor: new THREE.Color(0x8a2be2),
      side: THREE.DoubleSide,
    });

    // Populate Rack Capsule Items
    interface CapsuleItem {
      group: THREE.Group;
      baseX: number;
      baseY: number;
      swayPhase: number;
    }
    const capsuleItems: CapsuleItem[] = [];

    const rackConfigs = [
      { x: -1.55, geom: trenchGeom, mat: cocoaTrenchMat, phase: 0.8 },
      { x: -0.78, geom: slipGeom, mat: obsidianSuitMat, phase: 1.6 },
      { x: 0.78, geom: slipGeom, mat: champagneSlipMat, phase: 2.4 },
      { x: 1.55, geom: trenchGeom, mat: plumCoutureMat, phase: 3.2 },
    ];

    rackConfigs.forEach((cfg) => {
      const itemGroup = new THREE.Group();
      itemGroup.position.set(cfg.x, 0.08, -0.06);

      // Hanger Hook, Shoulder, Crossbar
      const itemHook = new THREE.Mesh(hookGeom, brassMat);
      const itemHanger = new THREE.Mesh(hangerGeom, woodMat);
      const itemCrossbar = new THREE.Mesh(crossbarGeom, woodMat);
      itemGroup.add(itemHook);
      itemGroup.add(itemHanger);
      itemGroup.add(itemCrossbar);

      // Hanging Draped Mesh
      const garmentPiece = new THREE.Mesh(cfg.geom, cfg.mat);
      itemGroup.add(garmentPiece);

      scene.add(itemGroup);
      capsuleItems.push({
        group: itemGroup,
        baseX: cfg.x,
        baseY: 0.08,
        swayPhase: cfg.phase,
      });
    });

    // 6. Atelier Dust Floating Particles
    const particleCount = 120;
    const particlePositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount * 3; i += 3) {
      particlePositions[i] = (Math.random() - 0.5) * 6;
      particlePositions[i + 1] = (Math.random() - 0.5) * 6;
      particlePositions[i + 2] = (Math.random() - 0.5) * 6;
    }
    const particleGeom = new THREE.BufferGeometry();
    particleGeom.setAttribute("position", new THREE.BufferAttribute(particlePositions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: 0xe8cfb2,
      size: 0.025,
      transparent: true,
      opacity: 0.65,
    });
    const particleSystem = new THREE.Points(particleGeom, particleMat);
    particlesRef.current = particleSystem;
    scene.add(particleSystem);

    // Animation Loop with Fabric Breath Wave
    let animationFrameId: number;
    const clock = new THREE.Clock();

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      // Idle Rotation + Inertial Mouse Slerp
      if (!isDragging) {
        if (viewAngle === "orbit") {
          mouseTargetRotation.current.y += 0.0035;
        } else if (viewAngle === "front") {
          mouseTargetRotation.current.y = THREE.MathUtils.lerp(mouseTargetRotation.current.y, 0, 0.06);
          mouseTargetRotation.current.x = THREE.MathUtils.lerp(mouseTargetRotation.current.x, 0, 0.06);
        } else if (viewAngle === "side") {
          mouseTargetRotation.current.y = THREE.MathUtils.lerp(mouseTargetRotation.current.y, Math.PI / 2, 0.06);
        }
      }

      mouseCurrentRotation.current.x = THREE.MathUtils.lerp(
        mouseCurrentRotation.current.x,
        mouseTargetRotation.current.x,
        0.08
      );
      mouseCurrentRotation.current.y = THREE.MathUtils.lerp(
        mouseCurrentRotation.current.y,
        mouseTargetRotation.current.y,
        0.08
      );

      if (garmentGroupRef.current) {
        garmentGroupRef.current.rotation.x = mouseCurrentRotation.current.x;
        garmentGroupRef.current.rotation.y = mouseCurrentRotation.current.y;
        // Breathing vertical gentle float + subtle hanging fabric sway
        garmentGroupRef.current.position.y = 0.08 + Math.sin(elapsed * 1.5) * 0.02;
        garmentGroupRef.current.rotation.z = Math.sin(elapsed * 1.1) * 0.012;
      }

      // Gentle ambient breathing / airflow sway for the whole rack capsule
      capsuleItems.forEach((item) => {
        item.group.rotation.z = Math.sin(elapsed * 1.05 + item.swayPhase) * 0.013;
        item.group.position.y = item.baseY + Math.sin(elapsed * 1.35 + item.swayPhase) * 0.015;
      });

      // Slowly drift atmospheric atelier dust particles
      if (particlesRef.current) {
        particlesRef.current.rotation.y = elapsed * 0.02;
        particlesRef.current.rotation.x = elapsed * 0.01;
      }

      // Dynamic light movement
      accentLight.position.x = Math.sin(elapsed * 1.2) * 2.2;
      accentLight.position.z = Math.cos(elapsed * 1.2) * 2.2;

      renderer.render(scene, camera);
    };

    animate();

    // Resize Handler
    const handleResize = () => {
      if (!containerRef.current || !rendererRef.current || !cameraRef.current) return;
      const w = containerRef.current.clientWidth;
      const h = containerRef.current.clientHeight;
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    };

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      cancelAnimationFrame(animationFrameId);
      renderer.dispose();
      railGeom.dispose();
      finialGeom.dispose();
      cableGeom.dispose();
      hookGeom.dispose();
      hangerGeom.dispose();
      crossbarGeom.dispose();
      dressGeom.dispose();
      trenchGeom.dispose();
      slipGeom.dispose();
      ribbonGeom.dispose();
      particleGeom.dispose();
      particleMat.dispose();
      railMat.dispose();
      brassMat.dispose();
      woodMat.dispose();
      cableMat.dispose();
      cocoaTrenchMat.dispose();
      obsidianSuitMat.dispose();
      champagneSlipMat.dispose();
      plumCoutureMat.dispose();
      ribbonMaterial.dispose();
      mainMaterial.dispose();
      wireMaterial.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldReduceMotion, viewAngle, isDragging]);

  // Sync Material with Active Preset
  useEffect(() => {
    if (!mainMaterialRef.current || !garmentGroupRef.current) return;
    mainMaterialRef.current.color.setHex(activeSilhouette.colorHex);
    mainMaterialRef.current.roughness = activeSilhouette.roughness;
    mainMaterialRef.current.metalness = activeSilhouette.metalness;
    mainMaterialRef.current.clearcoat = activeSilhouette.clearcoat;
    mainMaterialRef.current.wireframe = wireframeMode;
  }, [
    activeSilhouette.colorHex,
    activeSilhouette.roughness,
    activeSilhouette.metalness,
    activeSilhouette.clearcoat,
    wireframeMode,
  ]);

  // Live Studio Lighting Controller (Physically alters Three.js lights in WebGL)
  useEffect(() => {
    if (!keyLightRef.current || !ambientLightRef.current || !rimLightRef.current || !accentLightRef.current) return;
    if (lightingMode === "studio") {
      ambientLightRef.current.color.setHex(0xfff6ea);
      ambientLightRef.current.intensity = 0.95;
      keyLightRef.current.color.setHex(0xfffaed);
      keyLightRef.current.intensity = 2.4;
      rimLightRef.current.color.setHex(0xb4d4ff);
      rimLightRef.current.intensity = 1.8;
      accentLightRef.current.color.setHex(0xa51833);
      accentLightRef.current.intensity = 2.5;
    } else if (lightingMode === "noir") {
      ambientLightRef.current.color.setHex(0x181824);
      ambientLightRef.current.intensity = 0.3;
      keyLightRef.current.color.setHex(0xf4f7ff);
      keyLightRef.current.intensity = 3.8;
      rimLightRef.current.color.setHex(0x7a8eb8);
      rimLightRef.current.intensity = 2.4;
      accentLightRef.current.color.setHex(0x401018);
      accentLightRef.current.intensity = 1.8;
    } else if (lightingMode === "amber") {
      ambientLightRef.current.color.setHex(0xffddb8);
      ambientLightRef.current.intensity = 1.1;
      keyLightRef.current.color.setHex(0xff9944);
      keyLightRef.current.intensity = 2.9;
      rimLightRef.current.color.setHex(0xff6622);
      rimLightRef.current.intensity = 2.1;
      accentLightRef.current.color.setHex(0xd47a20);
      accentLightRef.current.intensity = 3.0;
    }
  }, [lightingMode]);

  // Pointer Drag Handlers for 360 Rotation
  const handlePointerDown = (e: React.PointerEvent) => {
    setIsDragging(true);
    setViewAngle("orbit");
    pointerStart.current = {
      x: e.clientX,
      y: e.clientY,
      rotX: mouseTargetRotation.current.x,
      rotY: mouseTargetRotation.current.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    const deltaX = (e.clientX - pointerStart.current.x) * 0.007;
    const deltaY = (e.clientY - pointerStart.current.y) * 0.007;
    mouseTargetRotation.current.y = pointerStart.current.rotY + deltaX;
    mouseTargetRotation.current.x = Math.max(-0.4, Math.min(0.4, pointerStart.current.rotX + deltaY));
  };

  const handlePointerUp = () => {
    setIsDragging(false);
  };

  if (variant === "full-bleed" || children) {
    return (
      <div
        className={cn(
          "relative w-full h-full min-h-[calc(100vh-5rem)] flex flex-col justify-between items-center overflow-hidden select-none",
          className
        )}
      >
        {/* Full-Bleed 3D WebGL Canvas Layer */}
        <div
          ref={containerRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing z-0"
        >
          <canvas ref={canvasRef} className="w-full h-full block" />
        </div>

        {/* Top Floating Passport & Telemetry HUD */}
        <div className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-8 pt-4 flex items-center justify-between pointer-events-none">
          <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-luxury-card/35 dark:bg-white/[0.04] backdrop-blur-md px-3.5 py-1 text-luxury-cocoa/90 transition-colors">
            <span className="flex h-1.5 w-1.5 rounded-full bg-emerald-500/80 animate-pulse" />
            <span className="text-[10.5px] font-medium tracking-wide text-luxury-espresso/80">
              Interactive Look Preview
            </span>
          </div>

          <div className="pointer-events-auto hidden sm:flex items-center gap-1.5 rounded-full bg-luxury-card/35 dark:bg-white/[0.04] backdrop-blur-md px-3.5 py-1 text-[10.5px] font-medium tracking-wide text-luxury-burgundy/90 transition-colors">
            <Sparkles className="h-3 w-3 text-luxury-burgundy/80" />
            <span>Fabric Drape · {activeSilhouette.name}</span>
          </div>
        </div>

        {/* Center Editorial Content Slot */}
        <div className="relative z-10 w-full my-auto flex flex-col items-center justify-center px-4 sm:px-6 pointer-events-none">
          {/* Subtle Chiaroscuro Depth Scrim behind text for laser-sharp readability */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <div
              className="w-[780px] h-[520px] rounded-full blur-[100px] opacity-25 dark:opacity-85"
              style={{
                background:
                  "radial-gradient(ellipse at center, rgba(var(--palette-cream-rgb), 0.70) 0%, rgba(var(--palette-cream-rgb), 0.35) 45%, transparent 75%)",
              }}
            />
          </div>

          <div className="relative z-10 w-full flex flex-col items-center justify-center pointer-events-none">
            {children}
          </div>
        </div>

        {/* Floating Haute Couture Control Console (Blended Quiet-Luxury Frosted Dock) */}
        <div className="relative z-20 w-full flex justify-center px-4 pb-4 pt-1 pointer-events-auto">
          <div className="inline-flex items-center gap-2 sm:gap-3 rounded-full border border-luxury-cocoa/20 bg-white/70 dark:bg-luxury-sidebar/35 backdrop-blur-2xl px-3 sm:px-4 py-1.5 shadow-[0_8px_32px_rgba(59,48,48,0.08)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.22)] select-none max-w-[95vw] overflow-x-auto no-scrollbar">
            {/* 1. Silhouette Swatches (Jewelry-like dots, no nested borders) */}
            <div className="flex items-center gap-1 shrink-0">
              {SILHOUETTES.map((sil, index) => {
                const isSelected = index === activeIdx;
                return (
                  <button
                    key={sil.id}
                    type="button"
                    onClick={() => setActiveIdx(index)}
                    className={`flex items-center gap-1.5 rounded-full px-2.5 sm:px-3 py-1 text-xs font-medium transition-all duration-200 cursor-pointer ${
                      isSelected
                        ? "bg-luxury-burgundy text-white shadow-hairline"
                        : "text-luxury-cocoa hover:text-luxury-espresso hover:bg-luxury-tint/40"
                    }`}
                  >
                    <span
                      className={`h-2.5 w-2.5 rounded-full shrink-0 transition-transform duration-200 ${
                        isSelected ? "scale-110 ring-1 ring-white/50" : "opacity-80"
                      }`}
                      style={{ backgroundColor: `#${sil.colorHex.toString(16).padStart(6, "0")}` }}
                    />
                    <span className="text-[11px] font-semibold tracking-wide">
                      {sil.name.split(" ")[0]}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Whisper-Light Hairline Divider */}
            <div className="h-3.5 w-px bg-luxury-cocoa/25 shrink-0" />

            {/* 2. Studio Lighting Spectroscopy (Seamless pill tabs) */}
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setLightingMode("studio")}
                title="Natural Daylight"
                className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-medium tracking-wide transition-all duration-200 cursor-pointer ${
                  lightingMode === "studio"
                    ? "bg-luxury-burgundy text-white shadow-hairline"
                    : "text-luxury-cocoa hover:text-luxury-espresso hover:bg-luxury-tint/40"
                }`}
              >
                <Sun className="h-2.5 w-2.5" />
                <span>Daylight</span>
              </button>
              <button
                type="button"
                onClick={() => setLightingMode("noir")}
                title="Dramatic Evening Light"
                className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-medium tracking-wide transition-all duration-200 cursor-pointer ${
                  lightingMode === "noir"
                    ? "bg-luxury-espresso text-luxury-card shadow-hairline"
                    : "text-luxury-cocoa hover:text-luxury-espresso hover:bg-luxury-tint/40"
                }`}
              >
                <Moon className="h-2.5 w-2.5" />
                <span>Dramatic</span>
              </button>
              <button
                type="button"
                onClick={() => setLightingMode("amber")}
                title="Golden Hour Radiance"
                className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-medium tracking-wide transition-all duration-200 cursor-pointer ${
                  lightingMode === "amber"
                    ? "bg-[#8B4513] text-white shadow-hairline"
                    : "text-luxury-cocoa hover:text-luxury-espresso hover:bg-luxury-tint/40"
                }`}
              >
                <Sunset className="h-2.5 w-2.5" />
                <span>Golden</span>
              </button>
            </div>

            {/* Whisper-Light Hairline Divider */}
            <div className="h-3.5 w-px bg-luxury-cocoa/25 shrink-0" />

            {/* 3. Angle, Wireframe & Orbit Controls */}
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setViewAngle("front")}
                className={`px-2 py-1 rounded-full text-[10.5px] font-medium tracking-wide transition-colors cursor-pointer ${
                  viewAngle === "front"
                    ? "bg-luxury-burgundy text-white shadow-hairline"
                    : "text-luxury-cocoa hover:text-luxury-espresso hover:bg-luxury-tint/40"
                }`}
              >
                Front
              </button>
              <button
                type="button"
                onClick={() => setViewAngle("side")}
                className={`px-2 py-1 rounded-full text-[10.5px] font-medium tracking-wide transition-colors cursor-pointer ${
                  viewAngle === "side"
                    ? "bg-luxury-burgundy text-white shadow-hairline"
                    : "text-luxury-cocoa hover:text-luxury-espresso hover:bg-luxury-tint/40"
                }`}
              >
                Side
              </button>
              <button
                type="button"
                onClick={() => setViewAngle("orbit")}
                className={`px-2 py-1 rounded-full text-[10.5px] font-medium tracking-wide transition-colors cursor-pointer ${
                  viewAngle === "orbit"
                    ? "bg-luxury-burgundy text-white shadow-hairline"
                    : "text-luxury-cocoa hover:text-luxury-espresso hover:bg-luxury-tint/40"
                }`}
              >
                360°
              </button>
              <button
                type="button"
                onClick={() => setWireframeMode((v) => !v)}
                title="Show Garment Seams"
                className={`p-1.5 rounded-full text-xs transition-colors cursor-pointer ${
                  wireframeMode
                    ? "bg-luxury-espresso text-luxury-card"
                    : "text-luxury-cocoa hover:text-luxury-espresso hover:bg-luxury-tint/40"
                }`}
              >
                <Layers className="h-3 w-3" />
              </button>

              <div className="hidden md:flex items-center gap-1.5 text-[9.5px] uppercase font-mono tracking-wider text-luxury-cocoa/80 select-none pl-1">
                <RotateCcw className="h-2.5 w-2.5 animate-spin" style={{ animationDuration: "12s" }} />
                <span>Drag to Rotate</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative w-full h-full min-h-[460px] sm:min-h-[500px] lg:min-h-[520px] xl:min-h-[560px] rounded-[28px] border border-atelier-border bg-gradient-to-b from-luxury-sidebar/90 via-luxury-card to-luxury-ivory/60 p-4 sm:p-5 lg:p-6 shadow-atelier-elevated flex flex-col justify-between overflow-hidden select-none backdrop-blur-xl",
        className
      )}
    >
      {/* Ambient Runway Mesh Lighting Gradients */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 -right-16 h-80 w-80 rounded-full bg-luxury-burgundy/35 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -left-16 h-80 w-80 rounded-full bg-[#D4AF37]/20 blur-3xl"
      />

      {/* Internal Runway Spotlight directly behind 3D Mannequin */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
      >
        <div
          className="w-[380px] h-[380px] rounded-full blur-[80px] opacity-70 dark:opacity-55"
          style={{
            background:
              "radial-gradient(circle, rgba(185, 131, 131, 0.48) 0%, rgba(212, 175, 55, 0.18) 45%, transparent 75%)",
          }}
        />
      </div>

      {/* Top 3D Control Header */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-atelier-border-subtle/80 pb-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-luxury-burgundy text-white shadow-hairline">
            <Compass className="h-3.5 w-3.5 animate-spin" style={{ animationDuration: "16s" }} />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-[0.26em] text-luxury-espresso">
                3D Spatial Studio
              </span>
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            </div>
            <p className="text-[10px] font-mono tracking-widest text-luxury-cocoa">
              WEBGL REALTIME RENDERER · 60 FPS
            </p>
          </div>
        </div>

        {/* Spatial Stage Controls: Lighting Spectroscopy & Camera Angles */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Real Three.js Lighting Mode Controller */}
          <div className="flex items-center gap-1 bg-luxury-card/90 backdrop-blur-md rounded-full border border-atelier-border p-1">
            <button
              type="button"
              onClick={() => setLightingMode("studio")}
              title="Studio 5500K: Natural daylight Kelvin balance"
              className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider transition-all ${
                lightingMode === "studio"
                  ? "bg-luxury-burgundy text-white shadow-hairline"
                  : "text-luxury-cocoa hover:text-luxury-espresso"
              }`}
            >
              <Sun className="h-2.5 w-2.5" />
              <span>5500K</span>
            </button>
            <button
              type="button"
              onClick={() => setLightingMode("noir")}
              title="Gallery Noir: High-contrast directional chiaroscuro spotlights"
              className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider transition-all ${
                lightingMode === "noir"
                  ? "bg-luxury-espresso text-white shadow-hairline"
                  : "text-luxury-cocoa hover:text-luxury-espresso"
              }`}
            >
              <Moon className="h-2.5 w-2.5" />
              <span>Noir</span>
            </button>
            <button
              type="button"
              onClick={() => setLightingMode("amber")}
              title="Sunset Amber: Warm golden-hour tungsten radiance"
              className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider transition-all ${
                lightingMode === "amber"
                  ? "bg-[#A0522D] text-white shadow-hairline"
                  : "text-luxury-cocoa hover:text-luxury-espresso"
              }`}
            >
              <Sunset className="h-2.5 w-2.5" />
              <span>Amber</span>
            </button>
          </div>

          {/* View Angle / Mode Toggles */}
          <div className="flex items-center gap-1 bg-luxury-card/90 backdrop-blur-md rounded-full border border-atelier-border p-1">
            <button
              type="button"
              onClick={() => setViewAngle("front")}
              className={`px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider transition-colors ${
                viewAngle === "front"
                  ? "bg-luxury-burgundy text-luxury-card shadow-hairline"
                  : "text-luxury-cocoa hover:text-luxury-espresso"
              }`}
            >
              Front
            </button>
            <button
              type="button"
              onClick={() => setViewAngle("side")}
              className={`px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider transition-colors ${
                viewAngle === "side"
                  ? "bg-luxury-burgundy text-luxury-card shadow-hairline"
                  : "text-luxury-cocoa hover:text-luxury-espresso"
              }`}
            >
              Profile
            </button>
            <button
              type="button"
              onClick={() => setViewAngle("orbit")}
              className={`px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider transition-colors ${
                viewAngle === "orbit"
                  ? "bg-luxury-burgundy text-luxury-card shadow-hairline"
                  : "text-luxury-cocoa hover:text-luxury-espresso"
              }`}
            >
              Orbit
            </button>
            <button
              type="button"
              onClick={() => setWireframeMode((v) => !v)}
              title="Toggle CAD Seam Wireframe"
              className={`p-1.5 rounded-full text-xs transition-colors ${
                wireframeMode
                  ? "bg-luxury-espresso text-luxury-card"
                  : "text-luxury-cocoa hover:text-luxury-espresso"
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main 3D Canvas Area */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className="relative flex-1 w-full flex items-center justify-center cursor-grab active:cursor-grabbing my-1 sm:my-2 min-h-[260px] sm:min-h-[300px]"
      >
        <canvas ref={canvasRef} className="w-full h-full block" />

        {/* Floating Holographic Technical Tag (Top Right) */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className="absolute top-2 right-2 pointer-events-none rounded-2xl border border-atelier-border/80 bg-luxury-card/90 backdrop-blur-md p-3 shadow-atelier max-w-[210px] text-left hidden sm:block"
        >
          <div className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-luxury-burgundy mb-1">
            <Sparkles className="h-3 w-3" />
            <span>Digital Pattern Passport</span>
          </div>
          <p className="font-editorial text-sm font-semibold text-luxury-espresso leading-snug truncate">
            {activeSilhouette.name}
          </p>
          <p className="text-[10px] font-mono tracking-wider text-luxury-cocoa mt-1">
            {activeSilhouette.specs}
          </p>
        </motion.div>

        {/* Drag Hint Overlay */}
        <div className="pointer-events-none absolute bottom-3 flex items-center gap-2 rounded-full border border-atelier-border/60 bg-luxury-card/75 backdrop-blur-md px-3 py-1 text-[10px] uppercase tracking-[0.2em] font-medium text-luxury-cocoa">
          <RotateCcw className="h-3 w-3 animate-spin" style={{ animationDuration: "10s" }} />
          <span>Click &amp; Drag to Orbit 360°</span>
        </div>
      </div>

      {/* Bottom Preset Switcher Carousel */}
      <div className="relative z-10 pt-3 border-t border-atelier-border-subtle/80 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="grid grid-cols-3 gap-2 w-full sm:w-auto">
          {SILHOUETTES.map((sil, index) => {
            const isSelected = index === activeIdx;
            return (
              <button
                key={sil.id}
                type="button"
                onClick={() => setActiveIdx(index)}
                className={`flex items-center gap-2 rounded-xl px-3 py-2 text-left transition-all border ${
                  isSelected
                    ? "border-luxury-burgundy bg-luxury-burgundy text-white shadow-hairline"
                    : "border-atelier-border bg-luxury-card/80 text-luxury-cocoa hover:text-luxury-espresso hover:bg-luxury-sidebar"
                }`}
              >
                <span
                  className="h-3 w-3 rounded-full border border-white/30 shrink-0"
                  style={{ backgroundColor: `#${sil.colorHex.toString(16).padStart(6, "0")}` }}
                />
                <span className="text-[11px] font-medium truncate max-w-[90px] sm:max-w-[120px]">
                  {sil.name.split(" ").slice(0, 2).join(" ")}
                </span>
              </button>
            );
          })}
        </div>

        {/* Quick Tweak Pill */}
        <div className="hidden lg:flex items-center gap-2 text-xs text-luxury-cocoa">
          <Wand2 className="h-3.5 w-3.5 text-luxury-burgundy shrink-0" />
          <span className="text-[11px] italic truncate max-w-[240px]">
            {activeSilhouette.subtitle}
          </span>
        </div>
      </div>
    </div>
  );
};
