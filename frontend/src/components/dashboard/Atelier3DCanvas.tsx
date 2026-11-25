"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  RotateCw,
  Layers,
  ZoomIn,
  ZoomOut,
  RefreshCw,
  Compass,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Atelier3DCanvasProps {
  garmentName?: string;
  category?: string;
  fabricName?: string;
  colorName?: string;
  isSleeveless?: boolean;
  gsm?: number;
  className?: string;
  onAngleChange?: (angleDeg: number) => void;
}

export const Atelier3DCanvas: React.FC<Atelier3DCanvasProps> = ({
  garmentName = "Tailored Wool Coat",
  category = "Coat",
  fabricName = "Heavy Wool",
  colorName = "Midnight Navy",
  isSleeveless = false,
  gsm,
  className,
  onAngleChange,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Three.js State Refs
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const garmentGroupRef = useRef<THREE.Group | null>(null);
  const materialsRef = useRef<THREE.Material[]>([]);
  const animFrameIdRef = useRef<number | null>(null);
  const isAutoRotatingRef = useRef(false);
  const onAngleChangeRef = useRef(onAngleChange);

  // UI Interactive States
  const [isAutoRotating, setIsAutoRotating] = useState(false);
  const [isWireframe, setIsWireframe] = useState(false);
  const [currentDegree, setCurrentDegree] = useState<number>(0);
  const [activeAngleTab, setActiveAngleTab] = useState<number>(0);

  useEffect(() => {
    isAutoRotatingRef.current = isAutoRotating;
  }, [isAutoRotating]);

  useEffect(() => {
    onAngleChangeRef.current = onAngleChange;
  }, [onAngleChange]);

  // Resolve garment primary color
  const resolveColorHex = useCallback((name: string): number => {
    const s = name.toLowerCase();
    if (s.includes("navy") || s.includes("blue")) return 0x18243b;
    if (s.includes("black") || s.includes("obsidian")) return 0x151618;
    if (s.includes("camel") || s.includes("beige") || s.includes("sand")) return 0xb88950;
    if (s.includes("burgundy") || s.includes("wine") || s.includes("crimson")) return 0x541824;
    if (s.includes("emerald") || s.includes("green") || s.includes("sage")) return 0x183e2e;
    if (s.includes("charcoal") || s.includes("gray") || s.includes("grey")) return 0x2e3038;
    if (s.includes("ivory") || s.includes("cream") || s.includes("white")) return 0xede8dc;
    if (s.includes("terracotta") || s.includes("rust")) return 0x9e4835;
    return 0x1c273e; // Default luxury navy
  }, []);

  // Procedural woven fabric bump texture
  const createFabricBumpTexture = useCallback(() => {
    const size = 256;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, size, size);

    // Diagonal twill weave pattern
    const imgData = ctx.getImageData(0, 0, size, size);
    const data = imgData.data;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const twill = (x + y * 2) % 6 < 3 ? 1 : 0;
        const noise = (Math.random() - 0.5) * 18;
        const v = Math.min(255, Math.max(0, 128 + (twill ? 22 : -22) + noise));
        const idx = (y * size + x) * 4;
        data[idx] = v;
        data[idx + 1] = v;
        data[idx + 2] = v;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(24, 24);
    return texture;
  }, []);

  // Initialize Three.js Scene
  useEffect(() => {
    if (!canvasRef.current || !containerRef.current) return;

    const width = containerRef.current.clientWidth || 500;
    const height = containerRef.current.clientHeight || 600;

    // 1. Scene & Background
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf6f2ea);
    sceneRef.current = scene;

    // 2. Camera
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 50);
    camera.position.set(0, 0.8, 3.8);
    cameraRef.current = camera;

    // 3. Renderer with luxury tone mapping & soft shadows
    const renderer = new THREE.WebGLRenderer({
      canvas: canvasRef.current,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    rendererRef.current = renderer;

    // 4. Orbit Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.enablePan = false;
    controls.minDistance = 2.0;
    controls.maxDistance = 5.5;
    controls.maxPolarAngle = Math.PI / 2 + 0.1; // Don't go below floor
    controls.minPolarAngle = Math.PI / 6;
    controlsRef.current = controls;

    // 5. Studio Lighting Setup
    const ambientLight = new THREE.AmbientLight(0xfffbf5, 0.9);
    scene.add(ambientLight);

    // Warm Directional Key Light
    const keyLight = new THREE.DirectionalLight(0xfff5ea, 2.2);
    keyLight.position.set(2.5, 4.0, 3.0);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    // Cool Soft Fill Light
    const fillLight = new THREE.DirectionalLight(0xe8eef5, 1.1);
    fillLight.position.set(-3.0, 2.0, 2.0);
    scene.add(fillLight);

    // Ethereal Rim Light (creates luxury halo silhouette)
    const rimLight = new THREE.DirectionalLight(0xfff8f0, 2.5);
    rimLight.position.set(0, 3.5, -3.5);
    scene.add(rimLight);

    // 6. Atelier Runway Turntable Floor
    const floorGeo = new THREE.CylinderGeometry(1.6, 1.65, 0.08, 64);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xe8dfd2,
      roughness: 0.45,
      metalness: 0.15,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.y = -1.25;
    floor.receiveShadow = true;
    scene.add(floor);

    // Bronze Pedestal Ring
    const ringGeo = new THREE.TorusGeometry(1.61, 0.015, 16, 64);
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xb58840, metalness: 0.8, roughness: 0.3 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -1.21;
    scene.add(ring);

    // 7. Assemble Couture Dress Form & 3D Garment
    const garmentGroup = new THREE.Group();
    garmentGroupRef.current = garmentGroup;
    scene.add(garmentGroup);

    const garmentColor = resolveColorHex(colorName || garmentName);
    const bumpMap = createFabricBumpTexture();

    // --- MANNEQUIN DRESS FORM BODY ---
    // Mannequin Porcelain Linen Material
    const mannequinMat = new THREE.MeshStandardMaterial({
      color: 0xf1ece2,
      roughness: 0.65,
      metalness: 0.05,
    });
    materialsRef.current.push(mannequinMat);

    // Stand Rod & Cast Iron Base
    const rodMat = new THREE.MeshStandardMaterial({ color: 0x242426, metalness: 0.85, roughness: 0.25 });
    const rodGeo = new THREE.CylinderGeometry(0.025, 0.025, 1.5, 16);
    const rod = new THREE.Mesh(rodGeo, rodMat);
    rod.position.y = -0.55;
    rod.castShadow = true;
    garmentGroup.add(rod);

    const baseGeo = new THREE.CylinderGeometry(0.35, 0.38, 0.04, 32);
    const base = new THREE.Mesh(baseGeo, rodMat);
    base.position.y = -1.23;
    base.receiveShadow = true;
    garmentGroup.add(base);

    // Anatomical Torso Dress Form (Couture Proportions)
    const torsoGeo = new THREE.CylinderGeometry(0.24, 0.31, 0.95, 32, 16);
    // Deform cylinder to sculpt bust, suppressed waist, and hips
    const pos = torsoGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      let x = pos.getX(i);
      let z = pos.getZ(i);

      // Waist cinching at y ~ -0.1
      const waistFactor = 1.0 - 0.28 * Math.exp(-Math.pow((y + 0.1) / 0.22, 2));
      x *= waistFactor;
      z *= waistFactor;

      // Bust volume curvature (push forward on chest at y ~ 0.22)
      if (y > 0.1 && z > 0) {
        z += 0.04 * Math.sin(((y - 0.1) / 0.35) * Math.PI);
      }
      pos.setXYZ(i, x, y, z);
    }
    torsoGeo.computeVertexNormals();
    const torso = new THREE.Mesh(torsoGeo, mannequinMat);
    torso.position.y = 0.22;
    torso.castShadow = true;
    garmentGroup.add(torso);

    // Neck Form & Finial Wood Cap
    const neckGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.26, 24);
    const neck = new THREE.Mesh(neckGeo, mannequinMat);
    neck.position.y = 0.78;
    garmentGroup.add(neck);

    const finialMat = new THREE.MeshStandardMaterial({ color: 0x3d2b22, roughness: 0.3, metalness: 0.2 });
    const capGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.03, 24);
    const cap = new THREE.Mesh(capGeo, finialMat);
    cap.position.y = 0.92;
    garmentGroup.add(cap);

    // Brass Joint Shoulder Plates
    const plateGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.02, 24);
    const plateMat = new THREE.MeshStandardMaterial({ color: 0xb58840, metalness: 0.8, roughness: 0.25 });
    [-1, 1].forEach((side) => {
      const plate = new THREE.Mesh(plateGeo, plateMat);
      plate.rotation.z = (Math.PI / 2) * side;
      plate.position.set(0.33 * side, 0.62, 0);
      garmentGroup.add(plate);
    });

    // --- 3D TAILORED GARMENT MESH ---
    // Physical Luxury Fabric Material
    const fabricMat = new THREE.MeshPhysicalMaterial({
      color: garmentColor,
      roughness: 0.75,
      metalness: 0.04,
      sheen: 0.85,
      sheenRoughness: 0.35,
      sheenColor: new THREE.Color(garmentColor).offsetHSL(0, 0.1, 0.15),
      bumpMap: bumpMap || undefined,
      bumpScale: 0.008,
      clearcoat: 0.04,
      side: THREE.DoubleSide,
    });
    materialsRef.current.push(fabricMat);

    // Tailored Outer Garment Body (Adapts proportions to category)
    const catLower = (category || "coat").toLowerCase();
    const isDressOrSkirt = catLower.includes("dress") || catLower.includes("gown") || catLower.includes("skirt");
    const isTopOnly = catLower.includes("shirt") || catLower.includes("top") || catLower.includes("sweater") || catLower.includes("hoodie");
    const coatHeight = isDressOrSkirt ? 1.55 : isTopOnly ? 0.78 : 1.28;
    const bottomRadius = isDressOrSkirt ? 0.66 : isTopOnly ? 0.34 : 0.48;
    const coatGeo = new THREE.CylinderGeometry(0.32, bottomRadius, coatHeight, 48, 32, true);
    const coatPos = coatGeo.attributes.position;
    for (let i = 0; i < coatPos.count; i++) {
      const y = coatPos.getY(i);
      let x = coatPos.getX(i);
      let z = coatPos.getZ(i);
      const angle = Math.atan2(z, x);

      // Natural cloth fluting folds towards the hem
      const hemFactor = Math.max(0, (-y + 0.2) / coatHeight);
      const folds = Math.sin(angle * 7) * 0.028 * hemFactor;
      const radius = Math.sqrt(x * x + z * z) + folds;
      x = Math.cos(angle) * radius;
      z = Math.sin(angle) * radius;

      // Waist suppression
      const waistIndent = 1.0 - 0.18 * Math.exp(-Math.pow((y + 0.15) / 0.28, 2));
      x *= waistIndent;
      z *= waistIndent;

      // Double-breasted forward wrap
      if (z > 0 && Math.abs(x) < 0.28) {
        z += 0.035;
      }

      coatPos.setXYZ(i, x, y, z);
    }
    coatGeo.computeVertexNormals();
    const coatMesh = new THREE.Mesh(coatGeo, fabricMat);
    coatMesh.position.y = 0.08;
    coatMesh.castShadow = true;
    coatMesh.receiveShadow = true;
    garmentGroup.add(coatMesh);

    // Sculpted Peaked Lapels (Front chest tailoring)
    const lapelMat = fabricMat.clone();
    materialsRef.current.push(lapelMat);
    [-1, 1].forEach((side) => {
      const lapelGeo = new THREE.BufferGeometry();
      const vertices = new Float32Array([
        // Upper collar fold
        0.08 * side, 0.65, 0.22,
        0.28 * side, 0.52, 0.25,
        0.04 * side, 0.35, 0.27,

        // Lower peak
        0.28 * side, 0.52, 0.25,
        0.26 * side, 0.32, 0.28,
        0.04 * side, 0.35, 0.27,
      ]);
      lapelGeo.setAttribute("position", new THREE.BufferAttribute(vertices, 3));
      lapelGeo.computeVertexNormals();
      const lapel = new THREE.Mesh(lapelGeo, lapelMat);
      lapel.castShadow = true;
      garmentGroup.add(lapel);
    });

    // Tailored Sleeves (Natural posture angle)
    const sleeveGeo = new THREE.CylinderGeometry(0.12, 0.09, 0.72, 24, 12);
    // Slight elbow curve
    const sPos = sleeveGeo.attributes.position;
    for (let i = 0; i < sPos.count; i++) {
      const y = sPos.getY(i);
      let z = sPos.getZ(i);
      if (y < 0) {
        z += Math.sin((-y / 0.72) * Math.PI) * 0.04;
      }
      sPos.setZ(i, z);
    }
    sleeveGeo.computeVertexNormals();

    if (!isSleeveless && !catLower.includes("skirt") && !catLower.includes("pants") && !catLower.includes("shorts")) {
      [-1, 1].forEach((side) => {
        const sleeve = new THREE.Mesh(sleeveGeo, fabricMat);
        sleeve.position.set(0.38 * side, 0.24, 0.02);
        sleeve.rotation.z = 0.22 * side;
        sleeve.rotation.x = -0.12;
        sleeve.castShadow = true;
        garmentGroup.add(sleeve);
      });
    }

    // Double-breasted Horn / Burnished Buttons (3 rows of 2)
    const buttonMat = new THREE.MeshStandardMaterial({
      color: 0x1a1816,
      roughness: 0.25,
      metalness: 0.6,
    });
    const buttonGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.008, 16);
    buttonGeo.rotateX(Math.PI / 2);

    const buttonRows = [0.32, 0.16, 0.0];
    buttonRows.forEach((by) => {
      [-0.065, 0.065].forEach((bx) => {
        const btn = new THREE.Mesh(buttonGeo, buttonMat);
        btn.position.set(bx, by, 0.31);
        btn.castShadow = true;
        garmentGroup.add(btn);
      });
    });

    // Pocket Welt Flaps
    const pocketGeo = new THREE.BoxGeometry(0.14, 0.018, 0.03);
    [-1, 1].forEach((side) => {
      const pocket = new THREE.Mesh(pocketGeo, fabricMat);
      pocket.position.set(0.25 * side, -0.06, 0.24);
      pocket.rotation.z = -0.08 * side;
      pocket.castShadow = true;
      garmentGroup.add(pocket);
    });

    // 8. Animation & Render Loop
    let lastAngleTracked = -1;
    const animate = () => {
      animFrameIdRef.current = requestAnimationFrame(animate);

      if (controlsRef.current) {
        controlsRef.current.update();

        // Calculate current rotation angle around Y in degrees
        const rot = garmentGroup.rotation.y % (Math.PI * 2);
        let deg = Math.round((-rot * 180) / Math.PI) % 360;
        if (deg < 0) deg += 360;

        if (Math.abs(deg - lastAngleTracked) >= 2) {
          lastAngleTracked = deg;
          setCurrentDegree(deg);
          if (onAngleChangeRef.current) onAngleChangeRef.current(deg);
        }
      }

      if (isAutoRotatingRef.current && garmentGroupRef.current) {
        garmentGroupRef.current.rotation.y += 0.008;
      }

      if (rendererRef.current && sceneRef.current && cameraRef.current) {
        rendererRef.current.render(sceneRef.current, cameraRef.current);
      }
    };
    animate();

    // 9. Resize Observer
    const handleResize = () => {
      if (!containerRef.current || !rendererRef.current || !cameraRef.current) return;
      const w = containerRef.current.clientWidth;
      const h = containerRef.current.clientHeight;
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(containerRef.current);

    const trackedMaterials = materialsRef.current;

    // Cleanup on unmount
    return () => {
      resizeObserver.disconnect();
      if (animFrameIdRef.current) cancelAnimationFrame(animFrameIdRef.current);
      if (controlsRef.current) controlsRef.current.dispose();
      if (rendererRef.current) {
        rendererRef.current.dispose();
      }
      trackedMaterials.forEach((m) => m.dispose());
      scene.clear();
    };
  }, [garmentName, category, colorName, isSleeveless, resolveColorHex, createFabricBumpTexture]);

  // Wireframe Toggle Effect
  useEffect(() => {
    materialsRef.current.forEach((mat) => {
      if ("wireframe" in mat) {
        (mat as THREE.MeshStandardMaterial).wireframe = isWireframe;
        mat.needsUpdate = true;
      }
    });
  }, [isWireframe]);

  // Snap to preset orbital angle
  const snapToAngle = (targetDeg: number) => {
    if (!garmentGroupRef.current) return;
    setIsAutoRotating(false);
    setActiveAngleTab(targetDeg);
    const targetRad = (-targetDeg * Math.PI) / 180;

    // Smooth transition
    const startRad = garmentGroupRef.current.rotation.y;
    const startTime = performance.now();
    const duration = 500;

    const step = (time: number) => {
      const elapsed = time - startTime;
      const progress = Math.min(elapsed / duration, 1.0);
      // Ease out cubic
      const ease = 1 - Math.pow(1 - progress, 3);
      if (garmentGroupRef.current) {
        garmentGroupRef.current.rotation.y = startRad + (targetRad - startRad) * ease;
      }
      if (progress < 1.0) {
        requestAnimationFrame(step);
      }
    };
    requestAnimationFrame(step);
  };

  // Zoom controls
  const handleZoom = (delta: number) => {
    if (!cameraRef.current) return;
    const newZ = cameraRef.current.position.z + delta;
    if (newZ >= 2.0 && newZ <= 5.0) {
      cameraRef.current.position.z = newZ;
    }
  };

  // Reset view
  const handleResetCamera = () => {
    if (!cameraRef.current || !controlsRef.current || !garmentGroupRef.current) return;
    cameraRef.current.position.set(0, 0.8, 3.8);
    controlsRef.current.target.set(0, 0, 0);
    snapToAngle(0);
  };

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative w-full h-[540px] rounded-2xl bg-luxury-ivory border border-atelier-border overflow-hidden select-none shadow-xs",
        className
      )}
    >
      {/* Three.js HTML5 Canvas */}
      <canvas ref={canvasRef} className="w-full h-full cursor-grab active:cursor-grabbing block" />

      {/* Top Left Angle & Degree Tag */}
      <div className="absolute top-4 left-4 flex items-center gap-2">
        <div className="rounded-full bg-luxury-card/90 border border-atelier-border px-3 py-1 text-[11px] font-semibold text-luxury-espresso backdrop-blur-md shadow-xs flex items-center gap-1.5">
          <Compass className="h-3 w-3 text-luxury-burgundy" />
          <span>{currentDegree}° Orbit</span>
        </div>
        <div className="rounded-full bg-luxury-card/90 border border-atelier-border px-3 py-1 text-[11px] font-mono text-luxury-cocoa backdrop-blur-md">
          {fabricName} · {gsm || (category.toLowerCase().includes("coat") ? 340 : 185)} GSM
        </div>
      </div>

      {/* Top Right Tool Bar */}
      <div className="absolute top-4 right-4 flex items-center gap-1.5">
        {/* Wireframe / Seamlines toggle */}
        <button
          type="button"
          onClick={() => setIsWireframe((v) => !v)}
          title="Toggle Technical Wireframe"
          className={cn(
            "p-2 rounded-xl text-xs font-semibold backdrop-blur-md transition-all shadow-xs border",
            isWireframe
              ? "bg-luxury-burgundy text-white border-luxury-burgundy"
              : "bg-luxury-card/90 border-atelier-border text-luxury-espresso hover:border-luxury-burgundy/40"
          )}
        >
          <Layers className="h-3.5 w-3.5" />
        </button>

        {/* Auto Rotate Toggle */}
        <button
          type="button"
          onClick={() => setIsAutoRotating((v) => !v)}
          title="Toggle Turntable Rotation"
          className={cn(
            "px-3 py-1.5 rounded-xl text-xs font-semibold backdrop-blur-md transition-all shadow-xs border flex items-center gap-1.5",
            isAutoRotating
              ? "bg-luxury-burgundy text-white border-luxury-burgundy"
              : "bg-luxury-card/90 border-atelier-border text-luxury-espresso hover:border-luxury-burgundy/40"
          )}
        >
          <RotateCw className={cn("h-3.5 w-3.5", isAutoRotating && "animate-spin")} />
          <span className="text-[11px]">{isAutoRotating ? "Rotating" : "Auto-Spin"}</span>
        </button>

        {/* Reset Camera */}
        <button
          type="button"
          onClick={handleResetCamera}
          title="Reset Camera View"
          className="p-2 rounded-xl bg-luxury-card/90 border border-atelier-border text-luxury-espresso hover:border-luxury-burgundy/40 backdrop-blur-md shadow-xs"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Bottom Floating Orbital Compass Dial */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5 p-1.5 rounded-2xl bg-luxury-card/95 border border-atelier-border shadow-atelier backdrop-blur-md">
        {[
          { deg: 0, label: "0° Front" },
          { deg: 90, label: "90° Profile" },
          { deg: 180, label: "180° Rear" },
          { deg: 270, label: "270° Reverse" },
        ].map((item) => {
          const isActive = activeAngleTab === item.deg;
          return (
            <button
              key={item.deg}
              type="button"
              onClick={() => snapToAngle(item.deg)}
              className={cn(
                "px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all text-center",
                isActive
                  ? "bg-luxury-burgundy text-white font-semibold shadow-xs"
                  : "text-luxury-espresso hover:bg-luxury-sidebar/50"
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Bottom Right Zoom Buttons */}
      <div className="absolute bottom-4 right-4 flex flex-col gap-1">
        <button
          type="button"
          onClick={() => handleZoom(-0.4)}
          title="Zoom In"
          className="p-2 rounded-lg bg-luxury-card/90 border border-atelier-border text-luxury-espresso hover:border-luxury-burgundy/40 backdrop-blur-md shadow-xs"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => handleZoom(0.4)}
          title="Zoom Out"
          className="p-2 rounded-lg bg-luxury-card/90 border border-atelier-border text-luxury-espresso hover:border-luxury-burgundy/40 backdrop-blur-md shadow-xs"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Hint Badge */}
      <div className="absolute bottom-4 left-4 text-[10px] text-luxury-cocoa font-mono pointer-events-none hidden sm:block">
        Click & drag to orbit in 3D · Scroll to zoom
      </div>
    </div>
  );
};
