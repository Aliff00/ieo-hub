"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import type { DemoLayoutPreset } from "@/components/virtual-hub/hub-data";
import {
  buildGroundFloorNavGrid,
  type GroundNavGrid,
} from "@/lib/hub-navgrid";
import type { PlaybackSpeed } from "@/lib/hub-simulation";
import type { VendorNpcState, WargameIncident } from "@/lib/hub-wargame";

function VendorNpcWalker({
  vendor,
  index,
  navGrid,
  playbackSpeed,
}: {
  vendor: VendorNpcState;
  index: number;
  navGrid: GroundNavGrid;
  playbackSpeed: PlaybackSpeed;
}) {
  const [hovered, setHovered] = useState(false);
  const groupRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Mesh>(null);
  const rightLegRef = useRef<THREE.Mesh>(null);
  const leftArmRef = useRef<THREE.Mesh>(null);
  const rightArmRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  const posRef = useRef<[number, number]>(vendor.startPos);
  const pathRef = useRef<[number, number][]>([]);
  const pathIdxRef = useRef(0);
  const wpIdxRef = useRef(0);
  const pauseRef = useRef(index * 0.6);
  const strideRef = useRef(index * 1.1);

  useEffect(() => {
    posRef.current = vendor.startPos;
    wpIdxRef.current = 1 % Math.max(1, vendor.patrolPoints.length);
    const goal = vendor.patrolPoints[wpIdxRef.current] ?? vendor.startPos;
    pathRef.current = navGrid.findPath(vendor.startPos, goal);
    pathIdxRef.current = 0;
  }, [navGrid, vendor.startPos, vendor.patrolPoints]);

  useFrame(({ clock }, delta) => {
    if (ringRef.current) {
      const s = 1 + Math.sin(clock.getElapsedTime() * 3.5) * 0.08;
      ringRef.current.scale.set(s, s, 1);
    }
    if (!groupRef.current || playbackSpeed === 0) return;
    const dt = Math.min(delta, 0.05) * playbackSpeed;

    if (pauseRef.current > 0) {
      pauseRef.current -= dt;
      if (leftLegRef.current && rightLegRef.current) {
        leftLegRef.current.rotation.x *= 0.85;
        rightLegRef.current.rotation.x *= 0.85;
      }
      if (leftArmRef.current && rightArmRef.current) {
        leftArmRef.current.rotation.x *= 0.85;
        rightArmRef.current.rotation.x *= 0.85;
      }
      return;
    }

    const path = pathRef.current;
    if (pathIdxRef.current >= path.length) {
      pauseRef.current = 1.6 + index * 0.4;
      const pts = vendor.patrolPoints;
      wpIdxRef.current = (wpIdxRef.current + 1) % Math.max(1, pts.length);
      const goal = pts[wpIdxRef.current] ?? vendor.startPos;
      pathRef.current = navGrid.findPath(posRef.current, goal);
      pathIdxRef.current = 0;
      return;
    }

    const [tx, tz] = path[pathIdxRef.current];
    const [cx, cz] = posRef.current;
    const dx = tx - cx;
    const dz = tz - cz;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.25) {
      pathIdxRef.current += 1;
      return;
    }

    const speed = 1.45;
    const move = Math.min(dist, speed * dt);
    const nx = cx + (dx / dist) * move;
    const nz = cz + (dz / dist) * move;
    posRef.current = [nx, nz];
    groupRef.current.position.set(nx, 0, nz);
    groupRef.current.rotation.y = Math.atan2(dx, dz);

    strideRef.current += dt * 7.2;
    const swing = Math.sin(strideRef.current) * 0.42;
    if (leftLegRef.current && rightLegRef.current) {
      leftLegRef.current.rotation.x = swing;
      rightLegRef.current.rotation.x = -swing;
    }
    if (leftArmRef.current && rightArmRef.current) {
      leftArmRef.current.rotation.x = -swing * 0.65;
      rightArmRef.current.rotation.x = swing * 0.65;
    }
  });

  const hasAlert = !vendor.permitLogged || vendor.nearRestricted;
  const ringColor = hasAlert ? "#ef4444" : vendor.color;

  return (
    <group
      ref={groupRef}
      position={[vendor.startPos[0], 0, vendor.startPos[1]]}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
    >
      {/* Vendor Floor Ring */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
        <ringGeometry args={[0.42, 0.56, 24]} />
        <meshBasicMaterial color={ringColor} side={THREE.DoubleSide} />
      </mesh>

      {/* Uniform / Hi-Vis Torso */}
      <mesh position={[0, 1.0, 0]}>
        <boxGeometry args={[0.38, 0.56, 0.22]} />
        <meshStandardMaterial color={vendor.color} />
      </mesh>
      {/* Head + Cap / Helmet */}
      <mesh position={[0, 1.46, 0]}>
        <sphereGeometry args={[0.16, 12, 12]} />
        <meshStandardMaterial color="#e2b49a" />
      </mesh>
      <mesh position={[0, 1.56, 0]}>
        <cylinderGeometry args={[0.17, 0.18, 0.08, 12]} />
        <meshStandardMaterial color={hasAlert ? "#ef4444" : "#0f172a"} />
      </mesh>
      {/* Legs */}
      <mesh ref={leftLegRef} position={[-0.09, 0.42, 0]}>
        <boxGeometry args={[0.13, 0.62, 0.14]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh ref={rightLegRef} position={[0.09, 0.42, 0]}>
        <boxGeometry args={[0.13, 0.62, 0.14]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      {/* Arms */}
      <mesh ref={leftArmRef} position={[-0.25, 1.0, 0]}>
        <boxGeometry args={[0.1, 0.46, 0.12]} />
        <meshStandardMaterial color={vendor.color} />
      </mesh>
      <mesh ref={rightArmRef} position={[0.25, 1.0, 0]}>
        <boxGeometry args={[0.1, 0.46, 0.12]} />
        <meshStandardMaterial color={vendor.color} />
      </mesh>

      {(hovered || hasAlert) && (
        <Html
          position={[0, 2.05, 0]}
          center
          distanceFactor={30}
          zIndexRange={[12, 0]}
          style={{ pointerEvents: "none" }}
        >
          <div
            className={`whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[10px] font-semibold shadow-lg backdrop-blur-md ${
              hasAlert
                ? "border-red-400 bg-red-950/95 text-red-100"
                : "border-slate-500/80 bg-slate-950/90 text-slate-100"
            }`}
          >
            {hasAlert ? "⚠ " : ""}
            {vendor.roleLabel}
            {!vendor.permitLogged ? " (No Permit)" : vendor.nearRestricted ? " (Restricted)" : ""}
          </div>
        </Html>
      )}
    </group>
  );
}

export function WargameVendorCrowd({
  active,
  demoLayout,
  vendors,
  playbackSpeed,
  activeIncidents,
}: {
  active: boolean;
  demoLayout: DemoLayoutPreset;
  vendors: VendorNpcState[];
  playbackSpeed: PlaybackSpeed;
  activeIncidents: WargameIncident[];
}) {
  const navGrid = useMemo(
    () => buildGroundFloorNavGrid(demoLayout),
    [demoLayout]
  );

  if (!active) return null;

  const bidetFault = activeIncidents.some(
    (i) => i.type === "bidet_jam" && !i.resolved
  );
  const avFault = activeIncidents.some(
    (i) => i.type === "av_late" && !i.resolved
  );

  return (
    <group>
      {vendors.map((v, idx) => (
        <VendorNpcWalker
          key={`${demoLayout}-${v.id}`}
          vendor={v}
          index={idx}
          navGrid={navGrid}
          playbackSpeed={playbackSpeed}
        />
      ))}

      {/* Live 3D Fault Beacons on Ground Floor */}
      {bidetFault && (
        <group position={[21.9, 1.8, 3.25]}>
          <mesh>
            <sphereGeometry args={[0.32, 12, 12]} />
            <meshStandardMaterial
              color="#ef4444"
              emissive="#ef4444"
              emissiveIntensity={1.5}
            />
          </mesh>
          <Html position={[0, 0.7, 0]} center distanceFactor={30} style={{ pointerEvents: "none" }}>
            <div className="whitespace-nowrap rounded-full border border-red-400 bg-red-950/95 px-2.5 py-0.5 text-[10px] font-semibold text-red-100 shadow-lg">
              ⚠ Bidet Jam · Restroom Locked
            </div>
          </Html>
        </group>
      )}

      {avFault && (
        <group position={[27.2, 2.2, 5.2]}>
          <mesh>
            <sphereGeometry args={[0.32, 12, 12]} />
            <meshStandardMaterial
              color="#f59e0b"
              emissive="#f59e0b"
              emissiveIntensity={1.5}
            />
          </mesh>
          <Html position={[0, 0.7, 0]} center distanceFactor={30} style={{ pointerEvents: "none" }}>
            <div className="whitespace-nowrap rounded-full border border-amber-400 bg-amber-950/95 px-2.5 py-0.5 text-[10px] font-semibold text-amber-100 shadow-lg">
              ⚠ LED Sync Fault · AV Late
            </div>
          </Html>
        </group>
      )}
    </group>
  );
}

const SHUTTLE_LOOP_POINTS: [number, number][] = [
  [26.3, 27.5], // Boom Gate IN
  [26.3, 14.5], // Front Driveway join
  [14.0, 14.5], // VIP Canopy Drop-off
  [-52.0, 14.5], // SW corner
  [-11.0, -56.0], // NW corner (hugging Diagonal West road)
  [36.5, -56.0], // NE corner
  [36.5, 14.5], // SE corner
  [22.6, 14.5], // Align Boom Gate OUT
  [22.6, 27.5], // Exit Boom Gate OUT
];

export function FullSiteShuttleLoop({
  active,
  fullSite,
  playbackSpeed,
}: {
  active: boolean;
  fullSite: boolean;
  playbackSpeed: PlaybackSpeed;
}) {
  const vanRef = useRef<THREE.Group>(null);
  const posRef = useRef<[number, number]>(SHUTTLE_LOOP_POINTS[0]);
  const wpIdxRef = useRef(1);
  const dwellRef = useRef(0);

  useFrame((_, delta) => {
    if (!active || !fullSite || !vanRef.current || playbackSpeed === 0) return;
    const dt = Math.min(delta, 0.05) * playbackSpeed;

    if (dwellRef.current > 0) {
      dwellRef.current -= dt;
      return;
    }

    const [tx, tz] = SHUTTLE_LOOP_POINTS[wpIdxRef.current];
    const [cx, cz] = posRef.current;
    const dx = tx - cx;
    const dz = tz - cz;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.6) {
      if (wpIdxRef.current === 2) {
        dwellRef.current = 2.2; // VIP drop-off stop
      }
      wpIdxRef.current = (wpIdxRef.current + 1) % SHUTTLE_LOOP_POINTS.length;
      return;
    }

    const speed = 10.5;
    const move = Math.min(dist, speed * dt);
    const nx = cx + (dx / dist) * move;
    const nz = cz + (dz / dist) * move;
    posRef.current = [nx, nz];
    vanRef.current.position.set(nx, 0, nz);
    vanRef.current.rotation.y = Math.atan2(dx, dz);
  });

  if (!active || !fullSite) return null;

  return (
    <group ref={vanRef} position={[26.3, 0, 27.5]}>
      {/* Shuttle Van Chassis */}
      <mesh position={[0, 1.05, 0]}>
        <boxGeometry args={[2.1, 1.75, 4.8]} />
        <meshStandardMaterial color="#f8fafc" metalness={0.25} roughness={0.35} />
      </mesh>
      {/* Accent Stripe */}
      <mesh position={[0, 0.85, 0]}>
        <boxGeometry args={[2.14, 0.25, 4.6]} />
        <meshStandardMaterial color="#4f46e5" />
      </mesh>
      {/* Windshield */}
      <mesh position={[0, 1.35, 2.42]}>
        <boxGeometry args={[1.85, 0.72, 0.06]} />
        <meshStandardMaterial color="#0f172a" roughness={0.1} metalness={0.4} />
      </mesh>
      {/* Headlights */}
      {[-0.68, 0.68].map((hx, i) => (
        <mesh key={`hl-${i}`} position={[hx, 0.52, 2.42]}>
          <boxGeometry args={[0.32, 0.16, 0.04]} />
          <meshStandardMaterial color="#fef08a" emissive="#fef08a" emissiveIntensity={1.2} />
        </mesh>
      ))}
      {/* Roof Beacon */}
      <mesh position={[0, 2.02, 1.2]}>
        <cylinderGeometry args={[0.14, 0.16, 0.14, 12]} />
        <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={1.3} />
      </mesh>
      {/* Wheels */}
      {[
        [-1.02, 1.45],
        [1.02, 1.45],
        [-1.02, -1.45],
        [1.02, -1.45],
      ].map(([wx, wz], i) => (
        <mesh key={`wheel-${i}`} position={[wx, 0.36, wz]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.36, 0.36, 0.24, 14]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
      ))}
    </group>
  );
}
