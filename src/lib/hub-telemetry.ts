import {
  ALL_HUB_ROOMS,
  type HubRoom,
} from "@/components/virtual-hub/hub-data";

export interface TelemetryLayersState {
  cctv: boolean;
  energy: boolean;
  drone: boolean;
}

export type WeatherCondition = "clear" | "overcast" | "storm";

export type DroneMissionMode = "perimeter" | "solar" | "convoy";

export interface CctvCameraSpec {
  id: string;
  code: string;
  label: string;
  scope: "indoor" | "outdoor";
  floor: "ground" | "level1" | "exterior";
  position: [number, number, number];
  yaw: number;
  fovRange: number;
  zoneLabel: string;
  analyticsRole: string;
}

export interface RoomBasState {
  lightingOn: boolean;
  hvacOn: boolean;
  setpointC: number;
  waterValveOk: boolean;
  baseKw: number;
  occupied: boolean;
}

/**
 * 41 HikCentral AI CCTV Cameras (22 Indoor across GF + L1, 19 Outdoor perimeter).
 */
export const CCTV_CAMERAS: CctvCameraSpec[] = [
  // --- 14 Ground Floor Indoor Cameras ---
  {
    id: "cam-gf-01",
    code: "GF-CAM-01",
    label: "Entrance Tunnel Entry",
    scope: "indoor",
    floor: "ground",
    position: [36.3, 3.35, 0],
    yaw: Math.PI,
    fovRange: 10,
    zoneLabel: "Entrance Tunnel",
    analyticsRole: "Visitor Inflow & Queue Dwell",
  },
  {
    id: "cam-gf-02",
    code: "GF-CAM-02",
    label: "Presentation Stage East",
    scope: "indoor",
    floor: "ground",
    position: [31.5, 3.35, -3.5],
    yaw: Math.PI * 0.65,
    fovRange: 11,
    zoneLabel: "Presentation Area",
    analyticsRole: "VIP / Audience Headcount",
  },
  {
    id: "cam-gf-03",
    code: "GF-CAM-03",
    label: "Presentation Stage West",
    scope: "indoor",
    floor: "ground",
    position: [25.5, 3.35, 3.8],
    yaw: -Math.PI * 0.25,
    fovRange: 11,
    zoneLabel: "Presentation Area",
    analyticsRole: "Stage & LED Rigging Watch",
  },
  {
    id: "cam-gf-04",
    code: "GF-CAM-04",
    label: "Open Demo East",
    scope: "indoor",
    floor: "ground",
    position: [18.5, 3.35, -5.8],
    yaw: Math.PI * 0.45,
    fovRange: 11,
    zoneLabel: "Open Demo Area",
    analyticsRole: "Crowd Density & Flow",
  },
  {
    id: "cam-gf-05",
    code: "GF-CAM-05",
    label: "Open Demo Center",
    scope: "indoor",
    floor: "ground",
    position: [8.0, 3.35, -5.8],
    yaw: Math.PI * 0.5,
    fovRange: 12,
    zoneLabel: "Open Demo Area",
    analyticsRole: "Robotics & Pod Dwell Analytics",
  },
  {
    id: "cam-gf-06",
    code: "GF-CAM-06",
    label: "Open Demo West",
    scope: "indoor",
    floor: "ground",
    position: [-3.5, 3.35, -5.8],
    yaw: Math.PI * 0.55,
    fovRange: 11,
    zoneLabel: "Open Demo Area",
    analyticsRole: "Guest Classification (VIP / Staff)",
  },
  {
    id: "cam-gf-07",
    code: "GF-CAM-07",
    label: "Demo Area 1 South",
    scope: "indoor",
    floor: "ground",
    position: [9.5, 3.35, 5.8],
    yaw: -Math.PI * 0.5,
    fovRange: 9.5,
    zoneLabel: "Demo Area 1",
    analyticsRole: "Demo Occupancy & Dwell",
  },
  {
    id: "cam-gf-08",
    code: "GF-CAM-08",
    label: "Demo Area 2 South",
    scope: "indoor",
    floor: "ground",
    position: [-1.8, 3.35, 5.8],
    yaw: -Math.PI * 0.5,
    fovRange: 9.5,
    zoneLabel: "Demo Area 2",
    analyticsRole: "Demo Occupancy & Escort Check",
  },
  {
    id: "cam-gf-09",
    code: "GF-CAM-09",
    label: "Pantry & Hospitality",
    scope: "indoor",
    floor: "ground",
    position: [-10.3, 3.35, 5.8],
    yaw: -Math.PI * 0.5,
    fovRange: 8,
    zoneLabel: "Pantry Area",
    analyticsRole: "Catering Queue & Dwell Time",
  },
  {
    id: "cam-gf-10",
    code: "GF-CAM-10",
    label: "Spine Corridor East",
    scope: "indoor",
    floor: "ground",
    position: [-10.0, 3.35, -1.55],
    yaw: Math.PI,
    fovRange: 10,
    zoneLabel: "Spine Corridor",
    analyticsRole: "Restricted Zone Access Watch",
  },
  {
    id: "cam-gf-11",
    code: "GF-CAM-11",
    label: "Spine Corridor West",
    scope: "indoor",
    floor: "ground",
    position: [-24.0, 3.35, -1.55],
    yaw: 0,
    fovRange: 10,
    zoneLabel: "Spine Corridor",
    analyticsRole: "Contractor Escort Verification",
  },
  {
    id: "cam-gf-12",
    code: "GF-CAM-12",
    label: "Test Lab Access Bay",
    scope: "indoor",
    floor: "ground",
    position: [-24.3, 3.35, 4.5],
    yaw: -Math.PI * 0.5,
    fovRange: 8.5,
    zoneLabel: "Test Labs 1–4",
    analyticsRole: "Lab Safety & Badge Check",
  },
  {
    id: "cam-gf-13",
    code: "GF-CAM-13",
    label: "Colo Server Room Entry",
    scope: "indoor",
    floor: "ground",
    position: [-26.5, 3.35, -5.5],
    yaw: Math.PI * 0.5,
    fovRange: 7.5,
    zoneLabel: "Colo Server Room",
    analyticsRole: "Unescorted Contractor Alert",
  },
  {
    id: "cam-gf-14",
    code: "GF-CAM-14",
    label: "Command Center Bay",
    scope: "indoor",
    floor: "ground",
    position: [-16.0, 3.35, -5.5],
    yaw: Math.PI * 0.5,
    fovRange: 8,
    zoneLabel: "Command Center",
    analyticsRole: "Operations Console Security",
  },

  // --- 8 Level 1 Indoor Cameras ---
  {
    id: "cam-l1-15",
    code: "L1-CAM-15",
    label: "Executive Boardroom",
    scope: "indoor",
    floor: "level1",
    position: [35.5, 3.35, -4.5],
    yaw: Math.PI * 0.72,
    fovRange: 11,
    zoneLabel: "Executive Boardroom",
    analyticsRole: "Meeting Occupancy & AV Readiness",
  },
  {
    id: "cam-l1-16",
    code: "L1-CAM-16",
    label: "Executive Corridor",
    scope: "indoor",
    floor: "level1",
    position: [23.2, 3.35, 0],
    yaw: Math.PI,
    fovRange: 9,
    zoneLabel: "CEO & May Suites",
    analyticsRole: "VIP Escort & Suite Threshold",
  },
  {
    id: "cam-l1-17",
    code: "L1-CAM-17",
    label: "East Stairwell Landing",
    scope: "indoor",
    floor: "level1",
    position: [18.2, 3.35, 2.5],
    yaw: -Math.PI * 0.5,
    fovRange: 8,
    zoneLabel: "East Stairwell",
    analyticsRole: "Inter-Floor Traffic Count",
  },
  {
    id: "cam-l1-18",
    code: "L1-CAM-18",
    label: "Staff Lounge & Pantry",
    scope: "indoor",
    floor: "level1",
    position: [10.7, 3.35, 5.2],
    yaw: -Math.PI * 0.5,
    fovRange: 8.5,
    zoneLabel: "Staff Lounge",
    analyticsRole: "Lounge Density & Break Dwell",
  },
  {
    id: "cam-l1-19",
    code: "L1-CAM-19",
    label: "Staff Open Workspace East",
    scope: "indoor",
    floor: "level1",
    position: [1.5, 3.35, -4.5],
    yaw: Math.PI * 0.65,
    fovRange: 11,
    zoneLabel: "Staff Open Workspace",
    analyticsRole: "Desk Utilization Analytics",
  },
  {
    id: "cam-l1-20",
    code: "L1-CAM-20",
    label: "Staff Open Workspace West",
    scope: "indoor",
    floor: "level1",
    position: [-11.5, 3.35, 4.5],
    yaw: -Math.PI * 0.35,
    fovRange: 11,
    zoneLabel: "Staff Open Workspace",
    analyticsRole: "Team Pod Occupancy",
  },
  {
    id: "cam-l1-21",
    code: "L1-CAM-21",
    label: "West Stairwell Landing",
    scope: "indoor",
    floor: "level1",
    position: [-16.4, 3.35, -2.5],
    yaw: Math.PI * 0.5,
    fovRange: 8,
    zoneLabel: "West Stairwell",
    analyticsRole: "Inter-Floor Traffic Count",
  },
  {
    id: "cam-l1-22",
    code: "L1-CAM-22",
    label: "West Welfare Corridor",
    scope: "indoor",
    floor: "level1",
    position: [-30.5, 3.35, 0],
    yaw: Math.PI,
    fovRange: 9,
    zoneLabel: "L1 Welfare & Meeting",
    analyticsRole: "Restroom Corridor Dwell",
  },

  // --- 19 Outdoor Perimeter Cameras ---
  {
    id: "cam-ext-01",
    code: "EXT-CAM-01",
    label: "Main Boom Gate IN",
    scope: "outdoor",
    floor: "exterior",
    position: [27.5, 3.8, 25.5],
    yaw: Math.PI * 0.55,
    fovRange: 12,
    zoneLabel: "Main Gate IN Lane",
    analyticsRole: "LPR Convoy & Shuttle Arrival",
  },
  {
    id: "cam-ext-02",
    code: "EXT-CAM-02",
    label: "Main Boom Gate OUT",
    scope: "outdoor",
    floor: "exterior",
    position: [21.5, 3.8, 25.5],
    yaw: Math.PI * 0.45,
    fovRange: 12,
    zoneLabel: "Main Gate OUT Lane",
    analyticsRole: "Vehicle Egress & Queue Check",
  },
  {
    id: "cam-ext-03",
    code: "EXT-CAM-03",
    label: "Pedestrian Turnstile",
    scope: "outdoor",
    floor: "exterior",
    position: [18.8, 3.8, 26.2],
    yaw: Math.PI * 0.5,
    fovRange: 9.5,
    zoneLabel: "Pedestrian Turnstile",
    analyticsRole: "Badge / QR Entry Queue",
  },
  {
    id: "cam-ext-04",
    code: "EXT-CAM-04",
    label: "Guardhouse Apron",
    scope: "outdoor",
    floor: "exterior",
    position: [18.8, 3.8, 18.8],
    yaw: -Math.PI * 0.5,
    fovRange: 10.5,
    zoneLabel: "Guardhouse & Crossing",
    analyticsRole: "Security Post & Zebra Watch",
  },
  {
    id: "cam-ext-05",
    code: "EXT-CAM-05",
    label: "Front Walkway East",
    scope: "outdoor",
    floor: "exterior",
    position: [28.0, 3.8, 8.2],
    yaw: Math.PI * 0.3,
    fovRange: 12,
    zoneLabel: "Front Facade East",
    analyticsRole: "VIP Drop-off & Entry Crowd",
  },
  {
    id: "cam-ext-06",
    code: "EXT-CAM-06",
    label: "Front Walkway Center",
    scope: "outdoor",
    floor: "exterior",
    position: [4.0, 3.8, 8.2],
    yaw: Math.PI * 0.5,
    fovRange: 12,
    zoneLabel: "Front Parking Bays",
    analyticsRole: "Front Driveway Traffic",
  },
  {
    id: "cam-ext-07",
    code: "EXT-CAM-07",
    label: "Front Walkway West",
    scope: "outdoor",
    floor: "exterior",
    position: [-22.0, 3.8, 8.2],
    yaw: Math.PI * 0.65,
    fovRange: 12,
    zoneLabel: "Front Facade West",
    analyticsRole: "Front Bay Overflow Monitor",
  },
  {
    id: "cam-ext-08",
    code: "EXT-CAM-08",
    label: "EV & OKU Bay Watch",
    scope: "outdoor",
    floor: "exterior",
    position: [14.5, 3.8, 17.5],
    yaw: Math.PI * 0.5,
    fovRange: 9.5,
    zoneLabel: "EV Charging Bays",
    analyticsRole: "EV Stall & Priority Access",
  },
  {
    id: "cam-ext-09",
    code: "EXT-CAM-09",
    label: "TNB Substation Watch",
    scope: "outdoor",
    floor: "exterior",
    position: [-22.5, 3.8, 18.5],
    yaw: Math.PI * 0.5,
    fovRange: 11,
    zoneLabel: "TNB Sub-Station",
    analyticsRole: "Utility Perimeter Intrusion",
  },
  {
    id: "cam-ext-10",
    code: "EXT-CAM-10",
    label: "SW Event Parking",
    scope: "outdoor",
    floor: "exterior",
    position: [-38.0, 3.8, 24.0],
    yaw: -Math.PI * 0.5,
    fovRange: 11,
    zoneLabel: "Event Setup Parking",
    analyticsRole: "Contractor & Rigging Bay",
  },
  {
    id: "cam-ext-11",
    code: "EXT-CAM-11",
    label: "SW Staff Parking",
    scope: "outdoor",
    floor: "exterior",
    position: [-51.0, 3.8, 24.0],
    yaw: -Math.PI * 0.4,
    fovRange: 11,
    zoneLabel: "Staff Parking SW",
    analyticsRole: "SW Fence Corner Intrusion",
  },
  {
    id: "cam-ext-12",
    code: "EXT-CAM-12",
    label: "Diagonal West Road South",
    scope: "outdoor",
    floor: "exterior",
    position: [-52.0, 3.8, 10.0],
    yaw: -Math.PI * 0.35,
    fovRange: 13,
    zoneLabel: "West Perimeter Road",
    analyticsRole: "Drone Storm Handover Sector",
  },
  {
    id: "cam-ext-13",
    code: "EXT-CAM-13",
    label: "Diagonal West Road Mid",
    scope: "outdoor",
    floor: "exterior",
    position: [-37.0, 3.8, -16.0],
    yaw: -Math.PI * 0.35,
    fovRange: 13,
    zoneLabel: "West Perimeter Road",
    analyticsRole: "Restricted Road Overflow Watch",
  },
  {
    id: "cam-ext-14",
    code: "EXT-CAM-14",
    label: "Diagonal West Road North",
    scope: "outdoor",
    floor: "exterior",
    position: [-18.0, 3.8, -50.0],
    yaw: -Math.PI * 0.35,
    fovRange: 13,
    zoneLabel: "NW Perimeter Corner",
    analyticsRole: "NW Boundary Line Monitor",
  },
  {
    id: "cam-ext-15",
    code: "EXT-CAM-15",
    label: "North Partner Parking West",
    scope: "outdoor",
    floor: "exterior",
    position: [10.0, 3.8, -66.0],
    yaw: Math.PI * 0.45,
    fovRange: 12,
    zoneLabel: "North Partner Parking",
    analyticsRole: "Partner Bay Occupancy",
  },
  {
    id: "cam-ext-16",
    code: "EXT-CAM-16",
    label: "North Partner Parking East",
    scope: "outdoor",
    floor: "exterior",
    position: [26.0, 3.8, -66.0],
    yaw: Math.PI * 0.55,
    fovRange: 12,
    zoneLabel: "North Partner Parking",
    analyticsRole: "NE Fence Line Patrol",
  },
  {
    id: "cam-ext-17",
    code: "EXT-CAM-17",
    label: "East Perimeter Road North",
    scope: "outdoor",
    floor: "exterior",
    position: [44.5, 3.8, -50.0],
    yaw: Math.PI * 0.9,
    fovRange: 13,
    zoneLabel: "East Loop Road",
    analyticsRole: "East Service Corridor Watch",
  },
  {
    id: "cam-ext-18",
    code: "EXT-CAM-18",
    label: "East Perimeter Road Mid",
    scope: "outdoor",
    floor: "exterior",
    position: [44.5, 3.8, -18.0],
    yaw: Math.PI,
    fovRange: 13,
    zoneLabel: "East Loop Road",
    analyticsRole: "Loading & Logistics Watch",
  },
  {
    id: "cam-ext-19",
    code: "EXT-CAM-19",
    label: "East Perimeter Road South",
    scope: "outdoor",
    floor: "exterior",
    position: [44.5, 3.8, 14.0],
    yaw: Math.PI * 1.1,
    fovRange: 13,
    zoneLabel: "SE Gate Approach",
    analyticsRole: "SE Fence & Gate Feed",
  },
];

