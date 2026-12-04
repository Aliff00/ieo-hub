"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import {
  AI_STAFF_ROSTER,
  DEMO_ROBOT_ROSTER,
  GROUND_FLOOR_ROOMS,
  LEVEL_1_ROOMS,
  ZONE_COLORS,
  type AIStaffMember,
  type DemoLayoutPreset,
  type HubRoom,
  type RoomDoorway,
  type WallSide,
} from "./hub-data";
import {
  applyModularRoomConfig,
  buildGroundFloorNavGrid,
  buildLevel1NavGrid,
  type GroundNavGrid,
  type Level1NavGrid,
} from "@/lib/hub-navgrid";
import {
  AquilaEnergyOverlay,
  DroneInABoxLayer,
  HikCentralCctvLayer,
} from "./hub-telemetry-layers";
import type {
  CctvCameraSpec,
  DroneMissionMode,
  RoomBasState,
  TelemetryLayersState,
  WeatherCondition,
} from "@/lib/hub-telemetry";
import type { AgentLiveState, PlaybackSpeed } from "@/lib/hub-simulation";
import {
  FullSiteShuttleLoop,
  WargameVendorCrowd,
} from "./hub-wargame-actors";
import type { VendorNpcState, WargameIncident } from "@/lib/hub-wargame";
import { CommandCenterVideoWall } from "./command-center-wall";

export type FloorViewMode = "all" | "ground" | "level1";
export type NavMode = "pan" | "orbit";

interface HubSceneProps {
  floorMode: FloorViewMode;
  fullSite: boolean;
  demoLayout: DemoLayoutPreset;
  visitorCount: number;
  cameraResetKey: number;
  navMode: NavMode;
  isTopDown: boolean;
  onExitTopDown: () => void;
  onExitFullSite: () => void;
  selectedRoom: HubRoom | null;
  onSelectRoom: (room: HubRoom) => void;
  selectedStaff: AIStaffMember | null;
  onSelectStaff: (staff: AIStaffMember) => void;
  activeZoneFilter: string | null;
  telemetryLayers: TelemetryLayersState;
  weather: WeatherCondition;
  droneMission: DroneMissionMode;
  droneDeployed: boolean;
  roomBasMap: Record<string, RoomBasState>;
  selectedCamera: CctvCameraSpec | null;
  onSelectCamera: (cam: CctvCameraSpec | null) => void;
  playbackSpeed: PlaybackSpeed;
  agentLiveMap: Record<string, AgentLiveState>;
  wargameActive: boolean;
  shuttleLoopEnabled: boolean;
  vendorNpcs: VendorNpcState[];
  wargameIncidents: WargameIncident[];
  commandSeatActive: boolean;
  onToggleTelemetryLayer: (key: keyof TelemetryLayersState) => void;
  onChangeWeather: (w: WeatherCondition) => void;
  onChangeDroneMission: (m: DroneMissionMode) => void;
  onToggleDroneDeploy: () => void;
  onCutAllEnergyWaste: () => void;
  onOpenFullSite: () => void;
  onExitCommandSeat: () => void;
}

const EXPLODED_LEVEL_1_Y = 4.2;
const WALL_HEIGHT_GF = 3.6;
const WALL_HEIGHT_L1 = 3.6;

function OfficeChair({
  position,
  rotationY = 0,
  color = "#475569",
  baseStyle = "5-wheel",
}: {
  position: [number, number, number];
  rotationY?: number;
  color?: string;
  baseStyle?: "4-wheel" | "5-wheel";
}) {
  const legCount = baseStyle === "4-wheel" ? 4 : 5;
  const legAngles = Array.from({ length: legCount }, (_, idx) =>
    baseStyle === "4-wheel"
      ? Math.PI / 4 + (idx * Math.PI) / 2
      : (idx * Math.PI * 2) / 5
  );
  const legRadius = 0.21;

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Multi-leg caster base (4-wheel or 5-wheel) */}
      {legAngles.map((angle, idx) => (
        <group key={idx} rotation={[0, angle, 0]}>
          {/* Leg spoke */}
          <mesh position={[0, 0.065, legRadius / 2]} rotation={[0.14, 0, 0]}>
            <boxGeometry args={[0.032, 0.028, legRadius]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          {/* Caster wheel */}
          <mesh position={[0, 0.025, legRadius]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.025, 0.025, 0.028, 10]} />
            <meshStandardMaterial color="#020617" />
          </mesh>
        </group>
      ))}
      {/* Center Gas-Lift Stem */}
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.032, 0.032, 0.32, 8]} />
        <meshStandardMaterial color="#1e293b" />
      </mesh>
      {/* Seat Cushion */}
      <mesh position={[0, 0.4, 0]}>
        <boxGeometry args={[0.42, 0.07, 0.42]} />
        <meshStandardMaterial color={color} />
      </mesh>
      {/* Backrest */}
      <mesh position={[0, 0.66, -0.18]}>
        <boxGeometry args={[0.4, 0.46, 0.06]} />
        <meshStandardMaterial color={color} />
      </mesh>
      {/* Armrests */}
      <mesh position={[-0.2, 0.52, -0.02]}>
        <boxGeometry args={[0.04, 0.04, 0.28]} />
        <meshStandardMaterial color="#1e293b" />
      </mesh>
      <mesh position={[0.2, 0.52, -0.02]}>
        <boxGeometry args={[0.04, 0.04, 0.28]} />
        <meshStandardMaterial color="#1e293b" />
      </mesh>
    </group>
  );
}

