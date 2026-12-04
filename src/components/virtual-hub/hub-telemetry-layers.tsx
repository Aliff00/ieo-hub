"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import {
  GROUND_FLOOR_ROOMS,
  LEVEL_1_ROOMS,
} from "@/components/virtual-hub/hub-data";
import {
  CCTV_CAMERAS,
  computeRoomEnergyKw,
  computeSolarTelemetry,
  getDroneWaypoints,
  type CctvCameraSpec,
  type DroneMissionMode,
  type RoomBasState,
  type WeatherCondition,
} from "@/lib/hub-telemetry";

export type TelemetryFloorMode = "all" | "ground" | "level1";

function CctvCameraPin({
  cam,
  worldY,
  isSelected,
  isStormWatch,
  onSelect,
}: {
  cam: CctvCameraSpec;
  worldY: number;
  isSelected: boolean;
  isStormWatch: boolean;
  onSelect: (cam: CctvCameraSpec | null) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const showCone = isSelected || hovered;
  const activeColor = isStormWatch
    ? "#f59e0b"
    : isSelected || hovered
    ? "#38bdf8"
    : cam.scope === "indoor"
    ? "#22d3ee"
    : "#10b981";

  return (
    <group
      position={[cam.position[0], worldY, cam.position[2]]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(isSelected ? null : cam);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = "auto";
      }}
    >
      {/* Camera housing */}
      <group rotation={[0, cam.yaw, 0]}>
        <mesh>
          <boxGeometry args={[0.38, 0.22, 0.24]} />
          <meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.35} />
        </mesh>
        {/* Status LED / Lens Ring */}
        <mesh position={[0.2, 0, 0]}>
          <sphereGeometry args={[0.09, 10, 10]} />
          <meshStandardMaterial
            color={activeColor}
            emissive={activeColor}
            emissiveIntensity={isStormWatch ? 1.5 : 1.1}
          />
        </mesh>

        {/* FOV Cone (only on hover/select) */}
        {showCone && (
          <mesh
            position={[cam.fovRange / 2, -0.55, 0]}
            rotation={[0, 0, Math.PI / 2 + 0.12]}
          >
            <coneGeometry args={[cam.fovRange * 0.34, cam.fovRange, 18, 1, true]} />
            <meshBasicMaterial
              color={activeColor}
              transparent
              opacity={isSelected ? 0.24 : 0.16}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        )}
      </group>

      {/* Single floating label only for hovered or selected camera */}
      {(hovered || isSelected) && (
        <Html
          position={[0, 0.65, 0]}
          center
          distanceFactor={34}
          zIndexRange={[15, 0]}
          style={{ pointerEvents: "none" }}
        >
          <div className="whitespace-nowrap rounded-full border border-cyan-400/60 bg-slate-950/90 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-100 shadow-lg backdrop-blur-md">
            {cam.code} · {cam.label}
          </div>
        </Html>
      )}
    </group>
  );
}

export function HikCentralCctvLayer({
  visible,
  fullSite,
  floorMode,
  level1BaseY,
  selectedCameraId,
  onSelectCamera,
  weather,
}: {
  visible: boolean;
  fullSite: boolean;
  floorMode: TelemetryFloorMode;
  level1BaseY: number;
  selectedCameraId: string | null;
  onSelectCamera: (cam: CctvCameraSpec | null) => void;
  weather: WeatherCondition;
}) {
  const cameras = useMemo(() => {
    if (!visible) return [];
    return CCTV_CAMERAS.filter((cam) => {
      if (fullSite) return cam.floor === "exterior";
      if (cam.floor === "exterior") return false;
      if (floorMode === "ground") return cam.floor === "ground";
      if (floorMode === "level1") return cam.floor === "level1";
      return true;
    });
  }, [visible, fullSite, floorMode]);

  if (!visible || cameras.length === 0) return null;

  return (
    <group>
      {cameras.map((cam) => {
        const worldY =
          cam.floor === "level1" ? level1BaseY + cam.position[1] : cam.position[1];
        const isStormWatch = weather === "storm" && cam.scope === "outdoor";
        return (
          <CctvCameraPin
            key={cam.id}
            cam={cam}
            worldY={worldY}
            isSelected={selectedCameraId === cam.id}
            isStormWatch={isStormWatch}
            onSelect={onSelectCamera}
          />
        );
      })}
    </group>
  );
}