const INITIAL_OCCUPIED_ROOMS = new Set([
  "gf-open-demo-area",
  "gf-presentation-area",
  "l1-ai-staff-pods",
  "l1-mrs-may-office",
  "l1-ceo-suite",
]);

const INTENTIONAL_WASTE_ROOMS = new Set([
  "gf-meeting-room",
  "gf-storage-1",
  "l1-meeting-room-2",
]);

const EVENT_ACTIVE_ROOMS = new Set([
  "gf-entrance-tunnel",
  "gf-presentation-area",
  "gf-open-demo-area",
  "gf-demo-area-1",
  "gf-demo-area-2",
  "gf-pantry",
]);

function parseSqftNumber(sizeSqft: string): number {
  const num = Number(sizeSqft.replace(/[^0-9.]/g, ""));
  return Number.isFinite(num) && num > 0 ? num : 250;
}

export function buildInitialRoomBasState(): Record<string, RoomBasState> {
  const map: Record<string, RoomBasState> = {};
  for (const room of ALL_HUB_ROOMS) {
    const sqft = parseSqftNumber(room.sizeSqft);
    const baseKw = Number(Math.max(0.6, Math.min(7.2, sqft / 240)).toFixed(2));
    const occupied = INITIAL_OCCUPIED_ROOMS.has(room.id);
    const isWaste = INTENTIONAL_WASTE_ROOMS.has(room.id);
    const isCoreInfra =
      room.id === "gf-colo-server" || room.id === "gf-command-center";
    const active = occupied || isWaste || isCoreInfra;

    map[room.id] = {
      lightingOn: active,
      hvacOn: active,
      setpointC: isCoreInfra ? 19 : 23,
      waterValveOk: true,
      baseKw,
      occupied: occupied || isCoreInfra,
    };
  }
  return map;
}