function PresentationProps({
  w,
  d,
  accent,
}: {
  w: number;
  d: number;
  accent: string;
}) {
  const { stageGeom, screenGeom } = useMemo(() => {
    const xLeft = -w / 2 + 0.22;
    const zBottom = d / 2 - 0.22;
    const cornerR = 1.45;
    const stageDepth = 1.35;
    const armLen = 2.8; // Equal left (West) and right (South) straight wings
    const westTopZ = zBottom - cornerR - armLen;
    const southRightX = xLeft + cornerR + armLen;

    // 1. Symmetric Curved L-Shaped Stage (left wing === right wing)
    const stageShape = new THREE.Shape();
    stageShape.moveTo(xLeft, -westTopZ);
    stageShape.lineTo(xLeft, -(zBottom - cornerR));
    stageShape.absarc(
      xLeft + cornerR,
      -(zBottom - cornerR),
      cornerR,
      Math.PI,
      Math.PI * 1.5,
      false
    );
    stageShape.lineTo(southRightX, -zBottom);
    stageShape.lineTo(southRightX, -(zBottom - stageDepth));
    const innerR = Math.max(0.4, cornerR - 0.2);
    stageShape.lineTo(xLeft + stageDepth + innerR, -(zBottom - stageDepth));
    stageShape.absarc(
      xLeft + stageDepth + innerR,
      -(zBottom - stageDepth - innerR),
      innerR,
      Math.PI * 1.5,
      Math.PI,
      true
    );
    stageShape.lineTo(xLeft + stageDepth, -westTopZ);
    stageShape.closePath();

    const extrudeStage = new THREE.ExtrudeGeometry(stageShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    extrudeStage.rotateX(-Math.PI / 2);

    // 2. Full-Length Curved LED Screen covering entire West & South L-walls
    const sx = -w / 2 + 0.12;
    const sz = d / 2 - 0.12;
    const scrR = 1.5;
    const scrRightX = w / 2 - 0.16;
    const scrTopZ = -0.3;
    const thickness = 0.08;

    const scrShape = new THREE.Shape();
    scrShape.moveTo(sx, -scrTopZ);
    scrShape.lineTo(sx, -(sz - scrR));
    scrShape.absarc(
      sx + scrR,
      -(sz - scrR),
      scrR,
      Math.PI,
      Math.PI * 1.5,
      false
    );
    scrShape.lineTo(scrRightX, -sz);
    scrShape.lineTo(scrRightX, -(sz - thickness));
    scrShape.lineTo(sx + scrR, -(sz - thickness));
    scrShape.absarc(
      sx + scrR,
      -(sz - scrR),
      scrR - thickness,
      Math.PI * 1.5,
      Math.PI,
      true
    );
    scrShape.lineTo(sx + thickness, -scrTopZ);
    scrShape.closePath();

    const extrudeScreen = new THREE.ExtrudeGeometry(scrShape, {
      depth: 2.25,
      bevelEnabled: false,
    });
    extrudeScreen.rotateX(-Math.PI / 2);

    return { stageGeom: extrudeStage, screenGeom: extrudeScreen };
  }, [w, d]);

  return (
    <group>
      {/* Curved L-Shaped Stage */}
      <mesh geometry={stageGeom} position={[0, 0.02, 0]}>
        <meshStandardMaterial color="#1e293b" />
      </mesh>

      {/* Curved L-Shaped LED Screen (elevated cleanly above stage floor) */}
      <mesh geometry={screenGeom} position={[0, 0.38, 0]}>
        <meshStandardMaterial
          color="#0f172a"
          emissive={accent}
          emissiveIntensity={0.55}
        />
      </mesh>

      {/* Audience Seating (2 blocks of 4x3 training chairs, South of Unisex Toilet line z = -0.3) */}
      {[0.5, 1.8, 3.1].map((rz, i) => (
        <group key={i} position={[0.4, 0, rz]}>
          {[-2.35, -1.7, -1.05, -0.4, 0.9, 1.55, 2.2, 2.85].map((rx, j) => (
            <OfficeChair
              key={j}
              position={[rx, 0, 0]}
              rotationY={0}
              color="#334155"
              baseStyle="4-wheel"
            />
          ))}
        </group>
      ))}
    </group>
  );
}

function RoomProps({
  propType,
  size,
  accent,
  demoLayout,
}: {
  propType?: HubRoom["propType"];
  size: [number, number];
  accent: string;
  demoLayout?: DemoLayoutPreset;
}) {
  const [w, d] = size;

  switch (propType) {
    case "entrance":
      return (
        <group>
          {/* 5x LED TVs tightly spaced along East (Right) Tunnel Wall */}
          {[-3.32, -1.66, 0, 1.66, 3.32].map((tz, i) => (
            <mesh key={`tv-${i}`} position={[w / 2 - 0.2, 1.6, tz]}>
              <boxGeometry args={[0.1, 1.0, 1.6]} />
              <meshStandardMaterial
                color="#0f172a"
                emissive={accent}
                emissiveIntensity={0.55}
              />
            </mesh>
          ))}
        </group>
      );

    case "presentation":
      return <PresentationProps w={w} d={d} accent={accent} />;

    case "open-demo":
      if (demoLayout === "layout3" || demoLayout === "layout4") return null;
      return (
        <group>
          {/* Staggered Open-Plan Demo Pods matching CAD */}
          {[-10, -4.5, 0.5, 6].map((dx, i) => (
            <group
              key={i}
              position={[dx, 0, i % 2 === 0 ? 0.5 : -0.6]}
              rotation={[0, i === 0 ? 0.35 : 0, 0]}
            >
              <mesh position={[0, 0.45, 0]}>
                <boxGeometry args={[2.2, 0.9, 1.3]} />
                <meshStandardMaterial color="#1e293b" />
              </mesh>
              <mesh position={[0, 0.96, 0]}>
                <boxGeometry args={[1.9, 0.08, 1.0]} />
                <meshStandardMaterial
                  color={accent}
                  emissive={accent}
                  emissiveIntensity={0.45}
                />
              </mesh>
            </group>
          ))}
          {/* Long Demo Counter on Top-Right */}
          <mesh position={[11, 0.5, -2.2]}>
            <boxGeometry args={[4.2, 1.0, 1.0]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          {/* BuzziCube Seating Cubes */}
          {[-7, -5.5, 2.5, 4].map((cx, i) => (
            <mesh key={`cube-${i}`} position={[cx, 0.24, 2.1]}>
              <boxGeometry args={[0.48, 0.48, 0.48]} />
              <meshStandardMaterial color="#6366f1" />
            </mesh>
          ))}
        </group>
      );

    case "demo":
      if (demoLayout === "layout3" || demoLayout === "layout4") return null;
      return (
        <group>
          {/* Left Angled Conference/Demo Table + 8 Chairs */}
          <group position={[-2.1, 0, 0]} rotation={[0, -0.35, 0]}>
            <mesh position={[0, 0.45, 0]}>
              <boxGeometry args={[1.5, 0.12, 3.4]} />
              <meshStandardMaterial color="#334155" />
            </mesh>
            <mesh position={[0, 0.22, 0]}>
              <boxGeometry args={[0.9, 0.44, 2.2]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
            {[-1.15, -0.38, 0.38, 1.15].map((cz, idx) => (
              <React.Fragment key={idx}>
                <OfficeChair
                  position={[-1.05, 0, cz]}
                  rotationY={Math.PI / 2}
                  color="#475569"
                  baseStyle="4-wheel"
                />
                <OfficeChair
                  position={[1.05, 0, cz]}
                  rotationY={-Math.PI / 2}
                  color="#475569"
                  baseStyle="4-wheel"
                />
              </React.Fragment>
            ))}
          </group>
          {/* Right Straight Demo Table + 4 Chairs */}
          <group position={[2.2, 0, 0.4]}>
            <mesh position={[0, 0.45, 0]}>
              <boxGeometry args={[2.2, 0.12, 1.4]} />
              <meshStandardMaterial color="#334155" />
            </mesh>
            <mesh position={[0, 0.22, 0]}>
              <boxGeometry args={[1.4, 0.44, 0.8]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
            {[-0.6, 0.6].map((cx, idx) => (
              <React.Fragment key={idx}>
                <OfficeChair
                  position={[cx, 0, -1.0]}
                  rotationY={0}
                  color="#475569"
                  baseStyle="4-wheel"
                />
                <OfficeChair
                  position={[cx, 0, 1.0]}
                  rotationY={Math.PI}
                  color="#475569"
                  baseStyle="4-wheel"
                />
              </React.Fragment>
            ))}
          </group>
        </group>
      );

    case "test-lab":
    case "test-lab-north-tv":
    case "test-lab-south-tv": {
      const tableLen = Math.min(2.0, d * 0.56);
      const isSouthTv = propType === "test-lab-south-tv";
      const tableZ =
        propType === "test-lab"
          ? 0
          : isSouthTv
          ? -d / 2 + tableLen / 2 + 0.15
          : d / 2 - tableLen / 2 - 0.15;
      const tvZ = isSouthTv ? d / 2 - 0.12 : -d / 2 + 0.12;
      const chairOffsetZ = tableLen * 0.3;

      return (
        <group>
          {/* 4-Pax Lab Table + 4 Chairs */}
          <group position={[0, 0, tableZ]}>
            <mesh position={[0, 0.45, 0]}>
              <boxGeometry args={[1.2, 0.12, tableLen]} />
              <meshStandardMaterial color="#334155" />
            </mesh>
            <mesh position={[0, 0.22, 0]}>
              <boxGeometry args={[0.7, 0.44, tableLen * 0.7]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
            {[-chairOffsetZ, chairOffsetZ].map((cz, idx) => (
              <React.Fragment key={idx}>
                <OfficeChair
                  position={[-0.95, 0, cz]}
                  rotationY={Math.PI / 2}
                  color="#334155"
                />
                <OfficeChair
                  position={[0.95, 0, cz]}
                  rotationY={-Math.PI / 2}
                  color="#334155"
                />
              </React.Fragment>
            ))}
          </group>
          {/* Wall-Mounted TV */}
          <mesh position={[0, 1.5, tvZ]}>
            <boxGeometry args={[1.6, 0.95, 0.1]} />
            <meshStandardMaterial
              color="#0f172a"
              emissive={accent}
              emissiveIntensity={0.45}
            />
          </mesh>
        </group>
      );
    }

    case "server":
      return (
        <group>
          {[-1.5, -0.5, 0.5, 1.5].map((sx, i) => (
            <mesh key={i} position={[sx, 1.15, -0.6]}>
              <boxGeometry args={[0.7, 2.3, 1.1]} />
              <meshStandardMaterial
                color="#090d16"
                emissive={accent}
                emissiveIntensity={0.28}
              />
            </mesh>
          ))}
        </group>
      );

    case "command":
      return (
        <group>
          {/* Seamless 2x2 Video Wall (4 Connected Displays) on East Wall */}
          <group position={[w / 2 - 0.14, 0, 0]}>
            {/* Backing Mount Frame */}
            <mesh position={[0.04, 1.95, 0]}>
              <boxGeometry args={[0.06, 1.9, 3.1]} />
              <meshStandardMaterial color="#020617" />
            </mesh>
            {[1.49, 2.41].map((ty, row) =>
              [-0.76, 0.76].map((tz, col) => (
                <group key={`ctv-${row}-${col}`} position={[-0.02, ty, tz]}>
                  {/* Ultra-narrow bezel */}
                  <mesh>
                    <boxGeometry args={[0.05, 0.9, 1.5]} />
                    <meshStandardMaterial color="#020617" />
                  </mesh>
                  {/* Connected Display Panel */}
                  <mesh position={[-0.03, 0, 0]}>
                    <boxGeometry args={[0.015, 0.87, 1.47]} />
                    <meshStandardMaterial
                      color="#091526"
                      emissive="#0284c7"
                      emissiveIntensity={0.28}
                    />
                  </mesh>
                </group>
              ))
            )}
          </group>

          {/* 2 Operator Desks + 2 System Chairs positioned close to East TV Wall */}
          {[-0.78, 0.78].map((rz, i) => (
            <group key={`cmd-desk-${i}`} position={[0.82, 0, rz]}>
              <mesh position={[0, 0.45, 0]}>
                <boxGeometry args={[0.74, 0.76, 1.25]} />
                <meshStandardMaterial color="#1e293b" />
              </mesh>
              <mesh position={[0.15, 0.96, 0]}>
                <boxGeometry args={[0.06, 0.28, 0.85]} />
                <meshStandardMaterial
                  color="#0f172a"
                  emissive={accent}
                  emissiveIntensity={0.35}
                />
              </mesh>
              <OfficeChair
                position={[-0.64, 0, 0]}
                rotationY={Math.PI / 2}
                color="#334155"
                baseStyle="5-wheel"
              />
            </group>
          ))}

          {/* 1x Server Rack in North-West Corner */}
          <mesh position={[-w / 2 + 0.45, 1.05, -d / 2 + 0.55]}>
            <boxGeometry args={[0.68, 2.1, 0.78]} />
            <meshStandardMaterial
              color="#090d16"
              emissive={accent}
              emissiveIntensity={0.25}
            />
          </mesh>
        </group>
      );

    case "meeting-8pax":
      return (
        <group>
          {/* Larger 8-Pax Conference Table */}
          <mesh position={[0.25, 0.45, 0]}>
            <boxGeometry args={[3.6, 0.12, 1.5]} />
            <meshStandardMaterial color="#334155" />
          </mesh>
          <mesh position={[0.25, 0.22, 0]}>
            <boxGeometry args={[2.5, 0.44, 0.85]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          {/* 8 Chairs (4 North + 4 South) */}
          {[-1.15, -0.22, 0.72, 1.65].map((cx, idx) => (
            <React.Fragment key={idx}>
              <OfficeChair
                position={[cx, 0, -1.12]}
                rotationY={0}
                color="#475569"
                baseStyle="5-wheel"
              />
              <OfficeChair
                position={[cx, 0, 1.12]}
                rotationY={Math.PI}
                color="#475569"
                baseStyle="5-wheel"
              />
            </React.Fragment>
          ))}
          {/* TV with AV System on West Wall */}
          <mesh position={[-w / 2 + 0.12, 1.55, 0]}>
            <boxGeometry args={[0.1, 1.15, 2.0]} />
            <meshStandardMaterial
              color="#0f172a"
              emissive={accent}
              emissiveIntensity={0.45}
            />
          </mesh>
        </group>
      );

    case "boardroom": {
      // High-end MNC U-shaped Executive Boardroom facing the North LED Wall
      const uWidth = 5.4;
      const wingLen = 6.4;
      const topThick = 1.05;
      const wingX = uWidth / 2 - topThick / 2;
      const baseZ = 2.6;
      const wingZ = baseZ - wingLen / 2 + topThick / 2;
      const woodColor = "#2c2420";
      const baseColor = "#0f172a";

      return (
        <group>
          {/* Executive Woven Area Rug under U-Table */}
          <mesh position={[0, 0.06, wingZ + 0.35]}>
            <boxGeometry args={[uWidth + 2.2, 0.02, wingLen + 2.0]} />
            <meshStandardMaterial color="#172033" roughness={0.9} />
          </mesh>

          {/* U-Shape South Head Segment */}
          <mesh position={[0, 0.74, baseZ]}>
            <boxGeometry args={[uWidth, 0.08, topThick]} />
            <meshStandardMaterial color={woodColor} roughness={0.35} metalness={0.15} />
          </mesh>
          <mesh position={[0, 0.36, baseZ]}>
            <boxGeometry args={[uWidth - 0.6, 0.7, topThick - 0.35]} />
            <meshStandardMaterial color={baseColor} />
          </mesh>

          {/* U-Shape West & East Wings */}
          {[-wingX, wingX].map((wx, i) => (
            <group key={`u-wing-${i}`} position={[wx, 0, wingZ]}>
              <mesh position={[0, 0.74, 0]}>
                <boxGeometry args={[topThick, 0.08, wingLen]} />
                <meshStandardMaterial color={woodColor} roughness={0.35} metalness={0.15} />
              </mesh>
              <mesh position={[0, 0.36, 0]}>
                <boxGeometry args={[topThick - 0.35, 0.7, wingLen - 0.6]} />
                <meshStandardMaterial color={baseColor} />
              </mesh>
            </group>
          ))}

          {/* Outer West & East Wing Executive Chairs (5 per side) */}
          {[-2.4, -1.2, 0, 1.2, 2.4].map((dz, idx) => (
            <React.Fragment key={`wing-chairs-${idx}`}>
              <OfficeChair
                position={[-uWidth / 2 - 0.42, 0, wingZ + dz]}
                rotationY={Math.PI / 2}
                color="#1e293b"
              />
              <OfficeChair
                position={[uWidth / 2 + 0.42, 0, wingZ + dz]}
                rotationY={-Math.PI / 2}
                color="#1e293b"
              />
            </React.Fragment>
          ))}

          {/* South Head Executive Chairs (3 seats facing the North LED Wall) */}
          {[-1.5, 0, 1.5].map((cx, idx) => (
            <OfficeChair
              key={`head-chair-${idx}`}
              position={[cx, 0, baseZ + topThick / 2 + 0.42]}
              rotationY={Math.PI}
              color="#334155"
            />
          ))}

          {/* Large MNC Presentation LED Wall on North Wall */}
          <group position={[0, 1.85, -d / 2 + 0.22]}>
            <mesh>
              <boxGeometry args={[5.8, 2.1, 0.12]} />
              <meshStandardMaterial color="#020617" metalness={0.5} roughness={0.3} />
            </mesh>
            <mesh position={[0, 0, 0.07]}>
              <boxGeometry args={[5.5, 1.85, 0.03]} />
              <meshStandardMaterial
                color="#0f172a"
                emissive={accent}
                emissiveIntensity={0.5}
              />
            </mesh>
          </group>
        </group>
      );
    }

    case "meeting": {
      const tableW = w * 0.55;
      const tableD = d * 0.35;
      const isVerticalTable = tableD > tableW;
      const chairCount = isVerticalTable
        ? Math.max(2, Math.floor(tableD / 1.15))
        : Math.max(2, Math.floor(tableW / 1.05));
      const offsets = Array.from({ length: chairCount }, (_, idx) => {
        const span = (isVerticalTable ? tableD : tableW) * 0.72;
        return chairCount === 1
          ? 0
          : -span / 2 + (span * idx) / (chairCount - 1);
      });
      return (
        <group>
          <mesh position={[0, 0.45, 0]}>
            <boxGeometry args={[tableW, 0.12, tableD]} />
            <meshStandardMaterial color="#334155" />
          </mesh>
          <mesh position={[0, 0.22, 0]}>
            <boxGeometry args={[w * 0.35, 0.44, d * 0.2]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          {offsets.map((pos, idx) =>
            isVerticalTable ? (
              <React.Fragment key={idx}>
                <OfficeChair
                  position={[-tableW / 2 - 0.38, 0, pos]}
                  rotationY={Math.PI / 2}
                  color="#475569"
                />
                <OfficeChair
                  position={[tableW / 2 + 0.38, 0, pos]}
                  rotationY={-Math.PI / 2}
                  color="#475569"
                />
              </React.Fragment>
            ) : (
              <React.Fragment key={idx}>
                <OfficeChair
                  position={[pos, 0, -tableD / 2 - 0.38]}
                  rotationY={0}
                  color="#475569"
                />
                <OfficeChair
                  position={[pos, 0, tableD / 2 + 0.38]}
                  rotationY={Math.PI}
                  color="#475569"
                />
              </React.Fragment>
            )
          )}
        </group>
      );
    }

    case "ceo-office":
      return (
        <group>
          {/* Executive Desk facing South (+Z) toward May's Office */}
          <mesh position={[0, 0.45, -0.3]}>
            <boxGeometry args={[2.8, 0.85, 1.1]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          <mesh position={[0, 1.1, -0.05]}>
            <boxGeometry args={[1.5, 0.5, 0.08]} />
            <meshStandardMaterial
              color="#0f172a"
              emissive={accent}
              emissiveIntensity={0.5}
            />
          </mesh>
          <mesh position={[0, 0.55, -1.25]}>
            <boxGeometry args={[0.8, 1.1, 0.7]} />
            <meshStandardMaterial color="#312e81" />
          </mesh>
        </group>
      );

    case "mrs-may-office":
      return (
        <group>
          {/* Executive Desk facing North (-Z) toward CEO Suite */}
          <mesh position={[0, 0.45, 0.3]}>
            <boxGeometry args={[2.8, 0.85, 1.1]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          <mesh position={[0, 1.1, 0.05]}>
            <boxGeometry args={[1.5, 0.5, 0.08]} />
            <meshStandardMaterial
              color="#0f172a"
              emissive={accent}
              emissiveIntensity={0.5}
            />
          </mesh>
          <mesh position={[0, 0.55, 1.25]}>
            <boxGeometry args={[0.8, 1.1, 0.7]} />
            <meshStandardMaterial color="#312e81" />
          </mesh>
        </group>
      );

    case "ai-pods": {
      const colOffsets = w > 10 ? [-w * 0.25, w * 0.25] : [0];
      const rowOffsets = [-d * 0.22, d * 0.22];
      const deskW = Math.min(3.2, w * 0.38);
      return (
        <group>
          {colOffsets.map((px) =>
            rowOffsets.map((pz) => (
              <group key={`${px}-${pz}`} position={[px, 0, pz]}>
                <mesh position={[0, 0.42, 0]}>
                  <boxGeometry args={[deskW, 0.76, 1.4]} />
                  <meshStandardMaterial color="#1e293b" />
                </mesh>
                <mesh position={[0, 0.96, 0]}>
                  <boxGeometry args={[deskW * 0.72, 0.34, 0.08]} />
                  <meshStandardMaterial color="#334155" />
                </mesh>
                <OfficeChair
                  position={[-deskW * 0.25, 0, -0.95]}
                  rotationY={0}
                  color="#475569"
                />
                <OfficeChair
                  position={[deskW * 0.25, 0, 0.95]}
                  rotationY={Math.PI}
                  color="#475569"
                />
              </group>
            ))
          )}
        </group>
      );
    }

    case "ai-sandbox":
      return (
        <group>
          <mesh position={[0, 1.1, 0]}>
            <cylinderGeometry args={[2.2, 2.2, 2.2, 24, 1, true]} />
            <meshStandardMaterial
              color={accent}
              emissive={accent}
              emissiveIntensity={0.25}
              transparent
              opacity={0.28}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh position={[0, 0.4, 0]}>
            <cylinderGeometry args={[1.4, 1.6, 0.8, 24]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
        </group>
      );

    case "pantry":
      return (
        <group>
          {/* Full Kitchen Cabinet (Top + Bottom + Countertop + Backsplash) pulled North */}
          <group position={[-w / 2 + 0.45, 0, -1.65]}>
            {/* Bottom Base Cabinet */}
            <mesh position={[0, 0.44, 0]}>
              <boxGeometry args={[0.82, 0.88, 3.6]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
            {/* Countertop */}
            <mesh position={[0, 0.9, 0]}>
              <boxGeometry args={[0.86, 0.05, 3.64]} />
              <meshStandardMaterial color="#cbd5e1" />
            </mesh>
            {/* Backsplash Panel */}
            <mesh position={[-0.39, 1.28, 0]}>
              <boxGeometry args={[0.04, 0.72, 3.6]} />
              <meshStandardMaterial color="#334155" />
            </mesh>
            {/* Top Overhead Cabinets */}
            <mesh position={[-0.2, 2.0, 0]}>
              <boxGeometry args={[0.42, 0.72, 3.6]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
            {/* Overhead Cabinet Door Seams */}
            {[-1.3, -0.45, 0.4, 1.25].map((cz, idx) => (
              <mesh key={`oc-${idx}`} position={[0.02, 2.0, cz]}>
                <boxGeometry args={[0.02, 0.66, 0.78]} />
                <meshStandardMaterial color="#334155" />
              </mesh>
            ))}
            {/* Pantry Sink & Tap */}
            <mesh position={[0, 0.93, 1.28]}>
              <boxGeometry args={[0.48, 0.04, 0.58]} />
              <meshStandardMaterial color="#64748b" />
            </mesh>
            <mesh position={[-0.25, 1.08, 1.28]}>
              <boxGeometry args={[0.04, 0.28, 0.04]} />
              <meshStandardMaterial color="#e2e8f0" />
            </mesh>
            {/* 2x Electrolux Microwaves on Counter */}
            {[-1.32, -0.68].map((mz, idx) => (
              <group key={`mw-${idx}`} position={[0, 1.08, mz]}>
                <mesh>
                  <boxGeometry args={[0.46, 0.32, 0.52]} />
                  <meshStandardMaterial color="#0f172a" />
                </mesh>
                <mesh position={[0.235, 0, -0.05]}>
                  <boxGeometry args={[0.02, 0.22, 0.34]} />
                  <meshStandardMaterial color="#334155" />
                </mesh>
              </group>
            ))}
            {/* 1x Nescafe Coffee Machine */}
            <mesh position={[0, 1.12, 0.0]}>
              <boxGeometry args={[0.38, 0.4, 0.34]} />
              <meshStandardMaterial color="#1e1b4b" />
            </mesh>
            {/* 1x Billi Water Dispenser */}
            <mesh position={[-0.18, 1.06, 0.58]}>
              <boxGeometry args={[0.1, 0.28, 0.1]} />
              <meshStandardMaterial color="#e2e8f0" />
            </mesh>
          </group>

          {/* 1x LG Refrigerator (South side of Kitchen Cabinet, clear of z = 1.65..3.55 walkway) */}
          <group position={[-w / 2 + 0.46, 0, 0.62]}>
            <mesh position={[0, 1.0, 0]}>
              <boxGeometry args={[0.82, 2.0, 0.84]} />
              <meshStandardMaterial color="#64748b" />
            </mesh>
            <mesh position={[0.42, 1.15, 0.24]}>
              <boxGeometry args={[0.03, 0.9, 0.04]} />
              <meshStandardMaterial color="#e2e8f0" />
            </mesh>
          </group>

          {/* 2x High Tables + 4x High Chairs (Asset Register) */}
          {[-1.0, 1.35].map((pz, i) => (
            <group key={`ht-${i}`} position={[w * 0.16, 0, pz]}>
              <mesh position={[0, 0.98, 0]}>
                <boxGeometry args={[0.72, 0.06, 1.35]} />
                <meshStandardMaterial color="#334155" />
              </mesh>
              <mesh position={[0, 0.48, 0]}>
                <boxGeometry args={[0.12, 0.96, 0.9]} />
                <meshStandardMaterial color="#1e293b" />
              </mesh>
              {[-0.36, 0.36].map((cz, j) => (
                <group key={`hs-${j}`} position={[0.62, 0, cz]}>
                  <mesh position={[0, 0.66, 0]}>
                    <cylinderGeometry args={[0.18, 0.18, 0.06, 12]} />
                    <meshStandardMaterial color="#475569" />
                  </mesh>
                  <mesh position={[0, 0.33, 0]}>
                    <cylinderGeometry args={[0.03, 0.03, 0.66, 8]} />
                    <meshStandardMaterial color="#0f172a" />
                  </mesh>
                </group>
              ))}
            </group>
          ))}
        </group>
      );

    case "male-toilet":
      return (
        <group>
          {/* 3 Cubicles along Top-Left North Wall (facing South) */}
          {[-2.42, -1.52, -0.62].map((cx, idx) => (
            <group key={`mc-${idx}`} position={[cx, 0, -0.58]}>
              <mesh position={[0.45, 1.0, 0]}>
                <boxGeometry args={[0.05, 2.0, 1.15]} />
                <meshStandardMaterial color="#334155" />
              </mesh>
              <mesh position={[0, 1.0, 0.575]}>
                <boxGeometry args={[0.9, 2.0, 0.05]} />
                <meshStandardMaterial color="#334155" />
              </mesh>
              <mesh position={[0, 0.45, -0.38]}>
                <boxGeometry args={[0.38, 0.7, 0.2]} />
                <meshStandardMaterial color="#e2e8f0" />
              </mesh>
              <mesh position={[0, 0.24, -0.14]}>
                <cylinderGeometry args={[0.16, 0.14, 0.4, 12]} />
                <meshStandardMaterial color="#f8fafc" />
              </mesh>
            </group>
          ))}

          {/* 3 Sinks along Top-Right North Wall (left of South door) */}
          <group position={[1.15, 0, -0.9]}>
            <mesh position={[0, 0.42, 0]}>
              <boxGeometry args={[2.0, 0.84, 0.52]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
            {[-0.62, 0, 0.62].map((sx, idx) => (
              <group key={`ms-${idx}`} position={[sx, 0, 0]}>
                <mesh position={[0, 0.86, 0.04]}>
                  <cylinderGeometry args={[0.18, 0.14, 0.08, 12]} />
                  <meshStandardMaterial color="#f8fafc" />
                </mesh>
                <mesh position={[0, 0.96, -0.15]}>
                  <boxGeometry args={[0.04, 0.16, 0.1]} />
                  <meshStandardMaterial color="#cbd5e1" />
                </mesh>
              </group>
            ))}
          </group>

          {/* 3 Urinals along L-Wing South Wall */}
          {[-2.2, -1.4, -0.6].map((ux, idx) => (
            <group key={`mu-${idx}`} position={[ux, 0, 2.58]}>
              <mesh position={[0, 0.75, 0.06]}>
                <boxGeometry args={[0.34, 0.55, 0.22]} />
                <meshStandardMaterial color="#f8fafc" />
              </mesh>
              <mesh position={[0.35, 0.75, -0.02]}>
                <boxGeometry args={[0.04, 0.9, 0.34]} />
                <meshStandardMaterial color="#334155" />
              </mesh>
            </group>
          ))}
        </group>
      );

    case "female-toilet":
      return (
        <group>
          {/* 5 Cubicles along L-Wing South Wall (facing North) */}
          {[-2.48, -1.72, -0.96, -0.2, 0.56].map((cx, idx) => (
            <group key={`fc-${idx}`} position={[cx, 0, 2.34]}>
              <mesh position={[0.38, 1.0, 0]}>
                <boxGeometry args={[0.05, 2.0, 1.25]} />
                <meshStandardMaterial color="#334155" />
              </mesh>
              <mesh position={[0, 1.0, -0.625]}>
                <boxGeometry args={[0.76, 2.0, 0.05]} />
                <meshStandardMaterial color="#334155" />
              </mesh>
              <mesh position={[0, 0.45, 0.42]}>
                <boxGeometry args={[0.36, 0.7, 0.2]} />
                <meshStandardMaterial color="#e2e8f0" />
              </mesh>
              <mesh position={[0, 0.24, 0.18]}>
                <cylinderGeometry args={[0.16, 0.14, 0.4, 12]} />
                <meshStandardMaterial color="#f8fafc" />
              </mesh>
            </group>
          ))}

          {/* 3 Sinks along Top-Left North Wall (facing South) */}
          <group position={[-1.65, 0, -0.7]}>
            <mesh position={[0, 0.42, 0]}>
              <boxGeometry args={[2.1, 0.84, 0.52]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
            {[-0.65, 0, 0.65].map((sx, idx) => (
              <group key={`fs-${idx}`} position={[sx, 0, 0]}>
                <mesh position={[0, 0.86, 0.04]}>
                  <cylinderGeometry args={[0.18, 0.14, 0.08, 12]} />
                  <meshStandardMaterial color="#f8fafc" />
                </mesh>
                <mesh position={[0, 0.96, -0.15]}>
                  <boxGeometry args={[0.04, 0.16, 0.1]} />
                  <meshStandardMaterial color="#cbd5e1" />
                </mesh>
              </group>
            ))}
          </group>
        </group>
      );

    case "surau-male":
    case "surau-female": {
      const isMale = propType === "surau-male";
      const ablutionX = isMale ? -w / 2 + 0.75 : w / 2 - 0.75;
      const sepX = isMale ? -w / 2 + 1.38 : w / 2 - 1.38;
      const prayerX = isMale ? 0.55 : -0.55;
      return (
        <group>
          {/* Ablution Area at North Wall (user faces North, 1 water pipe only) */}
          <group position={[ablutionX, 0, -d / 2 + 0.55]}>
            {/* Tiled Ablution Basin / Step */}
            <mesh position={[0, 0.08, 0]}>
              <boxGeometry args={[0.9, 0.14, 0.82]} />
              <meshStandardMaterial color="#334155" />
            </mesh>
            {/* Single Water Pipe + Tap on North Wall */}
            <mesh position={[0, 0.55, -0.36]}>
              <cylinderGeometry args={[0.035, 0.035, 1.0, 10]} />
              <meshStandardMaterial color="#cbd5e1" />
            </mesh>
            <mesh position={[0, 0.82, -0.24]}>
              <boxGeometry args={[0.04, 0.04, 0.24]} />
              <meshStandardMaterial color="#e2e8f0" />
            </mesh>
          </group>

          {/* Privacy Wall Separator between Ablution Area & Prayer Carpet */}
          <mesh position={[sepX, 1.1, -d / 2 + 0.8]}>
            <boxGeometry args={[0.08, 2.2, 1.55]} />
            <meshStandardMaterial color="#334155" />
          </mesh>

          {/* Prayer Carpet Area */}
          <mesh position={[prayerX, 0.08, 0.3]}>
            <boxGeometry args={[2.2, 0.03, 2.5]} />
            <meshStandardMaterial color="#065f46" />
          </mesh>
        </group>
      );
    }

    case "disabled-toilet":
      return (
        <group>
          {/* OKU Toilet + Tank + Grab Rail on West Wall */}
          <mesh position={[-1.65, 0.45, 0.1]}>
            <boxGeometry args={[0.24, 0.72, 0.44]} />
            <meshStandardMaterial color="#e2e8f0" />
          </mesh>
          <mesh position={[-1.36, 0.24, 0.1]}>
            <cylinderGeometry args={[0.2, 0.16, 0.42, 12]} />
            <meshStandardMaterial color="#f8fafc" />
          </mesh>
          <mesh position={[-1.36, 0.65, 0.45]}>
            <boxGeometry args={[0.55, 0.04, 0.04]} />
            <meshStandardMaterial color="#94a3b8" />
          </mesh>
          {/* Interior Sink on South Wall */}
          <group position={[-0.35, 0, 0.7]}>
            <mesh position={[0, 0.72, 0]}>
              <boxGeometry args={[0.52, 0.08, 0.42]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
            <mesh position={[0, 0.78, -0.02]}>
              <cylinderGeometry args={[0.16, 0.12, 0.06, 12]} />
              <meshStandardMaterial color="#f8fafc" />
            </mesh>
            <mesh position={[0, 0.86, 0.15]}>
              <boxGeometry args={[0.04, 0.14, 0.08]} />
              <meshStandardMaterial color="#cbd5e1" />
            </mesh>
          </group>
        </group>
      );

    case "unisex-toilet":
      return (
        <group>
          {/* 1. Top-Right: OKU (Disabled) Toilet Cubicle (aligned at x = 0.05 from North door) */}
          <group position={[0.725, 0, -2.4]}>
            {/* West & South Partitions */}
            <mesh position={[-0.675, 1.0, 0]}>
              <boxGeometry args={[0.06, 2.0, 1.9]} />
              <meshStandardMaterial color="#334155" />
            </mesh>
            <mesh position={[0, 1.0, 0.95]}>
              <boxGeometry args={[1.35, 2.0, 0.06]} />
              <meshStandardMaterial color="#334155" />
            </mesh>
            {/* Toilet Tank & Bowl */}
            <mesh position={[0.48, 0.45, -0.3]}>
              <boxGeometry args={[0.24, 0.72, 0.44]} />
              <meshStandardMaterial color="#e2e8f0" />
            </mesh>
            <mesh position={[0.21, 0.24, -0.3]}>
              <cylinderGeometry args={[0.2, 0.16, 0.42, 12]} />
              <meshStandardMaterial color="#f8fafc" />
            </mesh>
            {/* OKU Grab Rail */}
            <mesh position={[0.21, 0.65, -0.62]}>
              <boxGeometry args={[0.55, 0.04, 0.04]} />
              <meshStandardMaterial color="#94a3b8" />
            </mesh>
            {/* OKU Interior Sink */}
            <group position={[-0.38, 0, -0.66]}>
              <mesh position={[0, 0.72, 0]}>
                <boxGeometry args={[0.42, 0.08, 0.38]} />
                <meshStandardMaterial color="#1e293b" />
              </mesh>
              <mesh position={[0, 0.78, 0.02]}>
                <cylinderGeometry args={[0.14, 0.11, 0.06, 12]} />
                <meshStandardMaterial color="#f8fafc" />
              </mesh>
              <mesh position={[0, 0.86, -0.14]}>
                <boxGeometry args={[0.04, 0.14, 0.08]} />
                <meshStandardMaterial color="#cbd5e1" />
              </mesh>
            </group>
          </group>

          {/* 2 & 3. Two Standard Cubicles stacked below OKU, aligned on x = 0.05 */}
          {[-0.75, 0.65].map((cz, idx) => (
            <group key={idx} position={[0.725, 0, cz]}>
              <mesh position={[-0.675, 1.0, 0]}>
                <boxGeometry args={[0.06, 2.0, 1.4]} />
                <meshStandardMaterial color="#334155" />
              </mesh>
              <mesh position={[0, 1.0, 0.7]}>
                <boxGeometry args={[1.35, 2.0, 0.06]} />
                <meshStandardMaterial color="#334155" />
              </mesh>
              <mesh position={[0.48, 0.45, 0]}>
                <boxGeometry args={[0.22, 0.7, 0.4]} />
                <meshStandardMaterial color="#e2e8f0" />
              </mesh>
              <mesh position={[0.22, 0.24, 0]}>
                <cylinderGeometry args={[0.18, 0.15, 0.4, 12]} />
                <meshStandardMaterial color="#f8fafc" />
              </mesh>
            </group>
          ))}

          {/* Sink Counter stuck to South side of last cubicle (z = 1.35), user faces North */}
          <group position={[0.62, 0, 1.68]}>
            <mesh position={[0, 0.42, 0]}>
              <boxGeometry args={[1.55, 0.84, 0.6]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
            {[-0.38, 0.38].map((sx, idx) => (
              <group key={idx} position={[sx, 0, 0]}>
                {/* Sink Basin (South side toward user facing North) */}
                <mesh position={[0, 0.86, 0.06]}>
                  <cylinderGeometry args={[0.2, 0.16, 0.08, 14]} />
                  <meshStandardMaterial color="#f8fafc" />
                </mesh>
                {/* Faucet (North edge against cubicle wall) */}
                <mesh position={[0, 0.96, -0.18]}>
                  <boxGeometry args={[0.05, 0.18, 0.12]} />
                  <meshStandardMaterial color="#cbd5e1" />
                </mesh>
              </group>
            ))}
          </group>
        </group>
      );

    case "lounge":
      return (
        <group>
          <mesh position={[-w * 0.25, 0.5, -d * 0.25]}>
            <boxGeometry args={[w * 0.35, 1.0, 0.9]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          <mesh position={[w * 0.15, 0.4, d * 0.15]}>
            <cylinderGeometry args={[0.9, 0.9, 0.8, 16]} />
            <meshStandardMaterial color="#334155" />
          </mesh>
        </group>
      );

    default:
      return null;
  }
}

function WallWithHoles({
  side,
  roomW,
  roomD,
  wallHeight,
  doorways,
  color,
  opacity,
  isGlassPartition = false,
}: {
  side: WallSide;
  roomW: number;
  roomD: number;
  wallHeight: number;
  doorways: RoomDoorway[];
  color: string;
  opacity: number;
  isGlassPartition?: boolean;
}) {
  const thickness = 0.08;
  const isHorizontal = side === "north" || side === "south";
  const totalLen = isHorizontal ? roomW : roomD;
  const halfLen = totalLen / 2;

  const sideDoors = doorways
    .filter((d) => d.wall === side)
    .map((d) => {
      const w = d.width ?? 1.4;
      const c = d.offset ?? 0;
      return {
        start: Math.max(-halfLen, c - w / 2),
        end: Math.min(halfLen, c + w / 2),
      };
    })
    .filter((d) => d.end > d.start)
    .sort((a, b) => a.start - b.start);

  const segments: { start: number; end: number }[] = [];
  let cursor = -halfLen;
  for (const door of sideDoors) {
    if (door.start > cursor) {
      segments.push({ start: cursor, end: door.start });
    }
    cursor = Math.max(cursor, door.end);
  }
  if (cursor < halfLen) {
    segments.push({ start: cursor, end: halfLen });
  }

  const fixedPos =
    side === "north"
      ? -roomD / 2
      : side === "south"
      ? roomD / 2
      : side === "west"
      ? -roomW / 2
      : roomW / 2;

  return (
    <group>
      {segments.map((seg, idx) => {
        const len = seg.end - seg.start;
        if (len <= 0.05) return null;
        const mid = (seg.start + seg.end) / 2;
        const pos: [number, number, number] = isHorizontal
          ? [mid, wallHeight / 2, fixedPos]
          : [fixedPos, wallHeight / 2, mid];
        const args: [number, number, number] = isHorizontal
          ? [len, wallHeight, thickness]
          : [thickness, wallHeight, len];

        if (isGlassPartition) {
          const panelCount = Math.max(1, Math.round(len / 1.45));
          const frameDepth = 0.14;
          const glassThick = 0.06;
          return (
            <group key={`${side}-${idx}`} position={isHorizontal ? [mid, 0, fixedPos] : [fixedPos, 0, mid]}>
              {/* Top architectural track rail */}
              <mesh position={[0, wallHeight - 0.06, 0]}>
                <boxGeometry args={isHorizontal ? [len, 0.12, frameDepth] : [frameDepth, 0.12, len]} />
                <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.3} />
              </mesh>
              {/* Bottom floor sill rail */}
              <mesh position={[0, 0.035, 0]}>
                <boxGeometry args={isHorizontal ? [len, 0.07, frameDepth] : [frameDepth, 0.07, len]} />
                <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.3} />
              </mesh>
              {/* Thick architectural tempered glass */}
              <mesh position={[0, wallHeight / 2, 0]}>
                <boxGeometry args={isHorizontal ? [len, wallHeight - 0.19, glassThick] : [glassThick, wallHeight - 0.19, len]} />
                <meshStandardMaterial
                  color="#93c5fd"
                  transparent
                  opacity={0.24}
                  roughness={0.08}
                  metalness={0.18}
                  depthWrite={false}
                />
              </mesh>
              {/* Vertical sliding-panel mullions */}
              {Array.from({ length: panelCount + 1 }).map((_, mIdx) => {
                const offset = -len / 2 + (len * mIdx) / panelCount;
                return (
                  <mesh
                    key={`mullion-${mIdx}`}
                    position={isHorizontal ? [offset, wallHeight / 2, 0] : [0, wallHeight / 2, offset]}
                  >
                    <boxGeometry args={isHorizontal ? [0.06, wallHeight, frameDepth] : [frameDepth, wallHeight, 0.06]} />
                    <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.35} />
                  </mesh>
                );
              })}
            </group>
          );
        }

        return (
          <mesh key={`${side}-${idx}`} position={pos}>
            <boxGeometry args={args} />
            <meshStandardMaterial
              color={color}
              transparent
              opacity={opacity}
              depthWrite={false}
            />
          </mesh>
        );
      })}
    </group>
  );
}

function UnifiedLShapeFloorAndRim({
  w,
  d,
  wingOffset,
  wingSize,
  wallHeight,
  floorColor,
  rimColor,
  isSelected,
  isDimmed,
  transparentFloor,
  hovered,
  onClick,
  onPointerOver,
  onPointerOut,
}: {
  w: number;
  d: number;
  wingOffset: [number, number];
  wingSize: [number, number];
  wallHeight: number;
  floorColor: string;
  rimColor: string;
  isSelected: boolean;
  isDimmed: boolean;
  transparentFloor: boolean;
  hovered: boolean;
  onClick: (e: { stopPropagation: () => void }) => void;
  onPointerOver: (e: { stopPropagation: () => void }) => void;
  onPointerOut: () => void;
}) {
  const { floorGeom, rimGeom } = useMemo(() => {
    const [ox, oz] = wingOffset;
    const [ww, wd] = wingSize;
    const xMin = -w / 2;
    const xMax = w / 2;
    const zMin = -d / 2;
    const zMid = d / 2;
    const xInner = ox + ww / 2;
    const zMax = oz + wd / 2;

    // 2D shape in (x, -z) because rotating [-PI/2, 0, 0] maps +Y_shape -> -Z_world
    const pts: [number, number][] = [
      [xMin, zMin],
      [xMax, zMin],
      [xMax, zMid],
      [xInner, zMid],
      [xInner, zMax],
      [xMin, zMax],
    ];

    const shape = new THREE.Shape();
    shape.moveTo(pts[0][0], -pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      shape.lineTo(pts[i][0], -pts[i][1]);
    }
    shape.closePath();

    const extrude = new THREE.ExtrudeGeometry(shape, {
      depth: 0.1,
      bevelEnabled: false,
    });
    extrude.rotateX(-Math.PI / 2);

    // Continuous outer L-perimeter segments at top & bottom + 6 vertical corner edges
    const verts: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [x1, z1] = pts[i];
      const [x2, z2] = pts[(i + 1) % pts.length];
      // Top rim
      verts.push(x1, wallHeight, z1, x2, wallHeight, z2);
      // Bottom rim
      verts.push(x1, 0.1, z1, x2, 0.1, z2);
      // Vertical corner
      verts.push(x1, 0.1, z1, x1, wallHeight, z1);
    }
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));

    return { floorGeom: extrude, rimGeom: lineGeo };
  }, [w, d, wingOffset, wingSize, wallHeight]);

  return (
    <>
      <mesh
        geometry={floorGeom}
        position={[0, 0, 0]}
        onClick={onClick}
        onPointerOver={onPointerOver}
        onPointerOut={onPointerOut}
      >
        <meshStandardMaterial
          color={floorColor}
          emissive={isSelected ? floorColor : "#000000"}
          emissiveIntensity={isSelected ? 0.35 : 0}
          transparent={transparentFloor || isDimmed}
          opacity={isDimmed ? 0.25 : transparentFloor ? 0.72 : 0.95}
        />
      </mesh>
      <lineSegments geometry={rimGeom}>
        <lineBasicMaterial
          color={rimColor}
          transparent
          opacity={isSelected || hovered ? 0.95 : isDimmed ? 0.15 : 0.45}
        />
      </lineSegments>
    </>
  );
}

function RoomMesh({
  room,
  baseY,
  wallHeight,
  isSelected,
  isDimmed,
  transparentFloor,
  demoLayout,
  onSelect,
}: {
  room: HubRoom;
  baseY: number;
  wallHeight: number;
  isSelected: boolean;
  isDimmed: boolean;
  transparentFloor: boolean;
  demoLayout?: DemoLayoutPreset;
  onSelect: (room: HubRoom) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const colors = ZONE_COLORS[room.zone];
  const [w, d] = room.size;
  const [x, z] = room.position;

  return (
    <group position={[x, baseY, z]}>
      {room.extraWing ? (
        <UnifiedLShapeFloorAndRim
          w={w}
          d={d}
          wingOffset={room.extraWing.offset}
          wingSize={room.extraWing.size}
          wallHeight={wallHeight}
          floorColor={isSelected || hovered ? colors.accent : colors.floor}
          rimColor={isSelected || hovered ? "#ffffff" : colors.accent}
          isSelected={isSelected}
          isDimmed={isDimmed}
          transparentFloor={transparentFloor}
          hovered={hovered}
          onClick={(e) => {
            e.stopPropagation();
            onSelect(room);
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
        />
      ) : (
        <>
          {/* Floor Slab */}
          <mesh
            position={[0, 0.05, 0]}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(room);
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
            <boxGeometry args={[w, 0.1, d]} />
            <meshStandardMaterial
              color={isSelected || hovered ? colors.accent : colors.floor}
              emissive={isSelected ? colors.accent : "#000000"}
              emissiveIntensity={isSelected ? 0.35 : 0}
              transparent={transparentFloor || isDimmed}
              opacity={isDimmed ? 0.25 : transparentFloor ? 0.72 : 0.95}
            />
          </mesh>

          {/* Top Rim Outline */}
          <lineSegments position={[0, wallHeight / 2, 0]}>
            <edgesGeometry args={[new THREE.BoxGeometry(w, wallHeight, d)]} />
            <lineBasicMaterial
              color={isSelected || hovered ? "#ffffff" : colors.accent}
              transparent
              opacity={isSelected || hovered ? 0.95 : isDimmed ? 0.15 : 0.45}
            />
          </lineSegments>
        </>
      )}

      {/* Architectural Walls with Real Doorway Holes & Open-Plan Sides */}
      {(["north", "south", "east", "west"] as const)
        .filter((side) => !(room.openWalls ?? []).includes(side))
        .map((side) => (
          <WallWithHoles
            key={side}
            side={side}
            roomW={w}
            roomD={d}
            wallHeight={wallHeight}
            doorways={room.doorways ?? []}
            color={isSelected ? colors.accent : "#1e293b"}
            opacity={isSelected ? 0.42 : hovered ? 0.36 : isDimmed ? 0.08 : 0.3}
            isGlassPartition={
              (room.id === "gf-demo-area-1" &&
                (side === "north" || side === "west")) ||
              (room.id === "gf-demo-area-2" &&
                (side === "north" || side === "west" || side === "east"))
            }
          />
        ))}

      {/* Interior Props */}
      {!isDimmed && (
        <RoomProps
          propType={room.propType}
          size={room.size}
          accent={colors.accent}
          demoLayout={demoLayout}
        />
      )}

      {/* Optional L-Shape Extra Wing Outer Walls Only (floor & rim are unified above) */}
      {room.extraWing && (
        <group position={[room.extraWing.offset[0], 0, room.extraWing.offset[1]]}>
          {(["north", "south", "east", "west"] as const)
            .filter((side) => !(room.extraWing?.openWalls ?? []).includes(side))
            .map((side) => (
              <WallWithHoles
                key={`wing-${side}`}
                side={side}
                roomW={room.extraWing!.size[0]}
                roomD={room.extraWing!.size[1]}
                wallHeight={wallHeight}
                doorways={[]}
                color={isSelected ? colors.accent : "#1e293b"}
                opacity={isSelected ? 0.42 : hovered ? 0.36 : isDimmed ? 0.08 : 0.3}
              />
            ))}
        </group>
      )}
    </group>
  );
}

function Staircase({
  position,
  totalHeight = 4.2,
  width = 2.0,
  forceVisible = false,
  padOffsetY = 0,
}: {
  position: [number, number, number];
  totalHeight?: number;
  width?: number;
  forceVisible?: boolean;
  padOffsetY?: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const [hovered, setHovered] = useState(false);
  const isVisible = expanded || forceVisible;

  const totalSteps = 16;
  const stepRise = totalHeight / totalSteps;
  const flightWidth = Math.min(1.25, width * 0.78);
  const startZ = 2.08;
  const endZ = -2.08;
  const stepRun = (startZ - endZ) / totalSteps; // 0.26m single-footstep tread

  return (
    <group position={position}>
      {/* Clean Flat Stairwell Pad (always clickable to toggle 3D stairs) */}
      <mesh
        position={[0, 0.04 + padOffsetY, 0]}
        onClick={(e) => {
          e.stopPropagation();
          setExpanded((prev) => !prev);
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
        <boxGeometry args={[width, 0.08, 4.8]} />
        <meshStandardMaterial
          color={isVisible || hovered ? "#be123c" : "#1e1b2e"}
          transparent
          opacity={0.75}
        />
      </mesh>

      {isVisible && (
        <>
          {/* Single Straight Flight (1-footstep tread depth, climbing South -> North) */}
          {Array.from({ length: totalSteps }).map((_, idx) => {
            const y = stepRise * (idx + 0.5);
            const z = startZ - stepRun * (idx + 0.5);
            return (
              <mesh key={`step-${idx}`} position={[0, y, z]}>
                <boxGeometry args={[flightWidth, stepRise, stepRun]} />
                <meshStandardMaterial color={idx % 2 === 0 ? "#be123c" : "#e11d48"} />
              </mesh>
            );
          })}

          {/* Side Handrails */}
          {[-flightWidth / 2 - 0.04, flightWidth / 2 + 0.04].map((rx, i) => (
            <mesh
              key={`rail-${i}`}
              position={[rx, totalHeight / 2 + 0.45, 0]}
              rotation={[Math.atan2(totalHeight, startZ - endZ), 0, 0]}
            >
              <boxGeometry args={[0.05, 0.05, Math.hypot(startZ - endZ, totalHeight)]} />
              <meshStandardMaterial color="#64748b" />
            </mesh>
          ))}
        </>
      )}
    </group>
  );
}

function StaffAvatar({
  staff,
  baseY,
  selected,
  onSelect,
  playbackSpeed,
  liveState,
  navGrid,
}: {
  staff: AIStaffMember;
  baseY: number;
  selected: boolean;
  onSelect: () => void;
  playbackSpeed: PlaybackSpeed;
  liveState?: AgentLiveState;
  navGrid: Level1NavGrid;
}) {
  const [hovered, setHovered] = useState(false);
  const [thought, setThought] = useState<string | null>(null);

  const rootRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);

  const initialCoords = liveState?.targetPos ?? staff.position;
  const posRef = useRef(
    new THREE.Vector3(initialCoords[0], baseY + 0.08, initialCoords[1])
  );
  const wpIndexRef = useRef(0);
  const idleTimerRef = useRef(1.5 + Math.random() * 2);
  const isWalkingRef = useRef(false);
  const isSeatedPoseRef = useRef(false);
  const walkPhaseRef = useRef(0);
  const pathRef = useRef<[number, number][]>([]);
  const pathIndexRef = useRef(0);
  const lastTargetKeyRef = useRef<string | null>(null);

  // Random thought bubble pop-up
  useEffect(() => {
    const showRandomThought = () => {
      if (!staff.thoughts.length) return;
      const pick =
        staff.thoughts[Math.floor(Math.random() * staff.thoughts.length)];
      setThought(pick);
      setTimeout(() => setThought(null), 3800);
    };

    const initial = setTimeout(showRandomThought, 2500 + Math.random() * 4000);
    const interval = setInterval(showRandomThought, 9000 + Math.random() * 5000);
    return () => {
      clearTimeout(initial);
      clearInterval(interval);
    };
  }, [staff.thoughts]);

  useEffect(() => {
    posRef.current.y = isSeatedPoseRef.current ? baseY - 0.14 : baseY + 0.08;
  }, [baseY]);

  useEffect(() => {
    if (!liveState?.targetPos) {
      lastTargetKeyRef.current = null;
      pathRef.current = [];
      pathIndexRef.current = 0;
      return;
    }
    const [tx, tz] = liveState.targetPos;
    const key = `${tx.toFixed(2)},${tz.toFixed(2)}`;
    if (lastTargetKeyRef.current === key) return;
    lastTargetKeyRef.current = key;
    const computed = navGrid.findPath(
      [posRef.current.x, posRef.current.z],
      liveState.targetPos
    );
    pathRef.current = computed.length > 0 ? computed : [liveState.targetPos];
    pathIndexRef.current = 0;
  }, [liveState?.targetPos, navGrid]);

  useFrame(({ clock }, delta) => {
    if (ringRef.current) {
      const s = 1 + Math.sin(clock.getElapsedTime() * 2.5) * 0.08;
      ringRef.current.scale.set(s, s, 1);
    }

    if (!rootRef.current) return;
    const dt = delta * playbackSpeed;
    if (dt <= 0) return;

    const standY = baseY + 0.08;
    const sitY = baseY - 0.14;
    isSeatedPoseRef.current = false;

    // Pause movement when selected so the user can inspect/chat comfortably
    if (selected) {
      isWalkingRef.current = false;
      isSeatedPoseRef.current = Boolean(liveState?.seated);
    } else if (liveState?.targetPos) {
      const path = pathRef.current;
      const activeTarget =
        pathIndexRef.current < path.length
          ? path[pathIndexRef.current]
          : liveState.targetPos;

      const dx = activeTarget[0] - posRef.current.x;
      const dz = activeTarget[1] - posRef.current.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.14) {
        if (pathIndexRef.current < path.length - 1) {
          pathIndexRef.current += 1;
          isWalkingRef.current = true;
        } else {
          pathIndexRef.current = path.length;
          posRef.current.x = liveState.targetPos[0];
          posRef.current.z = liveState.targetPos[1];
          isWalkingRef.current = false;
          isSeatedPoseRef.current = Boolean(liveState.seated);

          if (liveState.facePos) {
            const fx = liveState.facePos[0] - posRef.current.x;
            const fz = liveState.facePos[1] - posRef.current.z;
            const targetAngle = Math.atan2(fx, fz);
            const curAngle = rootRef.current.rotation.y;
            let diff = targetAngle - curAngle;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            rootRef.current.rotation.y += diff * Math.min(1, dt * 7);
          }
        }
      } else {
        isWalkingRef.current = true;
        const speed = 2.4;
        const step = Math.min(dist, speed * dt);
        posRef.current.x += (dx / dist) * step;
        posRef.current.z += (dz / dist) * step;

        const targetAngle = Math.atan2(dx, dz);
        const curAngle = rootRef.current.rotation.y;
        let diff = targetAngle - curAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        rootRef.current.rotation.y += diff * Math.min(1, dt * 8);
      }
    } else if (staff.waypoints.length > 1) {
      if (idleTimerRef.current > 0) {
        idleTimerRef.current -= dt;
        isWalkingRef.current = false;
        if (idleTimerRef.current <= 0) {
          wpIndexRef.current =
            (wpIndexRef.current + 1) % staff.waypoints.length;
          isWalkingRef.current = true;
        }
      } else {
        const [tx, tz] = staff.waypoints[wpIndexRef.current];
        const target = new THREE.Vector3(tx, baseY + 0.08, tz);
        const dir = target.clone().sub(posRef.current);
        const dist = dir.length();

        if (dist < 0.15) {
          isWalkingRef.current = false;
          idleTimerRef.current = 2.5 + Math.random() * 3.0;
        } else {
          isWalkingRef.current = true;
          dir.normalize();
          const speed = 1.65;
          posRef.current.addScaledVector(dir, Math.min(dist, speed * dt));

          // Smoothly face walking direction
          const targetAngle = Math.atan2(dir.x, dir.z);
          const curAngle = rootRef.current.rotation.y;
          let diff = targetAngle - curAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          rootRef.current.rotation.y += diff * Math.min(1, dt * 8);
        }
      }
    }

    const targetY = isSeatedPoseRef.current ? sitY : standY;
    posRef.current.y += (targetY - posRef.current.y) * Math.min(1, dt * 10);
    rootRef.current.position.copy(posRef.current);

    // Roblox-style limb swing when walking, sitting posture on chairs, gentle reset when standing
    if (isWalkingRef.current) {
      walkPhaseRef.current += dt * 8;
      const swing = Math.sin(walkPhaseRef.current) * 0.55;
      if (leftArmRef.current) leftArmRef.current.rotation.x = swing;
      if (rightArmRef.current) rightArmRef.current.rotation.x = -swing;
      if (leftLegRef.current) leftLegRef.current.rotation.x = -swing;
      if (rightLegRef.current) rightLegRef.current.rotation.x = swing;
    } else if (isSeatedPoseRef.current) {
      const relax = Math.min(1, dt * 10);
      if (leftArmRef.current) {
        leftArmRef.current.rotation.x += (-0.52 - leftArmRef.current.rotation.x) * relax;
      }
      if (rightArmRef.current) {
        rightArmRef.current.rotation.x += (-0.52 - rightArmRef.current.rotation.x) * relax;
      }
      if (leftLegRef.current) {
        leftLegRef.current.rotation.x += (-1.48 - leftLegRef.current.rotation.x) * relax;
      }
      if (rightLegRef.current) {
        rightLegRef.current.rotation.x += (-1.48 - rightLegRef.current.rotation.x) * relax;
      }
    } else {
      const relax = Math.min(1, dt * 10);
      if (leftArmRef.current) leftArmRef.current.rotation.x *= 1 - relax;
      if (rightArmRef.current) rightArmRef.current.rotation.x *= 1 - relax;
      if (leftLegRef.current) leftLegRef.current.rotation.x *= 1 - relax;
      if (rightLegRef.current) rightLegRef.current.rotation.x *= 1 - relax;
    }
  });

  const initialFacing = staff.id === "may-abbott" ? Math.PI : 0;

  return (
    <group
      ref={rootRef}
      position={[staff.position[0], baseY + 0.08, staff.position[1]]}
      rotation={[0, initialFacing, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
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
      {/* Pulsing Ring */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
        <ringGeometry args={[0.68, 0.86, 32]} />
        <meshBasicMaterial
          color={selected || hovered ? "#f472b6" : staff.accentColor}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Roblox-style Articulated Legs */}
      <group ref={leftLegRef} position={[-0.12, 0.62, 0]}>
        <mesh position={[0, -0.31, 0]}>
          <boxGeometry args={[0.2, 0.62, 0.22]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
      </group>
      <group ref={rightLegRef} position={[0.12, 0.62, 0]}>
        <mesh position={[0, -0.31, 0]}>
          <boxGeometry args={[0.2, 0.62, 0.22]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
      </group>

      {/* Roblox-style Blocky Torso / Blazer + White Shirt */}
      <mesh position={[0, 0.96, 0]}>
        <boxGeometry args={[0.48, 0.66, 0.26]} />
        <meshStandardMaterial
          color={staff.outfitColor}
          emissive={selected || hovered ? staff.accentColor : "#000000"}
          emissiveIntensity={0.35}
        />
      </mesh>
      {/* Crisp White Shirt V-Front */}
      <mesh position={[0, 1.0, 0.135]}>
        <boxGeometry args={[0.16, 0.5, 0.02]} />
        <meshStandardMaterial color="#f8fafc" />
      </mesh>

      {/* Roblox-style Articulated Arms */}
      <group ref={leftArmRef} position={[-0.33, 1.22, 0]}>
        <mesh position={[0, -0.26, 0]}>
          <boxGeometry args={[0.16, 0.56, 0.2]} />
          <meshStandardMaterial color={staff.outfitColor} />
        </mesh>
        <mesh position={[0, -0.58, 0]}>
          <boxGeometry args={[0.15, 0.12, 0.18]} />
          <meshStandardMaterial color="#f5d0a9" />
        </mesh>
      </group>
      <group ref={rightArmRef} position={[0.33, 1.22, 0]}>
        <mesh position={[0, -0.26, 0]}>
          <boxGeometry args={[0.16, 0.56, 0.2]} />
          <meshStandardMaterial color={staff.outfitColor} />
        </mesh>
        <mesh position={[0, -0.58, 0]}>
          <boxGeometry args={[0.15, 0.12, 0.18]} />
          <meshStandardMaterial color="#f5d0a9" />
        </mesh>
      </group>

      {/* Roblox-style Blocky Head */}
      <group position={[0, 1.54, 0]}>
        <mesh>
          <boxGeometry args={[0.38, 0.38, 0.38]} />
          <meshStandardMaterial color="#f5d0a9" />
        </mesh>
        {/* Eyes */}
        {[-0.08, 0.08].map((ex, i) => (
          <mesh key={`eye-${i}`} position={[ex, 0.03, 0.195]}>
            <boxGeometry args={[0.045, 0.055, 0.015]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
        ))}
        {/* Subtle Smile */}
        <mesh position={[0, -0.07, 0.195]}>
          <boxGeometry args={[0.1, 0.025, 0.015]} />
          <meshStandardMaterial color="#78350f" />
        </mesh>

        {/* Glasses */}
        {staff.glasses && (
          <group position={[0, 0.03, 0.205]}>
            {[-0.08, 0.08].map((gx, i) => (
              <mesh key={`glass-${i}`} position={[gx, 0, 0]}>
                <boxGeometry args={[0.095, 0.065, 0.015]} />
                <meshStandardMaterial color="#1e293b" transparent opacity={0.45} />
              </mesh>
            ))}
            <mesh position={[0, 0.01, 0]}>
              <boxGeometry args={[0.06, 0.015, 0.015]} />
              <meshStandardMaterial color="#0f172a" />
            </mesh>
          </group>
        )}

        {/* Hair (Blocky Cap + Optional Long Hair) */}
        <mesh position={[0, 0.2, -0.01]}>
          <boxGeometry args={[0.41, 0.11, 0.41]} />
          <meshStandardMaterial color={staff.hairColor} roughness={0.7} />
        </mesh>
        {staff.longHair && (
          <>
            {[-0.2, 0.2].map((hx, i) => (
              <mesh key={`hair-side-${i}`} position={[hx, -0.1, -0.02]}>
                <boxGeometry args={[0.07, 0.48, 0.32]} />
                <meshStandardMaterial color={staff.hairColor} roughness={0.7} />
              </mesh>
            ))}
            <mesh position={[0, -0.18, -0.2]}>
              <boxGeometry args={[0.42, 0.66, 0.1]} />
              <meshStandardMaterial color={staff.hairColor} roughness={0.7} />
            </mesh>
          </>
        )}
      </group>

      {/* Streamlined Single High-Contrast Thought / Speech Bubble */}
      {!selected && (liveState?.speech || liveState?.thought || thought) && (
        <Html
          position={[0, 3.65, 0]}
          center
          distanceFactor={23}
          zIndexRange={[18, 0]}
          style={{ pointerEvents: "none" }}
        >
          <div
            className={`max-w-[260px] rounded-2xl border px-3 py-1.5 text-xs font-medium leading-snug shadow-2xl ${
              liveState?.speech
                ? "border-indigo-400/80 bg-slate-950/95 text-white"
                : "border-slate-500/70 bg-slate-900/95 text-slate-100"
            }`}
          >
            {liveState?.speech
              ? `💬 ${liveState.speech}`
              : `💭 ${liveState?.thought ?? thought}`}
          </div>
        </Html>
      )}

      {/* Floating Name Badge (always visible, never extends with role) */}
      <Html position={[0, 2.22, 0]} center distanceFactor={30} zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
        <div
          className={`flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold shadow-xl backdrop-blur-md ${
            selected || hovered
              ? "border-indigo-300 bg-indigo-600 text-white"
              : "border-indigo-400/60 bg-slate-950/90 text-slate-100"
          }`}
        >
          <span
            className="h-2 w-2 rounded-full animate-pulse"
            style={{ backgroundColor: staff.accentColor }}
          />
          {staff.name}
        </div>
      </Html>
    </group>
  );
}

const VISITOR_OUTFITS = [
  "#0284c7",
  "#7c3aed",
  "#059669",
  "#d97706",
  "#db2777",
  "#4f46e5",
  "#0d9488",
  "#dc2626",
];

function EventVisitor({
  index,
  navGrid,
  sharedPositions,
  playbackSpeed,
}: {
  index: number;
  navGrid: GroundNavGrid;
  sharedPositions: React.MutableRefObject<Map<number, [number, number]>>;
  playbackSpeed: PlaybackSpeed;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Mesh>(null);
  const rightLegRef = useRef<THREE.Mesh>(null);
  const leftArmRef = useRef<THREE.Mesh>(null);
  const rightArmRef = useRef<THREE.Mesh>(null);

  const posRef = useRef<[number, number]>([36.356, 6.2]);
  const pathRef = useRef<[number, number][]>([]);
  const pathIdxRef = useRef(0);
  const pauseTimerRef = useRef(index * 1.1);
  const strideRef = useRef(index * 0.9);
  const speed = 1.65 + (index % 3) * 0.18;
  const outfitColor = VISITOR_OUTFITS[index % VISITOR_OUTFITS.length];

  useEffect(() => {
    const start: [number, number] = [36.356, 6.2];
    posRef.current = start;
    sharedPositions.current.set(index, start);
    const goal = navGrid.pickRandomEventPoint();
    pathRef.current = navGrid.findPath(start, goal);
    pathIdxRef.current = 0;
    pauseTimerRef.current = index * 1.1;
  }, [navGrid, index, sharedPositions]);

  useFrame((_, delta) => {
    if (!groupRef.current || playbackSpeed === 0) return;
    const dt = Math.min(delta, 0.05) * playbackSpeed;

    if (pauseTimerRef.current > 0) {
      pauseTimerRef.current -= dt;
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
      pauseTimerRef.current = 2.0 + Math.random() * 3.0;
      const goal = navGrid.pickRandomEventPoint();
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

    // Gentle separation from nearby visitors
    let sepX = 0;
    let sepZ = 0;
    sharedPositions.current.forEach((other, otherIdx) => {
      if (otherIdx === index) return;
      const ox = cx - other[0];
      const oz = cz - other[1];
      const od = Math.hypot(ox, oz);
      if (od > 0.01 && od < 0.85) {
        const push = (0.85 - od) * 0.6;
        sepX += (ox / od) * push;
        sepZ += (oz / od) * push;
      }
    });

    const move = Math.min(dist, speed * dt);
    const nx = cx + (dx / dist) * move + sepX * dt * 0.35;
    const nz = cz + (dz / dist) * move + sepZ * dt * 0.35;
    posRef.current = [nx, nz];
    sharedPositions.current.set(index, [nx, nz]);

    groupRef.current.position.set(nx, 0, nz);
    const targetRot = Math.atan2(dx, dz);
    groupRef.current.rotation.y = targetRot;

    strideRef.current += dt * 7.5;
    const swing = Math.sin(strideRef.current) * 0.45;
    if (leftLegRef.current && rightLegRef.current) {
      leftLegRef.current.rotation.x = swing;
      rightLegRef.current.rotation.x = -swing;
    }
    if (leftArmRef.current && rightArmRef.current) {
      leftArmRef.current.rotation.x = -swing * 0.7;
      rightArmRef.current.rotation.x = swing * 0.7;
    }
  });

  return (
    <group ref={groupRef} position={[36.356, 0, 6.2]}>
      {/* Torso */}
      <mesh position={[0, 1.0, 0]}>
        <boxGeometry args={[0.36, 0.56, 0.22]} />
        <meshStandardMaterial color={outfitColor} />
      </mesh>
      {/* Head */}
      <mesh position={[0, 1.46, 0]}>
        <sphereGeometry args={[0.16, 12, 12]} />
        <meshStandardMaterial color="#e2b49a" />
      </mesh>
      {/* Hair */}
      <mesh position={[0, 1.54, -0.02]}>
        <sphereGeometry args={[0.165, 12, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
        <meshStandardMaterial color="#1e293b" />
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
      <mesh ref={leftArmRef} position={[-0.24, 1.0, 0]}>
        <boxGeometry args={[0.1, 0.46, 0.12]} />
        <meshStandardMaterial color={outfitColor} />
      </mesh>
      <mesh ref={rightArmRef} position={[0.24, 1.0, 0]}>
        <boxGeometry args={[0.1, 0.46, 0.12]} />
        <meshStandardMaterial color={outfitColor} />
      </mesh>
    </group>
  );
}

function EventVisitorCrowd({
  visitorCount,
  demoLayout,
  playbackSpeed,
}: {
  visitorCount: number;
  demoLayout: DemoLayoutPreset;
  playbackSpeed: PlaybackSpeed;
}) {
  const navGrid = useMemo(
    () => buildGroundFloorNavGrid(demoLayout),
    [demoLayout]
  );
  const sharedPositions = useRef<Map<number, [number, number]>>(new Map());

  if (visitorCount <= 0) return null;

  return (
    <group>
      {Array.from({ length: visitorCount }).map((_, idx) => (
        <EventVisitor
          key={`${demoLayout}-${idx}`}
          index={idx}
          navGrid={navGrid}
          sharedPositions={sharedPositions}
          playbackSpeed={playbackSpeed}
        />
      ))}
    </group>
  );
}

type RobotKind = "robo-dog" | "x2" | "a2" | "cleaner";

interface DemoRobotSpec {
  id: string;
  kind: RobotKind;
  start: [number, number];
  speed: number;
  primaryColor: string;
  accentColor: string;
  glowColor: string;
}

// Matches Asset Register: 1x D1 Robo Dog, 2x AgiBot X2, 1x AgiBot A2, 1x D5/C5 Cleaning Robot
const DEMO_ARENA_ROBOTS: DemoRobotSpec[] = [
  {
    id: "agibot-d1-dog",
    kind: "robo-dog",
    start: [8.5, -3.5],
    speed: 1.5,
    primaryColor: "#1e293b",
    accentColor: "#94a3b8",
    glowColor: "#f59e0b",
  },
  {
    id: "agibot-x2-1",
    kind: "x2",
    start: [2.0, -3.2],
    speed: 1.05,
    primaryColor: "#f8fafc",
    accentColor: "#64748b",
    glowColor: "#38bdf8",
  },
  {
    id: "agibot-x2-2",
    kind: "x2",
    start: [10.5, 2.8],
    speed: 1.0,
    primaryColor: "#f1f5f9",
    accentColor: "#475569",
    glowColor: "#22d3ee",
  },
  {
    id: "agibot-a2",
    kind: "a2",
    start: [5.0, -0.5],
    speed: 1.1,
    primaryColor: "#e2e8f0",
    accentColor: "#1e293b",
    glowColor: "#6366f1",
  },
  {
    id: "cleaner-d5",
    kind: "cleaner",
    start: [-2.0, 3.0],
    speed: 0.85,
    primaryColor: "#f8fafc",
    accentColor: "#334155",
    glowColor: "#10b981",
  },
];

function RoamingRobotUnit({
  spec,
  profile,
  index,
  navGrid,
  sharedPositions,
  selected,
  onSelect,
  playbackSpeed,
}: {
  spec: DemoRobotSpec;
  profile: AIStaffMember;
  index: number;
  navGrid: GroundNavGrid;
  sharedPositions: React.MutableRefObject<Map<number, [number, number]>>;
  selected: boolean;
  onSelect: () => void;
  playbackSpeed: PlaybackSpeed;
}) {
  const [hovered, setHovered] = useState(false);
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const legFL = useRef<THREE.Group>(null);
  const legFR = useRef<THREE.Group>(null);
  const legBL = useRef<THREE.Group>(null);
  const legBR = useRef<THREE.Group>(null);
  const brushRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Mesh>(null);
  const rightArmRef = useRef<THREE.Mesh>(null);

  const posRef = useRef<[number, number]>(spec.start);
  const pathRef = useRef<[number, number][]>([]);
  const pathIdxRef = useRef(0);
  const pauseTimerRef = useRef(index * 0.45);
  const phaseRef = useRef(index * 1.4);

  useEffect(() => {
    posRef.current = spec.start;
    sharedPositions.current.set(index, spec.start);
    if (groupRef.current) {
      groupRef.current.position.set(spec.start[0], 0, spec.start[1]);
    }
    const goal = navGrid.pickRandomDemoArenaPoint();
    pathRef.current = navGrid.findPath(spec.start, goal);
    pathIdxRef.current = 0;
    pauseTimerRef.current = index * 0.45;
  }, [navGrid, index, spec.start, sharedPositions]);

  useFrame(({ clock }, delta) => {
    if (ringRef.current) {
      const s = 1 + Math.sin(clock.getElapsedTime() * 2.5) * 0.08;
      ringRef.current.scale.set(s, s, 1);
    }
    if (!groupRef.current || playbackSpeed === 0) return;
    const dt = Math.min(delta, 0.05) * playbackSpeed;

    if (spec.kind === "cleaner" && brushRef.current && !selected) {
      brushRef.current.rotation.y += dt * 7.5;
    }

    if (selected || pauseTimerRef.current > 0) {
      if (!selected) pauseTimerRef.current -= dt;
      if (legFL.current && legFR.current && legBL.current && legBR.current) {
        legFL.current.rotation.x *= 0.85;
        legFR.current.rotation.x *= 0.85;
        legBL.current.rotation.x *= 0.85;
        legBR.current.rotation.x *= 0.85;
      }
      if (leftArmRef.current && rightArmRef.current) {
        leftArmRef.current.rotation.x *= 0.85;
        rightArmRef.current.rotation.x *= 0.85;
      }
      return;
    }

    const path = pathRef.current;
    if (pathIdxRef.current >= path.length) {
      pauseTimerRef.current =
        spec.kind === "cleaner"
          ? 0.4 + Math.random() * 0.7
          : 1.1 + Math.random() * 1.8;
      const goal = navGrid.pickRandomDemoArenaPoint();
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

    let sepX = 0;
    let sepZ = 0;
    sharedPositions.current.forEach((other, otherIdx) => {
      if (otherIdx === index) return;
      const ox = cx - other[0];
      const oz = cz - other[1];
      const od = Math.hypot(ox, oz);
      if (od > 0.01 && od < 1.0) {
        const push = (1.0 - od) * 0.75;
        sepX += (ox / od) * push;
        sepZ += (oz / od) * push;
      }
    });

    const move = Math.min(dist, spec.speed * dt);
    const nx = cx + (dx / dist) * move + sepX * dt * 0.35;
    const nz = cz + (dz / dist) * move + sepZ * dt * 0.35;
    posRef.current = [nx, nz];
    sharedPositions.current.set(index, [nx, nz]);

    groupRef.current.position.set(nx, 0, nz);
    groupRef.current.rotation.y = Math.atan2(dx, dz);

    phaseRef.current += dt * (spec.kind === "robo-dog" ? 11 : 7);
    const swing = Math.sin(phaseRef.current) * 0.42;

    if (spec.kind === "robo-dog") {
      if (legFL.current && legFR.current && legBL.current && legBR.current) {
        legFL.current.rotation.x = swing;
        legBR.current.rotation.x = swing;
        legFR.current.rotation.x = -swing;
        legBL.current.rotation.x = -swing;
      }
    } else if (spec.kind === "x2" || spec.kind === "a2") {
      if (legFL.current && legFR.current) {
        legFL.current.rotation.x = swing;
        legFR.current.rotation.x = -swing;
      }
      if (leftArmRef.current && rightArmRef.current) {
        leftArmRef.current.rotation.x = -swing * 0.65;
        rightArmRef.current.rotation.x = swing * 0.65;
      }
    }
  });

  const badgeY =
    spec.kind === "robo-dog"
      ? 0.95
      : spec.kind === "cleaner"
      ? 1.35
      : spec.kind === "x2"
      ? 1.85
      : 2.2;

  const renderRobotBody = () => {
    // 1. AgiBot D1 Max Wheel-Legged Quadruped (0.93m L x 0.48m W x 0.585m H, 41 kg, 12+4 DoF)
    if (spec.kind === "robo-dog") {
      return (
        <>
          {/* Industrial matte-black core chassis */}
          <mesh position={[0, 0.42, 0]}>
            <boxGeometry args={[0.36, 0.16, 0.88]} />
            <meshStandardMaterial color="#111827" metalness={0.55} roughness={0.4} />
          </mesh>
          {/* Silver/titanium top & side armor shell (0.48m total width) */}
          <mesh position={[0, 0.46, -0.02]}>
            <boxGeometry args={[0.42, 0.1, 0.72]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.65} roughness={0.3} />
          </mesh>
          {/* Top LiDAR / vision payload dome (top at ~0.585m) */}
          <mesh position={[0, 0.545, 0.22]}>
            <cylinderGeometry args={[0.065, 0.075, 0.08, 14]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          {/* Front stereo camera & amber LED status strip */}
          <mesh position={[0, 0.42, 0.45]}>
            <boxGeometry args={[0.24, 0.06, 0.025]} />
            <meshStandardMaterial
              color={spec.glowColor}
              emissive={spec.glowColor}
              emissiveIntensity={1.2}
            />
          </mesh>
          {/* 4 Wheel-Legged Limbs (hip actuator + articulated leg + motorized wheel at foot) */}
          {[
            { ref: legFL, x: -0.21, z: 0.31 },
            { ref: legFR, x: 0.21, z: 0.31 },
            { ref: legBL, x: -0.21, z: -0.31 },
            { ref: legBR, x: 0.21, z: -0.31 },
          ].map((leg, i) => (
            <group key={i} position={[leg.x, 0.38, leg.z]}>
              {/* Exposed silver hip actuator */}
              <mesh position={[0, 0.02, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.055, 0.055, 0.07, 12]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.75} roughness={0.25} />
              </mesh>
              {/* Articulated leg + motorized wheel */}
              <group ref={leg.ref}>
                <mesh position={[0, -0.14, 0]}>
                  <boxGeometry args={[0.075, 0.28, 0.085]} />
                  <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.4} />
                </mesh>
                {/* Motorized wheel at end of leg */}
                <mesh position={[0, -0.29, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.09, 0.09, 0.065, 16]} />
                  <meshStandardMaterial color="#0f172a" roughness={0.75} />
                </mesh>
                <mesh position={[0, -0.29, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.05, 0.05, 0.07, 12]} />
                  <meshStandardMaterial color="#94a3b8" metalness={0.7} roughness={0.3} />
                </mesh>
              </group>
            </group>
          ))}
        </>
      );
    }

    // 2. D5 / C5 Commercial Autonomous Cleaning Robot (0.55m W x 0.85m L x 0.85m H, 90L tank)
    if (spec.kind === "cleaner") {
      return (
        <>
          {/* Front low-profile scrubbing deck (0.55m scrubbing width) */}
          <mesh position={[0, 0.12, 0.18]}>
            <cylinderGeometry args={[0.275, 0.275, 0.2, 18]} />
            <meshStandardMaterial color={spec.accentColor} metalness={0.4} roughness={0.4} />
          </mesh>
          {/* Main upright 90L tank body */}
          <mesh position={[0, 0.43, -0.06]}>
            <boxGeometry args={[0.52, 0.72, 0.48]} />
            <meshStandardMaterial color={spec.primaryColor} metalness={0.25} roughness={0.35} />
          </mesh>
          {/* Glowing status LED strip */}
          <mesh position={[0, 0.56, 0.185]}>
            <boxGeometry args={[0.38, 0.04, 0.02]} />
            <meshStandardMaterial
              color={spec.glowColor}
              emissive={spec.glowColor}
              emissiveIntensity={1.0}
            />
          </mesh>
          {/* Integrated top LiDAR / vision dome (top at 0.85m) */}
          <mesh position={[0, 0.815, -0.02]}>
            <cylinderGeometry args={[0.14, 0.17, 0.07, 16]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          {/* Rear dual-chamber squeegee */}
          <mesh position={[0, 0.06, -0.34]}>
            <boxGeometry args={[0.56, 0.08, 0.08]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          {/* Dual rotating front side brushes */}
          <group ref={brushRef} position={[0, 0.03, 0.36]}>
            <mesh position={[-0.18, 0, 0]}>
              <boxGeometry args={[0.24, 0.025, 0.04]} />
              <meshStandardMaterial color={spec.glowColor} />
            </mesh>
            <mesh position={[0.18, 0, 0]}>
              <boxGeometry args={[0.24, 0.025, 0.04]} />
              <meshStandardMaterial color={spec.glowColor} />
            </mesh>
          </group>
        </>
      );
    }

    // 3. AgiBot X2 (1.31m H, ~36 kg) vs AgiBot A2 (1.72m H, ~69 kg)
    const isX2 = spec.kind === "x2";
    const scale = isX2 ? 0.824 : 1.095;

    return (
      <group scale={[scale, scale, scale]}>
        <mesh position={[0, 1.0, 0]}>
          <boxGeometry args={[0.36, 0.52, 0.22]} />
          <meshStandardMaterial color={spec.primaryColor} metalness={0.35} roughness={0.3} />
        </mesh>
        <mesh position={[0, 1.24, 0]}>
          <boxGeometry args={[0.44, 0.1, 0.24]} />
          <meshStandardMaterial color={spec.accentColor} metalness={0.5} roughness={0.35} />
        </mesh>
        <mesh position={[0, 1.04, 0.115]}>
          <cylinderGeometry args={[0.055, 0.055, 0.02, 12]} />
          <meshStandardMaterial
            color={spec.glowColor}
            emissive={spec.glowColor}
            emissiveIntensity={1.1}
          />
        </mesh>
        <mesh position={[0, 1.44, 0]}>
          <sphereGeometry args={isX2 ? [0.15, 14, 14] : [0.13, 14, 14]} />
          <meshStandardMaterial color="#0f172a" metalness={0.4} roughness={0.2} />
        </mesh>
        {isX2 ? (
          <>
            <mesh position={[-0.048, 1.45, 0.135]}>
              <sphereGeometry args={[0.025, 8, 8]} />
              <meshStandardMaterial color={spec.glowColor} emissive={spec.glowColor} emissiveIntensity={1.3} />
            </mesh>
            <mesh position={[0.048, 1.45, 0.135]}>
              <sphereGeometry args={[0.025, 8, 8]} />
              <meshStandardMaterial color={spec.glowColor} emissive={spec.glowColor} emissiveIntensity={1.3} />
            </mesh>
          </>
        ) : (
          <mesh position={[0, 1.45, 0.12]}>
            <boxGeometry args={[0.16, 0.05, 0.02]} />
            <meshStandardMaterial color={spec.glowColor} emissive={spec.glowColor} emissiveIntensity={1.25} />
          </mesh>
        )}
        <group ref={legFL} position={[-0.1, 0.42, 0]}>
          <mesh>
            <boxGeometry args={[0.12, 0.64, 0.14]} />
            <meshStandardMaterial color={spec.accentColor} />
          </mesh>
        </group>
        <group ref={legFR} position={[0.1, 0.42, 0]}>
          <mesh>
            <boxGeometry args={[0.12, 0.64, 0.14]} />
            <meshStandardMaterial color={spec.accentColor} />
          </mesh>
        </group>
        <mesh ref={leftArmRef} position={[-0.27, 0.98, 0]}>
          <boxGeometry args={[0.095, 0.48, 0.11]} />
          <meshStandardMaterial color={spec.primaryColor} />
        </mesh>
        <mesh ref={rightArmRef} position={[0.27, 0.98, 0]}>
          <boxGeometry args={[0.095, 0.48, 0.11]} />
          <meshStandardMaterial color={spec.primaryColor} />
        </mesh>
      </group>
    );
  };

  return (
    <group
      ref={groupRef}
      position={[spec.start[0], 0, spec.start[1]]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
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
      {/* Pulsing Ring */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
        <ringGeometry args={[0.45, 0.58, 28]} />
        <meshBasicMaterial
          color={selected || hovered ? "#f472b6" : spec.glowColor}
          side={THREE.DoubleSide}
        />
      </mesh>

      {renderRobotBody()}

      {/* Floating Name Badge */}
      <Html
        position={[0, badgeY, 0]}
        center
        distanceFactor={30}
        zIndexRange={[10, 0]}
        style={{ pointerEvents: "none" }}
      >
        <div
          className={`flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold shadow-xl backdrop-blur-md ${
            selected || hovered
              ? "border-indigo-300 bg-indigo-600 text-white"
              : "border-slate-600/80 bg-slate-950/90 text-slate-100"
          }`}
        >
          <span
            className="h-2 w-2 rounded-full animate-pulse"
            style={{ backgroundColor: spec.glowColor }}
          />
          {profile.name}
        </div>
      </Html>
    </group>
  );
}

function DemoArenaRobotFleet({
  demoLayout,
  selectedStaff,
  onSelectStaff,
  playbackSpeed,
}: {
  demoLayout: DemoLayoutPreset;
  selectedStaff: AIStaffMember | null;
  onSelectStaff: (staff: AIStaffMember) => void;
  playbackSpeed: PlaybackSpeed;
}) {
  const navGrid = useMemo(
    () => buildGroundFloorNavGrid(demoLayout),
    [demoLayout]
  );
  const sharedPositions = useRef<Map<number, [number, number]>>(new Map());

  if (demoLayout !== "layout4") return null;

  return (
    <group>
      {DEMO_ARENA_ROBOTS.map((spec, idx) => {
        const profile =
          DEMO_ROBOT_ROSTER.find((r) => r.id === spec.id) ??
          DEMO_ROBOT_ROSTER[0];
        return (
          <RoamingRobotUnit
            key={spec.id}
            spec={spec}
            profile={profile}
            index={idx}
            navGrid={navGrid}
            sharedPositions={sharedPositions}
            selected={selectedStaff?.id === profile.id}
            onSelect={() => onSelectStaff(profile)}
            playbackSpeed={playbackSpeed}
          />
        );
      })}
    </group>
  );
}

function DoorFrame({
  position,
  rotationY = 0,
  width = 1.3,
  isExterior = false,
}: {
  position: [number, number, number];
  rotationY?: number;
  width?: number;
  isExterior?: boolean;
}) {
  const color = isExterior ? "#10b981" : "#38bdf8";
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Clean Threshold Marker on Floor (raised cleanly above floor & walkway slabs) */}
      <mesh position={[0, 0.125, 0]}>
        <boxGeometry args={[width, 0.03, 0.28]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.55}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>
    </group>
  );
}

function CameraRig({
  floorMode,
  fullSite,
  cameraResetKey,
  level1BaseY,
  commandSeatActive,
  navMode,
  isTopDown,
  onExitTopDown,
}: {
  floorMode: FloorViewMode;
  fullSite: boolean;
  cameraResetKey: number;
  level1BaseY: number;
  commandSeatActive: boolean;
  navMode: NavMode;
  isTopDown: boolean;
  onExitTopDown: () => void;
}) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera, gl } = useThree();
  const targetPos = useRef(new THREE.Vector3(0, 32, 39));
  const targetLook = useRef(new THREE.Vector3(0, 0, 0));
  const isAnimating = useRef(false);
  const keysRef = useRef<Set<string>>(new Set());
  const [spacePanning, setSpacePanning] = useState(false);

  useEffect(() => {
    if (commandSeatActive && !fullSite && floorMode !== "level1") {
      // Seat inside Command Center facing East toward the 2x2 connected video wall
      targetLook.current.set(-13.32, 1.85, -4.8);
      targetPos.current.set(-15.95, 1.72, -4.8);
    } else if (isTopDown) {
      targetLook.current.set(0, floorMode === "all" ? level1BaseY * 0.25 : 0, 0);
      targetPos.current.set(0, fullSite ? 115 : 58, 0.5);
    } else if (fullSite) {
      targetLook.current.set(0, 0, -16);
      targetPos.current.set(0, 82, 72);
    } else if (floorMode === "level1" || floorMode === "ground") {
      targetLook.current.set(0, 0, 0);
      targetPos.current.set(0, 32, 39);
    } else {
      targetLook.current.set(0, level1BaseY * 0.45, 0);
      targetPos.current.set(0, 40, 54);
    }
    isAnimating.current = true;
  }, [floorMode, fullSite, cameraResetKey, level1BaseY, commandSeatActive, isTopDown]);

  const effectivePan = navMode === "pan" || spacePanning;

  // Imperatively sync mouseButtons & panSpeed on OrbitControls so Pan vs Orbit switches immediately
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    controls.mouseButtons = {
      LEFT: effectivePan ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: effectivePan ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN,
    };
    controls.panSpeed = effectivePan ? 1.6 : 1.0;
    controls.update();
  }, [effectivePan]);

  // Keyboard navigation (WASD / Arrows to glide, Q/E to rotate, Space to pan)
  useEffect(() => {
    const isTyping = () => {
      const tag = document.activeElement?.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTyping()) return;
      const k = e.key.toLowerCase();
      keysRef.current.add(k);
      if (e.code === "Space") setSpacePanning(true);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keysRef.current.delete(k);
      if (e.code === "Space") setSpacePanning(false);
    };
    const onBlur = () => {
      keysRef.current.clear();
      setSpacePanning(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  // Figma-style Trackpad Wheel in Pan mode: two-finger scroll pans XZ, pinch/Ctrl+scroll zooms
  useEffect(() => {
    if (navMode !== "pan" || commandSeatActive) return;
    const dom = gl.domElement;
    const onWheel = (e: WheelEvent) => {
      const controls = controlsRef.current;
      if (!controls) return;
      e.preventDefault();
      isAnimating.current = false;

      if (e.ctrlKey || e.metaKey) {
        const offset = camera.position.clone().sub(controls.target);
        const dist = offset.length();
        const factor = Math.exp(e.deltaY * 0.008);
        const nextDist = Math.max(6, Math.min(155, dist * factor));
        offset.setLength(nextDist);
        camera.position.copy(controls.target).add(offset);
        controls.update();
        return;
      }

      const dist = camera.position.distanceTo(controls.target);
      const panScale = Math.max(0.015, dist * 0.0014);
      const forward = new THREE.Vector3();
      camera.getWorldDirection(forward);
      forward.y = 0;
      if (forward.lengthSq() > 1e-6) forward.normalize();
      else forward.set(0, 0, -1);
      const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

      const move = new THREE.Vector3()
        .addScaledVector(right, e.deltaX * panScale)
        .addScaledVector(forward, -e.deltaY * panScale);
      camera.position.add(move);
      controls.target.add(move);
      controls.update();
    };
    dom.addEventListener("wheel", onWheel, { passive: false });
    return () => dom.removeEventListener("wheel", onWheel);
  }, [navMode, commandSeatActive, gl, camera]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    // Smooth WASD / Arrow / Q / E gliding
    if (!commandSeatActive && keysRef.current.size > 0) {
      const keys = keysRef.current;
      let moveZ = 0;
      let moveX = 0;
      if (keys.has("w") || keys.has("arrowup")) moveZ += 1;
      if (keys.has("s") || keys.has("arrowdown")) moveZ -= 1;
      if (keys.has("d") || keys.has("arrowright")) moveX += 1;
      if (keys.has("a") || keys.has("arrowleft")) moveX -= 1;

      if (moveX !== 0 || moveZ !== 0) {
        isAnimating.current = false;
        const speed = (keys.has("shift") ? 36 : 18) * delta;
        const forward = new THREE.Vector3();
        camera.getWorldDirection(forward);
        forward.y = 0;
        if (forward.lengthSq() > 1e-6) forward.normalize();
        else forward.set(0, 0, -1);
        const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

        const move = new THREE.Vector3()
          .addScaledVector(forward, moveZ)
          .addScaledVector(right, moveX)
          .normalize()
          .multiplyScalar(speed);
        camera.position.add(move);
        controls.target.add(move);
        controls.update();
      }

      const rotDir = (keys.has("q") ? 1 : 0) - (keys.has("e") ? 1 : 0);
      if (rotDir !== 0) {
        isAnimating.current = false;
        const angle = rotDir * 1.4 * delta;
        const offset = camera.position.clone().sub(controls.target);
        offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
        camera.position.copy(controls.target).add(offset);
        controls.update();
      }
    }

    if (!isAnimating.current) return;
    const step = Math.min(1, delta * 4);
    camera.position.lerp(targetPos.current, step);
    controls.target.lerp(targetLook.current, step);
    controls.update();

    if (
      camera.position.distanceTo(targetPos.current) < 0.25 &&
      controls.target.distanceTo(targetLook.current) < 0.25
    ) {
      isAnimating.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      screenSpacePanning={false}
      enableZoom={navMode === "orbit" || commandSeatActive}
      panSpeed={effectivePan ? 1.6 : 1.0}
      mouseButtons={{
        LEFT: effectivePan ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: effectivePan ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN,
      }}
      maxPolarAngle={Math.PI / 2 - 0.05}
      minDistance={commandSeatActive ? 0.5 : 6}
      maxDistance={155}
      onStart={() => {
        isAnimating.current = false;
      }}
      onChange={() => {
        if (isTopDown && !isAnimating.current && controlsRef.current) {
          if (controlsRef.current.getPolarAngle() > 0.25) {
            onExitTopDown();
          }
        }
      }}
    />
  );
}

function ExteriorSite() {
  const { siteGeo, buildingGeo, westRoadGeo, orangeLineObj } = React.useMemo(() => {
    // Accurate Orange Parcel Polygon with full clearance around IEO Hub & loop road
    const parcelPts: [number, number][] = [
      [-62, -28],
      [46, -28],
      [46, 68],
      [-8, 68],
    ];
    const siteShape = new THREE.Shape();
    siteShape.moveTo(parcelPts[0][0], parcelPts[0][1]);
    parcelPts.slice(1).forEach(([x, y]) => siteShape.lineTo(x, y));
    siteShape.closePath();
    const sGeo = new THREE.ShapeGeometry(siteShape);

    // Main Building Footprint behind IEO Hub (transparent volume, inset clear of all 4 loop driveways)
    const bShape = new THREE.Shape();
    bShape.moveTo(-22, 8);
    bShape.lineTo(32, 8);
    bShape.lineTo(32, 50);
    bShape.lineTo(-3, 50);
    bShape.closePath();
    const bGeo = new THREE.ExtrudeGeometry(bShape, {
      depth: 8.4,
      bevelEnabled: false,
    });

    // Diagonal West Driveway hugging the West orange perimeter line (-8,-68) to (-62,28) with no gap
    const wrShape = new THREE.Shape();
    wrShape.moveTo(-55.55, -16.8);
    wrShape.lineTo(-50.55, -16.8);
    wrShape.lineTo(-8.19, 58.5);
    wrShape.lineTo(-13.19, 58.5);
    wrShape.closePath();
    const wrGeo = new THREE.ShapeGeometry(wrShape);

    // Orange Perimeter with wide IN/OUT Gate Opening (x = 20.5..28.5 at z = 28)
    const outlinePts = [
      new THREE.Vector3(28.5, 0.08, 28),
      new THREE.Vector3(46, 0.08, 28),
      new THREE.Vector3(46, 0.08, -68),
      new THREE.Vector3(-8, 0.08, -68),
      new THREE.Vector3(-62, 0.08, 28),
      new THREE.Vector3(20.5, 0.08, 28),
    ];
    const oGeo = new THREE.BufferGeometry().setFromPoints(outlinePts);
    const oLine = new THREE.Line(
      oGeo,
      new THREE.LineBasicMaterial({ color: "#f97316" })
    );

    return {
      siteGeo: sGeo,
      buildingGeo: bGeo,
      westRoadGeo: wrGeo,
      orangeLineObj: oLine,
    };
  }, []);

  return (
    <group>
      {/* Full Compound Asphalt Parcel */}
      <mesh
        geometry={siteGeo}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.14, 0]}
      >
        <meshStandardMaterial color="#090d16" />
      </mesh>

      {/* Orange Site Boundary Perimeter (open at IN/OUT gate) */}
      <primitive object={orangeLineObj} />

      {/* Transparent Building Footprint behind IEO Hub */}
      <mesh
        geometry={buildingGeo}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.05, 0]}
      >
        <meshStandardMaterial
          color="#1e293b"
          transparent
          opacity={0.07}
          depthWrite={false}
        />
      </mesh>

      {/* Full-Loop Driveway (Front -> East -> North -> Diagonal West -> Front/Exit) */}
      {/* Front East-West Driveway (connects flush from Diagonal West Driveway to East Driveway) */}
      <mesh position={[-8.275, -0.09, 14.5]}>
        <boxGeometry args={[94.55, 0.04, 4.6]} />
        <meshStandardMaterial color="#151c2c" />
      </mesh>
      {/* East Driveway */}
      <mesh position={[36.5, -0.09, -21]}>
        <boxGeometry args={[5.0, 0.04, 75]} />
        <meshStandardMaterial color="#151c2c" />
      </mesh>
      {/* North Driveway (behind building) */}
      <mesh position={[14.5, -0.09, -56]}>
        <boxGeometry args={[49, 0.04, 5.0]} />
        <meshStandardMaterial color="#151c2c" />
      </mesh>
      {/* Diagonal West Driveway (no parking on West side of building) */}
      <mesh
        geometry={westRoadGeo}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.09, 0]}
      >
        <meshStandardMaterial color="#151c2c" />
      </mesh>
      {/* IN/OUT Gate Apron */}
      <mesh position={[24.5, -0.09, 22.0]}>
        <boxGeometry args={[7.5, 0.04, 12.0]} />
        <meshStandardMaterial color="#151c2c" />
      </mesh>
      {/* IN / OUT Center Lane Divider Line */}
      <mesh position={[24.5, -0.06, 22.0]}>
        <boxGeometry args={[0.12, 0.02, 11.4]} />
        <meshStandardMaterial color="#f59e0b" />
      </mesh>

      {/* Dual Vehicle Boom Gates (IN on East lane, OUT on West lane) */}
      <group position={[24.5, 0, 25.5]}>
        {/* Center median island */}
        <mesh position={[0, 0.14, 0]}>
          <boxGeometry args={[0.7, 0.28, 3.2]} />
          <meshStandardMaterial color="#334155" />
        </mesh>
        {/* IN Boom Gate (East lane, x = +0.25 .. +3.55) */}
        <mesh position={[0.2, 0.55, 0.4]}>
          <boxGeometry args={[0.32, 1.1, 0.36]} />
          <meshStandardMaterial color="#f97316" metalness={0.4} roughness={0.35} />
        </mesh>
        <mesh position={[0.2, 1.14, 0.4]}>
          <boxGeometry args={[0.24, 0.08, 0.24]} />
          <meshStandardMaterial color="#10b981" emissive="#10b981" emissiveIntensity={1.1} />
        </mesh>
        {/* Striped IN barrier arm */}
        {Array.from({ length: 6 }).map((_, i) => (
          <mesh key={`in-arm-${i}`} position={[0.62 + i * 0.52, 0.92, 0.4]}>
            <boxGeometry args={[0.48, 0.08, 0.06]} />
            <meshStandardMaterial color={i % 2 === 0 ? "#ef4444" : "#f8fafc"} />
          </mesh>
        ))}

        {/* OUT Boom Gate (West lane, x = -0.25 .. -3.55) */}
        <mesh position={[-0.2, 0.55, -0.4]}>
          <boxGeometry args={[0.32, 1.1, 0.36]} />
          <meshStandardMaterial color="#f97316" metalness={0.4} roughness={0.35} />
        </mesh>
        <mesh position={[-0.2, 1.14, -0.4]}>
          <boxGeometry args={[0.24, 0.08, 0.24]} />
          <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={1.0} />
        </mesh>
        {/* Striped OUT barrier arm */}
        {Array.from({ length: 6 }).map((_, i) => (
          <mesh key={`out-arm-${i}`} position={[-0.62 - i * 0.52, 0.92, -0.4]}>
            <boxGeometry args={[0.48, 0.08, 0.06]} />
            <meshStandardMaterial color={i % 2 === 0 ? "#ef4444" : "#f8fafc"} />
          </mesh>
        ))}
      </group>

      {/* Pedestrian Walkway from Outside Perimeter through Turnstile to Guardhouse */}
      <mesh position={[18.8, -0.07, 25.0]}>
        <boxGeometry args={[2.2, 0.03, 6.8]} />
        <meshStandardMaterial color="#1e293b" />
      </mesh>

      {/* Pedestrian Access Turnstile Gate (2-lane flap/tripod turnstiles from outside) */}
      <group position={[18.8, 0, 26.2]}>
        {/* Turnstile shelter canopy */}
        <mesh position={[0, 2.35, 0]}>
          <boxGeometry args={[2.6, 0.1, 1.8]} />
          <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.35} />
        </mesh>
        {[-1.15, 1.15].map((px, i) => (
          <mesh key={`ts-post-${i}`} position={[px, 1.18, 0]}>
            <boxGeometry args={[0.1, 2.35, 0.1]} />
            <meshStandardMaterial color="#475569" metalness={0.6} />
          </mesh>
        ))}
        {/* 3 stainless-steel turnstile cabinets forming 2 pedestrian lanes */}
        {[-0.85, 0, 0.85].map((cx, i) => (
          <group key={`ts-cab-${i}`} position={[cx, 0.52, 0]}>
            <mesh>
              <boxGeometry args={[0.22, 1.04, 1.25]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.7} roughness={0.25} />
            </mesh>
            {/* Glowing cyan QR / badge reader top */}
            <mesh position={[0, 0.54, 0.42]}>
              <boxGeometry args={[0.14, 0.03, 0.18]} />
              <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={1.1} />
            </mesh>
          </group>
        ))}
        {/* Translucent barrier flaps in both lanes */}
        {[-0.425, 0.425].map((fx, i) => (
          <mesh key={`ts-flap-${i}`} position={[fx, 0.56, 0]}>
            <boxGeometry args={[0.56, 0.72, 0.04]} />
            <meshStandardMaterial
              color="#38bdf8"
              transparent
              opacity={0.35}
              roughness={0.1}
            />
          </mesh>
        ))}
      </group>

      {/* Zebra Crossing (from Guardhouse up to Front Walkway) */}
      <group position={[18.8, -0.06, 13.5]}>
        {Array.from({ length: 8 }).map((_, i) => (
          <mesh key={`zebra-${i}`} position={[0, 0, -3.5 + i * 1.0]}>
            <boxGeometry args={[2.2, 0.03, 0.48]} />
            <meshStandardMaterial color="#e2e8f0" />
          </mesh>
        ))}
      </group>

      {/* Guardhouse / Security Post (beside IN/OUT Gate & Turnstile) */}
      <group position={[18.8, 0, 20.5]}>
        <mesh position={[0, 1.2, 0]}>
          <boxGeometry args={[3.4, 2.4, 3.4]} />
          <meshStandardMaterial color="#1e293b" />
        </mesh>
        {/* Wraparound observation glass */}
        <mesh position={[0, 1.45, 0]}>
          <boxGeometry args={[3.44, 0.9, 2.8]} />
          <meshStandardMaterial color="#38bdf8" transparent opacity={0.28} roughness={0.1} />
        </mesh>
        <mesh position={[0, 2.48, 0]}>
          <boxGeometry args={[4.1, 0.16, 4.1]} />
          <meshStandardMaterial color="#334155" />
        </mesh>
      </group>

      {/* Front Building Parking Bays (Bays 1-21 + OKU along South wall) */}
      {Array.from({ length: 16 }).map((_, i) => (
        <mesh key={`fp-${i}`} position={[-25 + i * 2.5, -0.06, 9.9]}>
          <boxGeometry args={[2.0, 0.03, 3.2]} />
          <meshStandardMaterial color="#1e293b" />
        </mesh>
      ))}
      {/* OKU Parking Bay */}
      <mesh position={[15.8, -0.06, 9.9]}>
        <boxGeometry args={[2.4, 0.03, 3.2]} />
        <meshStandardMaterial color="#2563eb" />
      </mesh>

      {/* EV Charging Bays (2x beside Guardhouse) */}
      {[12.4, 15.0].map((ex, i) => (
        <mesh key={`ev-${i}`} position={[ex, -0.06, 20.5]}>
          <boxGeometry args={[2.2, 0.03, 3.4]} />
          <meshStandardMaterial color="#7c3aed" />
        </mesh>
      ))}

      {/* TNB Sub-Station & Transformer Utility Block (South-West) */}
      <group position={[-22.5, 0, 21.2]}>
        {[-6.4, -3.2, 0, 3.2, 6.4].map((tx, i) => (
          <mesh key={`tnb-${i}`} position={[tx, 1.35, 0]}>
            <boxGeometry args={[2.9, 2.7, 3.6]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
        ))}
      </group>

      {/* Bays 22-27: Event Setup Parking (South-West, Yellow) */}
      {Array.from({ length: 6 }).map((_, i) => (
        <mesh key={`evt-w-${i}`} position={[-42.5 + i * 1.8, -0.06, 21.5]}>
          <boxGeometry args={[1.5, 0.03, 3.2]} />
          <meshStandardMaterial color="#ca8a04" />
        </mesh>
      ))}

      {/* Bays 28-33: Staff Parking (South-West inside compound beside Event Setup, Purple) */}
      {Array.from({ length: 6 }).map((_, i) => (
        <mesh key={`staff-p-${i}`} position={[-55.0 + i * 1.8, -0.06, 21.5]}>
          <boxGeometry args={[1.5, 0.03, 3.2]} />
          <meshStandardMaterial color="#7e22ce" />
        </mesh>
      ))}

      {/* Bays 34-44: Partners (North Top Strip Left, Cyan) */}
      {Array.from({ length: 11 }).map((_, i) => (
        <mesh key={`north-p-${i}`} position={[9.5 + i * 1.7, -0.06, -63.5]}>
          <boxGeometry args={[1.4, 0.03, 3.2]} />
          <meshStandardMaterial color="#0284c7" />
        </mesh>
      ))}

      {/* Bays 45-51: CXOs & Advisory Panel (North Top Strip Right, Sky Blue) */}
      {Array.from({ length: 7 }).map((_, i) => (
        <mesh key={`north-cxo-${i}`} position={[28.2 + i * 1.4, -0.06, -63.5]}>
          <boxGeometry args={[1.15, 0.03, 3.2]} />
          <meshStandardMaterial color="#0ea5e9" />
        </mesh>
      ))}

      {/* Bays 52-57: CXOs (North-East Inner Strip, Orange) */}
      {Array.from({ length: 6 }).map((_, i) => (
        <mesh key={`ne-cxo-${i}`} position={[31.5, -0.06, -48 + i * 2.2]}>
          <boxGeometry args={[2.8, 0.03, 1.8]} />
          <meshStandardMaterial color="#ea580c" />
        </mesh>
      ))}

      {/* Bays 58-60: Event Setup (North-East Inner Strip, Yellow) */}
      {Array.from({ length: 3 }).map((_, i) => (
        <mesh key={`ne-evt-${i}`} position={[31.5, -0.06, -34 + i * 2.2]}>
          <boxGeometry args={[2.8, 0.03, 1.8]} />
          <meshStandardMaterial color="#ca8a04" />
        </mesh>
      ))}

      {/* Bays 61-69: MCMC & Partners (East Perimeter Strip, Blue) */}
      {Array.from({ length: 9 }).map((_, i) => (
        <mesh key={`east-p-${i}`} position={[42.5, -0.06, -36 + i * 4.5]}>
          <boxGeometry args={[2.8, 0.03, 3.4]} />
          <meshStandardMaterial color="#0284c7" />
        </mesh>
      ))}

      {/* Bays 70-73: VIP (South-East, Red) */}
      {Array.from({ length: 4 }).map((_, i) => (
        <mesh key={`vip-p-${i}`} position={[41.5, -0.06, 15.5 + i * 2.1]}>
          <boxGeometry args={[3.2, 0.03, 1.7]} />
          <meshStandardMaterial color="#dc2626" />
        </mesh>
      ))}

      {/* Landscaped Green Islands & Trees (South-Center) */}
      <mesh position={[0, -0.05, 22.8]}>
        <boxGeometry args={[18, 0.12, 2.4]} />
        <meshStandardMaterial color="#14532d" />
      </mesh>
      {[-6.5, -2.5, 2.0, 6.5].map((gx, i) => (
        <group key={`tree-${i}`} position={[gx, 0, 22.8]}>
          <mesh position={[0, 0.6, 0]}>
            <cylinderGeometry args={[0.15, 0.2, 1.2, 8]} />
            <meshStandardMaterial color="#78350f" />
          </mesh>
          <mesh position={[0, 1.6, 0]}>
            <sphereGeometry args={[0.85, 12, 12]} />
            <meshStandardMaterial color="#16a34a" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function IeoHubSolidBlock({ onClick }: { onClick: () => void }) {
  const [hovered, setHovered] = useState(false);

  return (
    <group position={[0, 4.1, 0]}>
      <mesh
        onClick={(e) => {
          e.stopPropagation();
          onClick();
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
        <boxGeometry args={[76.2, 8.2, 13.6]} />
        <meshStandardMaterial
          color={hovered ? "#312e81" : "#1e293b"}
          emissive={hovered ? "#6366f1" : "#1e3a8a"}
          emissiveIntensity={hovered ? 0.45 : 0.15}
        />
      </mesh>
      <lineSegments>
        <edgesGeometry args={[new THREE.BoxGeometry(76.2, 8.2, 13.6)]} />
        <lineBasicMaterial color={hovered ? "#a5b4fc" : "#38bdf8"} />
      </lineSegments>
    </group>
  );
}

function getModularRoomConfig(
  room: HubRoom,
  demoLayout: DemoLayoutPreset
): HubRoom {
  if (demoLayout === "layout1") return room;

  if (room.id === "gf-demo-area-1") {
    if (demoLayout === "layout2") return { ...room, openWalls: ["west"] };
    if (demoLayout === "layout3") return { ...room, openWalls: ["north"] };
    if (demoLayout === "layout4") return { ...room, openWalls: ["north", "west"] };
  }
  if (room.id === "gf-demo-area-2") {
    if (demoLayout === "layout2") return { ...room, openWalls: ["east"] };
    if (demoLayout === "layout3") return { ...room, openWalls: ["north", "east", "west"] };
    if (demoLayout === "layout4") return { ...room, openWalls: ["north", "east", "west"] };
  }
  if (room.id === "gf-pantry") {
    if (demoLayout === "layout3" || demoLayout === "layout4") {
      return { ...room, openWalls: ["north", "east"] };
    }
  }
  if (room.id === "gf-open-demo-area") {
    if (demoLayout === "layout3" || demoLayout === "layout4") {
      return {
        ...room,
        openWalls: ["east", "south"],
        doorways: [
          { wall: "west", offset: -1.25, width: 1.3 },
          { wall: "west", offset: 2.0, width: 2.5 },
        ],
      };
    }
  }
  return room;
}

export function HubScene({
  floorMode,
  fullSite,
  demoLayout,
  visitorCount,
  cameraResetKey,
  navMode,
  isTopDown,
  onExitTopDown,
  onExitFullSite,
  selectedRoom,
  onSelectRoom,
  selectedStaff,
  onSelectStaff,
  activeZoneFilter,
  telemetryLayers,
  weather,
  droneMission,
  droneDeployed,
  roomBasMap,
  selectedCamera,
  onSelectCamera,
  playbackSpeed,
  agentLiveMap,
  wargameActive,
  shuttleLoopEnabled,
  vendorNpcs,
  wargameIncidents,
  commandSeatActive,
  onToggleTelemetryLayer,
  onChangeWeather,
  onChangeDroneMission,
  onToggleDroneDeploy,
  onCutAllEnergyWaste,
  onOpenFullSite,
  onExitCommandSeat,
}: HubSceneProps) {
  const showGround =
    !commandSeatActive &&
    !fullSite &&
    (floorMode === "all" || floorMode === "ground");
  const showLevel1 =
    !commandSeatActive &&
    !fullSite &&
    (floorMode === "all" || floorMode === "level1");
  const commandRoom = useMemo(
    () => GROUND_FLOOR_ROOMS.find((r) => r.id === "gf-command-center") ?? null,
    []
  );
  const level1NavGrid = useMemo(() => buildLevel1NavGrid(), []);
  const level1BaseY = floorMode === "all" ? EXPLODED_LEVEL_1_Y : 0;
  const skyColor =
    weather === "storm"
      ? "#03060d"
      : weather === "overcast"
      ? "#050914"
      : "#060a12";
  const sunIntensity =
    weather === "storm" ? 0.55 : weather === "overcast" ? 0.8 : 1.1;

  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      camera={{ position: [0, 28, 34], fov: 45 }}
      className="h-full w-full bg-[#060a12]"
    >
      <color attach="background" args={[skyColor]} />
      <fog attach="fog" args={[skyColor, 140, 290]} />

      <ambientLight intensity={weather === "storm" ? 0.45 : 0.65} />
      <hemisphereLight args={["#93c5fd", "#0f172a", weather === "storm" ? 0.45 : 0.7]} />
      <directionalLight position={[25, 45, 25]} intensity={sunIntensity} />
      <directionalLight position={[-25, 25, -20]} intensity={0.45} color="#818cf8" />

      {/* Architectural Grid (hidden in isolated Command Center room) */}
      {!commandSeatActive && (
        <gridHelper args={[110, 55, "#1e293b", "#0f172a"]} position={[0, -0.18, 6]} />
      )}

      {/* ISOLATED COMMAND CENTER ROOM VIEW ("just me and that room") */}
      {commandSeatActive && commandRoom && (
        <group>
          <RoomMesh
            room={commandRoom}
            baseY={0}
            wallHeight={WALL_HEIGHT_GF}
            isSelected={false}
            isDimmed={false}
            transparentFloor={false}
            demoLayout={demoLayout}
            onSelect={() => {}}
          />
          <DoorFrame position={[-15.62, 0, -2.8]} width={1.2} />
          <CommandCenterVideoWall
            active
            telemetryLayers={telemetryLayers}
            onToggleTelemetryLayer={onToggleTelemetryLayer}
            weather={weather}
            onChangeWeather={onChangeWeather}
            droneMission={droneMission}
            onChangeDroneMission={onChangeDroneMission}
            droneDeployed={droneDeployed}
            onToggleDroneDeploy={onToggleDroneDeploy}
            roomBasMap={roomBasMap}
            onCutAllEnergyWaste={onCutAllEnergyWaste}
            visitorCount={visitorCount}
            onOpenFullSite={onOpenFullSite}
            onExitSeat={onExitCommandSeat}
          />
        </group>
      )}

      {/* FULL SITE OVERVIEW (Exterior + Solid Clickable IEO Hub Block) */}
      {!commandSeatActive && fullSite && (
        <>
          <ExteriorSite />
          <IeoHubSolidBlock
            onClick={() => {
              document.body.style.cursor = "auto";
              onExitFullSite();
            }}
          />
          <FullSiteShuttleLoop
            active={wargameActive && shuttleLoopEnabled}
            fullSite={fullSite}
            playbackSpeed={playbackSpeed}
          />
        </>
      )}

      {/* GROUND FLOOR (LEVEL 0 — IEO HUB) */}
      {showGround && (
        <group>
          {/* Base Footprint (76.2m x 13.6m CAD + margin) */}
          <mesh position={[0, -0.08, 0]}>
            <boxGeometry args={[77.2, 0.14, 14.6]} />
            <meshStandardMaterial color="#0b1220" />
          </mesh>

          {GROUND_FLOOR_ROOMS.map((rawRoom) => {
            const room = applyModularRoomConfig(rawRoom, demoLayout);
            return (
              <RoomMesh
                key={room.id}
                room={room}
                baseY={0}
                wallHeight={WALL_HEIGHT_GF}
                isSelected={selectedRoom?.id === room.id}
                isDimmed={
                  activeZoneFilter !== null && room.zone !== activeZoneFilter
                }
                transparentFloor={false}
                demoLayout={demoLayout}
                onSelect={onSelectRoom}
              />
            );
          })}

          {/* Space Config #3: Extended sliding glass divider wall between Demo Area 1 & 2 up to North wall of Open Demo Area */}
          {demoLayout === "layout3" && (
            <group position={[3.872, 0, -3.55]}>
              <mesh position={[0, WALL_HEIGHT_GF - 0.06, 0]}>
                <boxGeometry args={[0.14, 0.12, 6.5]} />
                <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.3} />
              </mesh>
              <mesh position={[0, 0.035, 0]}>
                <boxGeometry args={[0.14, 0.07, 6.5]} />
                <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.3} />
              </mesh>
              <mesh position={[0, WALL_HEIGHT_GF / 2, 0]}>
                <boxGeometry args={[0.06, WALL_HEIGHT_GF - 0.19, 6.5]} />
                <meshStandardMaterial
                  color="#93c5fd"
                  transparent
                  opacity={0.24}
                  roughness={0.08}
                  metalness={0.18}
                  depthWrite={false}
                />
              </mesh>
              {Array.from({ length: 6 }).map((_, mIdx) => (
                <mesh key={`div-mullion-${mIdx}`} position={[0, WALL_HEIGHT_GF / 2, -3.25 + mIdx * 1.3]}>
                  <boxGeometry args={[0.14, WALL_HEIGHT_GF, 0.06]} />
                  <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.35} />
                </mesh>
              ))}
            </group>
          )}

          {/* West & East 2-Flight Staircases (hidden until clicked) */}
          <Staircase
            position={[-16.666, 0, 2.8]}
            totalHeight={floorMode === "all" ? EXPLODED_LEVEL_1_Y : 4.2}
            width={1.7}
            forceVisible={selectedRoom?.id === "l1-west-stairwell"}
          />
          <Staircase
            position={[16.965, 0, 3.25]}
            totalHeight={floorMode === "all" ? EXPLODED_LEVEL_1_Y : 4.2}
            width={1.7}
            forceVisible={selectedRoom?.id === "l1-east-stairwell"}
          />

          {/* Existing Utility Room (352 sqft — bottom-left CAD cutout, Grid 1-2) */}
          <group position={[-34.215, 0, 4.0]}>
            <mesh position={[0, 0.05, 0]}>
              <boxGeometry args={[7.77, 0.1, 5.6]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
            <lineSegments position={[0, 1.8, 0]}>
              <edgesGeometry args={[new THREE.BoxGeometry(7.77, 3.6, 5.6)]} />
              <lineBasicMaterial color="#475569" transparent opacity={0.4} />
            </lineSegments>
          </group>

          {/* Spine Corridor, Test Lab Access Bay & Passage Behind Storage Room 2 */}
          <mesh position={[-19.2, 0.04, -1.55]}>
            <boxGeometry args={[22.2, 0.08, 2.5]} />
            <meshStandardMaterial color="#172554" transparent opacity={0.65} />
          </mesh>
          <mesh position={[-24.285, 0.04, 3.25]}>
            <boxGeometry args={[3.0, 0.08, 7.1]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          <mesh position={[-14.139, 0.04, 5.85]}>
            <boxGeometry args={[1.904, 0.08, 1.9]} />
            <meshStandardMaterial color="#172554" transparent opacity={0.65} />
          </mesh>
          {/* South wall closing the passage behind Storage Room 2 */}
          <mesh position={[-14.139, WALL_HEIGHT_GF / 2, 6.8]}>
            <boxGeometry args={[1.904, WALL_HEIGHT_GF, 0.08]} />
            <meshStandardMaterial color="#1e293b" transparent opacity={0.3} depthWrite={false} />
          </mesh>

          {/* Exterior Exit Doors along South Facade (76.2m x 13.6m CAD) */}
          <DoorFrame position={[36.356, 0, 6.75]} width={2.2} isExterior />
          <DoorFrame position={[16.965, 0, 6.75]} width={1.4} isExterior />
          <DoorFrame position={[-10.341, 0, 6.75]} width={1.8} isExterior />
          <DoorFrame position={[-24.285, 0, 6.75]} width={1.6} isExterior />

          {/* Interior Doors & Zone Connections (CAD) */}
          {/* Open Demo Area -> Demo Area 1 & 2 (modular doors fold away with the North modular walls in Config #3 & #4) */}
          {(demoLayout === "layout1" || demoLayout === "layout2") && (
            <>
              <DoorFrame position={[13.056, 0, -0.3]} width={1.8} />
              <DoorFrame position={[-5.312, 0, -0.3]} width={1.8} />
            </>
          )}
          {/* Storage 1, Unisex Toilet, East Stairs -> Demo Area 1 */}
          <DoorFrame position={[15.239, 0, 5.6]} rotationY={Math.PI / 2} width={1.2} />
          <DoorFrame position={[20.55, 0, -0.3]} width={1.1} />
          <DoorFrame position={[21.9, 0, -0.3]} width={1.1} />
          {/* Spine Corridor -> North Rooms & 8 Pax Meeting Room -> Open Demo */}
          <DoorFrame position={[-7.495, 0, -4.8]} rotationY={Math.PI / 2} width={1.3} />
          <DoorFrame position={[-15.62, 0, -2.8]} width={1.2} />
          <DoorFrame position={[-17.05, 0, -2.8]} width={1.2} />
          <DoorFrame position={[-25.62, 0, -2.8]} width={1.1} />
          <DoorFrame position={[-26.95, 0, -2.8]} width={1.1} />
          {/* Solid North Walls enclosing Ground Floor Staircases (exterior access only, aligned at z = -0.3) */}
          <mesh position={[-16.666, WALL_HEIGHT_GF / 2, -0.3]}>
            <boxGeometry args={[3.15, WALL_HEIGHT_GF, 0.08]} />
            <meshStandardMaterial color="#1e293b" transparent opacity={0.3} depthWrite={false} />
          </mesh>
          <mesh position={[16.965, WALL_HEIGHT_GF / 2, -0.3]}>
            <boxGeometry args={[3.451, WALL_HEIGHT_GF, 0.08]} />
            <meshStandardMaterial color="#1e293b" transparent opacity={0.3} depthWrite={false} />
          </mesh>

          {/* Spine Corridor -> South Rooms (Storage 2, Test Bay, Staircase 2 passage) */}
          <DoorFrame position={[-14.139, 0, -0.3]} width={1.1} />
          <DoorFrame position={[-15.091, 0, 5.85]} rotationY={Math.PI / 2} width={1.2} />
          <DoorFrame position={[-24.285, 0, -0.3]} width={1.5} />
          {/* Test Labs 1-4 -> Central Access Bay (far outer ends) */}
          <DoorFrame position={[-25.8, 0, 0.35]} rotationY={Math.PI / 2} width={1.1} />
          <DoorFrame position={[-25.8, 0, 6.0]} rotationY={Math.PI / 2} width={1.1} />
          <DoorFrame position={[-22.77, 0, 0.35]} rotationY={Math.PI / 2} width={1.1} />
          <DoorFrame position={[-22.77, 0, 6.0]} rotationY={Math.PI / 2} width={1.1} />
          {/* Far-West Welfare Doors */}
          <DoorFrame position={[-33.244, 0, -4.4]} width={1.1} />
          <DoorFrame position={[-31.301, 0, -4.4]} width={1.0} />
          <DoorFrame position={[-33.244, 0, -2.8]} width={1.1} />
          <DoorFrame position={[-31.301, 0, -0.8]} width={1.1} />

          <EventVisitorCrowd
            visitorCount={visitorCount}
            demoLayout={demoLayout}
            playbackSpeed={playbackSpeed}
          />
          <DemoArenaRobotFleet
            demoLayout={demoLayout}
            selectedStaff={selectedStaff}
            onSelectStaff={onSelectStaff}
            playbackSpeed={playbackSpeed}
          />
          <WargameVendorCrowd
            active={wargameActive}
            demoLayout={demoLayout}
            vendors={vendorNpcs}
            playbackSpeed={playbackSpeed}
            activeIncidents={wargameIncidents}
          />
        </group>
      )}

      {/* LEVEL 1 (FIRST FLOOR — STAFF OFFICE) */}
      {showLevel1 && (
        <group>
          {/* Level 1 Structural Slab (identical 77.2x14.6 footprint to Ground Floor) */}
          <mesh position={[0, level1BaseY - 0.1, 0]}>
            <boxGeometry args={[77.2, 0.18, 14.6]} />
            <meshStandardMaterial
              color="#0f172a"
              transparent={floorMode === "all"}
              opacity={floorMode === "all" ? 0.75 : 0.95}
            />
          </mesh>

          {LEVEL_1_ROOMS.map((room) => (
            <RoomMesh
              key={room.id}
              room={room}
              baseY={level1BaseY}
              wallHeight={WALL_HEIGHT_L1}
              isSelected={selectedRoom?.id === room.id}
              isDimmed={
                activeZoneFilter !== null && room.zone !== activeZoneFilter
              }
              transparentFloor={false}
              onSelect={onSelectRoom}
            />
          ))}

          {/* Level 1 Central Walkway between North & South rooms */}
          <mesh position={[0, level1BaseY + 0.04, 0]}>
            <boxGeometry args={[54, 0.08, 1.9]} />
            <meshStandardMaterial color="#172554" transparent opacity={0.65} />
          </mesh>

          {/* Level 1 Interior Doors (scaled 76.2 x 13.6) */}
          <DoorFrame position={[26.789, level1BaseY, 0]} rotationY={Math.PI / 2} width={2.0} />
          <DoorFrame position={[23.217, level1BaseY, -1.02]} width={1.6} />
          <DoorFrame position={[23.217, level1BaseY, 1.02]} width={1.6} />
          <DoorFrame position={[19.645, level1BaseY, 0]} rotationY={Math.PI / 2} width={2.0} />
          <DoorFrame position={[16.669, level1BaseY, 0]} rotationY={Math.PI / 2} width={2.0} />
          <DoorFrame position={[10.716, level1BaseY, -1.02]} width={1.6} />
          <DoorFrame position={[4.763, level1BaseY, 0]} rotationY={Math.PI / 2} width={2.2} />
          <DoorFrame position={[-14.883, level1BaseY, 0]} rotationY={Math.PI / 2} width={2.2} />
          <DoorFrame position={[-17.859, level1BaseY, 0]} rotationY={Math.PI / 2} width={2.0} />
          <DoorFrame position={[-21.58, level1BaseY, -1.02]} width={1.4} />
          <DoorFrame position={[-29.021, level1BaseY, -1.02]} width={1.4} />
          <DoorFrame position={[-25.301, level1BaseY, 1.02]} width={1.6} />
          <DoorFrame position={[-32.742, level1BaseY, -0.9]} rotationY={Math.PI / 2} width={1.1} />
          <DoorFrame position={[-32.742, level1BaseY, 0.9]} rotationY={Math.PI / 2} width={1.1} />

          {/* West & East Stairs rising up from downstairs when clicked in Staff Office */}
          {floorMode === "level1" && (
            <>
              <Staircase
                position={[-16.666, -4.2, 2.8]}
                totalHeight={4.2}
                width={1.7}
                padOffsetY={4.2}
                forceVisible={selectedRoom?.id === "l1-west-stairwell"}
              />
              <Staircase
                position={[16.965, -4.2, 3.25]}
                totalHeight={4.2}
                width={1.7}
                padOffsetY={4.2}
                forceVisible={selectedRoom?.id === "l1-east-stairwell"}
              />
            </>
          )}

          {/* AI Leadership & Staff on Level 1 */}
          {AI_STAFF_ROSTER.map((staff) => (
            <StaffAvatar
              key={staff.id}
              staff={staff}
              baseY={level1BaseY}
              selected={selectedStaff?.id === staff.id}
              onSelect={() => onSelectStaff(staff)}
              playbackSpeed={playbackSpeed}
              liveState={agentLiveMap[staff.id]}
              navGrid={level1NavGrid}
            />
          ))}
        </group>
      )}

      {/* Facility Digital Twin Telemetry Layers (unmounted while seated in isolated Command Room) */}
      <HikCentralCctvLayer
        visible={!commandSeatActive && telemetryLayers.cctv}
        fullSite={fullSite}
        floorMode={floorMode}
        level1BaseY={level1BaseY}
        selectedCameraId={selectedCamera?.id ?? null}
        onSelectCamera={onSelectCamera}
        weather={weather}
      />
      <AquilaEnergyOverlay
        visible={!commandSeatActive && telemetryLayers.energy}
        showRooftopSolar={!commandSeatActive && telemetryLayers.drone}
        fullSite={fullSite}
        floorMode={floorMode}
        level1BaseY={level1BaseY}
        roomBasMap={roomBasMap}
        visitorCount={visitorCount}
        weather={weather}
      />
      <DroneInABoxLayer
        visible={!commandSeatActive && telemetryLayers.drone}
        fullSite={fullSite}
        weather={weather}
        mission={droneMission}
        deployed={droneDeployed}
        playbackSpeed={playbackSpeed}
      />

      <CameraRig
        floorMode={floorMode}
        fullSite={fullSite}
        cameraResetKey={cameraResetKey}
        level1BaseY={level1BaseY}
        commandSeatActive={commandSeatActive}
        navMode={navMode}
        isTopDown={isTopDown}
        onExitTopDown={onExitTopDown}
      />
    </Canvas>
  );
}