export function AquilaEnergyOverlay({
  visible,
  showRooftopSolar,
  fullSite,
  floorMode,
  level1BaseY,
  roomBasMap,
  visitorCount,
  weather,
}: {
  visible: boolean;
  showRooftopSolar?: boolean;
  fullSite: boolean;
  floorMode: TelemetryFloorMode;
  level1BaseY: number;
  roomBasMap: Record<string, RoomBasState>;
  visitorCount: number;
  weather: WeatherCondition;
}) {
  const solar = useMemo(() => computeSolarTelemetry(weather), [weather]);

  if (fullSite) {
    if (!visible && !showRooftopSolar) return null;
    const panelGlow =
      weather === "clear" ? 0.55 : weather === "overcast" ? 0.25 : 0.08;
    const panelCols = Array.from({ length: 14 }, (_, i) => -30 + i * 4.6);
    const panelRows = [-3.6, 0, 3.6];

    return (
      <group position={[0, 8.28, 0]}>
        {/* Rooftop PV Mounting Frame */}
        <mesh position={[0, 0.04, 0]}>
          <boxGeometry args={[66, 0.08, 10.6]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        {panelRows.map((rz, rIdx) =>
          panelCols.map((cx, cIdx) => (
            <mesh
              key={`pv-${rIdx}-${cIdx}`}
              position={[cx, 0.24, rz]}
              rotation={[-0.22, 0, 0]}
            >
              <boxGeometry args={[3.9, 0.06, 2.7]} />
              <meshStandardMaterial
                color="#1d4ed8"
                emissive={solar.solarKw > 20 ? "#38bdf8" : "#1e3a8a"}
                emissiveIntensity={panelGlow}
                metalness={0.55}
                roughness={0.2}
              />
            </mesh>
          ))
        )}
      </group>
    );
  }

  if (!visible) return null;

  const floors: { rooms: typeof GROUND_FLOOR_ROOMS; baseY: number }[] = [];
  if (floorMode === "ground" || floorMode === "all") {
    floors.push({ rooms: GROUND_FLOOR_ROOMS, baseY: 0 });
  }
  if (floorMode === "level1" || floorMode === "all") {
    floors.push({ rooms: LEVEL_1_ROOMS, baseY: level1BaseY });
  }

  return (
    <group>
      {floors.map(({ rooms, baseY }) =>
        rooms.map((room) => {
          const bas = roomBasMap[room.id];
          if (!bas) return null;
          const { isWaste, heatColor } = computeRoomEnergyKw(
            room,
            bas,
            visitorCount
          );
          const [rx, rz] = room.position;
          const [rw, rd] = room.size;

          return (
            <group
              key={`energy-${room.id}`}
              position={[rx, baseY + 0.14, rz]}
            >
              <mesh>
                <boxGeometry args={[Math.max(0.5, rw - 0.25), 0.03, Math.max(0.5, rd - 0.25)]} />
                <meshBasicMaterial
                  color={heatColor}
                  transparent
                  opacity={isWaste ? 0.34 : 0.2}
                  depthWrite={false}
                />
              </mesh>
              {isWaste && (
                <lineSegments position={[0, 0.05, 0]}>
                  <edgesGeometry
                    args={[
                      new THREE.BoxGeometry(
                        Math.max(0.5, rw - 0.25),
                        0.08,
                        Math.max(0.5, rd - 0.25)
                      ),
                    ]}
                  />
                  <lineBasicMaterial color="#f87171" />
                </lineSegments>
              )}
            </group>
          );
        })
      )}
    </group>
  );
}

const NEST_ANCHOR: [number, number, number] = [0, 0, 22.8];

export function DroneInABoxLayer({
  visible,
  fullSite,
  weather,
  mission,
  deployed = false,
  playbackSpeed = 1,
}: {
  visible: boolean;
  fullSite: boolean;
  weather: WeatherCondition;
  mission: DroneMissionMode;
  deployed?: boolean;
  playbackSpeed?: number;
}) {
  const [nestHovered, setNestHovered] = useState(false);
  const mastRef = useRef<THREE.Mesh>(null);
  const nestHeadRef = useRef<THREE.Group>(null);
  const lidLeftRef = useRef<THREE.Mesh>(null);
  const lidRightRef = useRef<THREE.Mesh>(null);
  const rfDomeRef = useRef<THREE.Mesh>(null);
  const droneRef = useRef<THREE.Group>(null);
  const rotorRefs = useRef<(THREE.Mesh | null)[]>([]);

  const initialAirborne = deployed && weather !== "storm";
  const mastHeightRef = useRef(initialAirborne ? 5.4 : 1.4);
  const dronePosRef = useRef<THREE.Vector3>(
    new THREE.Vector3(
      NEST_ANCHOR[0],
      NEST_ANCHOR[1] + (initialAirborne ? 5.95 : 1.95),
      NEST_ANCHOR[2]
    )
  );
  const wpIdxRef = useRef(0);

  const waypoints = useMemo(() => getDroneWaypoints(mission), [mission]);

  useEffect(() => {
    wpIdxRef.current = 0;
  }, [mission]);

  useFrame((_, delta) => {
    if (!visible || !fullSite || playbackSpeed === 0) return;
    const dt = Math.min(delta, 0.05) * playbackSpeed;
    const isAirborne = deployed && weather !== "storm";

    // Animate telescoping pole mast height (elevates to 5.4m above park trees when deployed)
    const targetMast = isAirborne ? 5.4 : 1.4;
    mastHeightRef.current += (targetMast - mastHeightRef.current) * Math.min(1, dt * 2.8);
    const h = mastHeightRef.current;

    if (mastRef.current) {
      mastRef.current.scale.set(1, h, 1);
      mastRef.current.position.y = h / 2;
    }
    if (nestHeadRef.current) {
      nestHeadRef.current.position.y = h + 0.35;
    }

    // Open/close weatherproof AC box lids
    const lidAngle = isAirborne ? 1.35 : 0.05;
    if (lidLeftRef.current) {
      lidLeftRef.current.rotation.z +=
        (lidAngle - lidLeftRef.current.rotation.z) * Math.min(1, dt * 4);
    }
    if (lidRightRef.current) {
      lidRightRef.current.rotation.z +=
        (-lidAngle - lidRightRef.current.rotation.z) * Math.min(1, dt * 4);
    }

    if (rfDomeRef.current) {
      rfDomeRef.current.visible = isAirborne && h > 3.2;
    }

    // Autonomous drone patrol vs return-to-dock
    const dockTarget = new THREE.Vector3(
      NEST_ANCHOR[0],
      NEST_ANCHOR[1] + h + 0.55,
      NEST_ANCHOR[2]
    );

    if (!isAirborne) {
      const toDock = dockTarget.clone().sub(dronePosRef.current);
      const d = toDock.length();
      if (d > 0.15) {
        toDock.normalize();
        dronePosRef.current.addScaledVector(toDock, Math.min(d, 14 * dt));
      } else {
        dronePosRef.current.copy(dockTarget);
      }
    } else {
      const wp = waypoints[wpIdxRef.current % waypoints.length];
      const target = new THREE.Vector3(wp[0], wp[1], wp[2]);
      const dir = target.clone().sub(dronePosRef.current);
      const dist = dir.length();
      if (dist < 0.8) {
        wpIdxRef.current = (wpIdxRef.current + 1) % waypoints.length;
      } else {
        dir.normalize();
        dronePosRef.current.addScaledVector(dir, Math.min(dist, 9.5 * dt));
        if (droneRef.current) {
          droneRef.current.rotation.y = Math.atan2(dir.x, dir.z);
        }
      }
    }

    if (droneRef.current) {
      droneRef.current.position.copy(dronePosRef.current);
    }

    const spinRate =
      !isAirborne && dronePosRef.current.distanceTo(dockTarget) < 0.4 ? 0 : 22;
    rotorRefs.current.forEach((r) => {
      if (r) r.rotation.y += spinRate * dt;
    });
  });

  if (!visible || !fullSite) return null;

  const isStorm = weather === "storm";
  const isAirborne = deployed && !isStorm;

  return (
    <group>
      {/* Elevated AC Pole Nest Anchor in South-Center Park Area */}
      <group
        position={NEST_ANCHOR}
        onPointerOver={(e) => {
          e.stopPropagation();
          setNestHovered(true);
        }}
        onPointerOut={() => setNestHovered(false)}
      >
        {/* Architectural Park Plinth */}
        <mesh position={[0, 0.08, 0]}>
          <boxGeometry args={[2.2, 0.16, 2.2]} />
          <meshStandardMaterial color="#1e293b" roughness={0.6} />
        </mesh>
        {/* Mounting base collar */}
        <mesh position={[0, 0.2, 0]}>
          <cylinderGeometry args={[0.65, 0.78, 0.16, 16]} />
          <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.35} />
        </mesh>

        {/* Extendable Telescoping Mast (unit height scaled by ref) */}
        <mesh ref={mastRef} position={[0, 1.4, 0]}>
          <cylinderGeometry args={[0.16, 0.22, 1, 16]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.75} roughness={0.25} />
        </mesh>

        {/* AC Weather-Protected Dock Head */}
        <group ref={nestHeadRef} position={[0, 1.75, 0]}>
          <mesh>
            <boxGeometry args={[1.65, 0.68, 1.65]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.35} roughness={0.4} />
          </mesh>
          {/* AC louver unit side */}
          <mesh position={[0.85, 0, 0]}>
            <boxGeometry args={[0.14, 0.45, 0.95]} />
            <meshStandardMaterial color="#334155" />
          </mesh>
          {/* Status beacon */}
          <mesh position={[0, -0.36, 0.72]}>
            <sphereGeometry args={[0.09, 10, 10]} />
            <meshStandardMaterial
              color={isStorm ? "#f59e0b" : isAirborne ? "#10b981" : "#38bdf8"}
              emissive={isStorm ? "#f59e0b" : isAirborne ? "#10b981" : "#38bdf8"}
              emissiveIntensity={1.2}
            />
          </mesh>
          {/* Retractable Lids */}
          <mesh ref={lidLeftRef} position={[-0.78, 0.36, 0]}>
            <boxGeometry args={[0.82, 0.06, 1.55]} />
            <meshStandardMaterial color="#475569" />
          </mesh>
          <mesh ref={lidRightRef} position={[0.78, 0.36, 0]}>
            <boxGeometry args={[0.82, 0.06, 1.55]} />
            <meshStandardMaterial color="#475569" />
          </mesh>
          {/* Wireless Connectivity Hemisphere when elevated */}
          <mesh ref={rfDomeRef} position={[0, 0.3, 0]}>
            <sphereGeometry args={[4.6, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshBasicMaterial
              color="#38bdf8"
              transparent
              opacity={0.07}
              wireframe
              depthWrite={false}
            />
          </mesh>

          {(nestHovered || isStorm) && (
            <Html
              position={[0, 1.05, 0]}
              center
              distanceFactor={32}
              zIndexRange={[14, 0]}
              style={{ pointerEvents: "none" }}
            >
              <div
                className={`whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[10px] font-semibold shadow-lg backdrop-blur-md ${
                  isStorm
                    ? "border-amber-400/70 bg-amber-950/95 text-amber-100"
                    : "border-emerald-400/60 bg-slate-950/90 text-emerald-100"
                }`}
              >
                {isStorm
                  ? "Drone Nest · Storm Interlock (19 CCTVs Active)"
                  : isAirborne
                  ? "Drone Nest · Patrol Airborne"
                  : "Drone Nest · Docked (Park)"}
              </div>
            </Html>
          )}
        </group>
      </group>

      {/* Autonomous Quadcopter Unit */}
      <group
        ref={droneRef}
        position={[NEST_ANCHOR[0], NEST_ANCHOR[1] + 1.95, NEST_ANCHOR[2]]}
      >
        {/* Central Carbon Body */}
        <mesh>
          <boxGeometry args={[0.62, 0.24, 0.78]} />
          <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.3} />
        </mesh>
        {/* Top Beacon */}
        <mesh position={[0, 0.16, 0]}>
          <sphereGeometry args={[0.09, 10, 10]} />
          <meshStandardMaterial
            color={mission === "solar" ? "#f59e0b" : "#38bdf8"}
            emissive={mission === "solar" ? "#f59e0b" : "#38bdf8"}
            emissiveIntensity={1.4}
          />
        </mesh>
        {/* 4 X-Frame Arms & Spinning Rotors */}
        {[
          [-0.48, 0.48],
          [0.48, 0.48],
          [-0.48, -0.48],
          [0.48, -0.48],
        ].map(([ax, az], idx) => (
          <group key={`arm-${idx}`} position={[ax, 0.06, az]}>
            <mesh position={[-ax * 0.45, -0.02, -az * 0.45]}>
              <boxGeometry args={[0.1, 0.06, 0.7]} />
              <meshStandardMaterial color="#334155" />
            </mesh>
            <mesh
              ref={(el) => {
                rotorRefs.current[idx] = el;
              }}
              position={[0, 0.06, 0]}
            >
              <boxGeometry args={[0.56, 0.02, 0.08]} />
              <meshStandardMaterial color="#cbd5e1" />
            </mesh>
          </group>
        ))}

        {/* Downward Scan Cone while airborne */}
        {isAirborne && (
          <mesh position={[0, -3.4, 0]}>
            <coneGeometry args={[2.2, 6.6, 16, 1, true]} />
            <meshBasicMaterial
              color={mission === "solar" ? "#f59e0b" : "#22d3ee"}
              transparent
              opacity={0.14}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        )}
      </group>
    </group>
  );
}