export function computeRoomEnergyKw(
  room: HubRoom,
  bas: RoomBasState,
  visitorCount: number
): {
  kw: number;
  isWaste: boolean;
  heatColor: string;
  effectiveOccupied: boolean;
} {
  const effectiveOccupied =
    bas.occupied || (visitorCount > 0 && EVENT_ACTIVE_ROOMS.has(room.id));
  const lightingKw = bas.lightingOn ? bas.baseKw * 0.28 : 0;
  const setpointFactor = Math.max(0.6, Math.min(1.35, 1 + (24 - bas.setpointC) * 0.06));
  const hvacKw = bas.hvacOn ? bas.baseKw * 0.72 * setpointFactor : 0;
  const kw =
    bas.lightingOn || bas.hvacOn
      ? Number((lightingKw + hvacKw).toFixed(2))
      : 0.15;

  const isWaste = !effectiveOccupied && (bas.lightingOn || bas.hvacOn);

  let heatColor = "#334155";
  if (isWaste || kw > 4.5) {
    heatColor = "#ef4444";
  } else if (kw >= 1.8) {
    heatColor = "#f59e0b";
  } else if (bas.lightingOn || bas.hvacOn) {
    heatColor = "#10b981";
  }

  return { kw, isWaste, heatColor, effectiveOccupied };
}

export function computeSolarTelemetry(weather: WeatherCondition): {
  solarKw: number;
  maxSolarKw: number;
  weatherLabel: string;
  droneAllowed: boolean;
} {
  if (weather === "storm") {
    return {
      solarKw: 6.5,
      maxSolarKw: 75,
      weatherLabel: "Storm / High Wind",
      droneAllowed: false,
    };
  }
  if (weather === "overcast") {
    return {
      solarKw: 29.2,
      maxSolarKw: 75,
      weatherLabel: "Overcast",
      droneAllowed: true,
    };
  }
  return {
    solarKw: 68.4,
    maxSolarKw: 75,
    weatherLabel: "Clear Sky",
    droneAllowed: true,
  };
}

export function getDroneWaypoints(
  mission: DroneMissionMode
): [number, number, number][] {
  if (mission === "solar") {
    return [
      [-30, 12.2, -4],
      [30, 12.2, -4],
      [30, 12.2, 4],
      [-30, 12.2, 4],
    ];
  }
  if (mission === "convoy") {
    return [
      [12, 13.5, 25],
      [34, 13.5, 25],
      [34, 13.5, 14],
      [12, 13.5, 14],
    ];
  }
  return [
    [-50, 14.5, 22],
    [40, 14.5, 22],
    [40, 14.5, -62],
    [-6, 14.5, -62],
  ];
}
