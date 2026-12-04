export type FloorId = "ground" | "level1";

export type DemoLayoutPreset = "layout1" | "layout2" | "layout3" | "layout4";

export const DEMO_LAYOUT_PRESETS: {
  id: DemoLayoutPreset;
  label: string;
  description: string;
}[] = [
  {
    id: "layout1",
    label: "#1",
    description: "Two enclosed demo rooms + Open Demo Area",
  },
  {
    id: "layout2",
    label: "#2",
    description: "Demo Area 1 & 2 merged into one large enclosed hall",
  },
  {
    id: "layout3",
    label: "#3",
    description: "Semi-enclosed demo zones with modular dividers",
  },
  {
    id: "layout4",
    label: "#4",
    description: "All operable walls open for full-facility demo event",
  },
];

export type ZoneCategory =
  | "Experience"
  | "Social"
  | "Support"
  | "Restricted"
  | "Test Lab"
  | "Executive"
  | "Workspace";

export interface RoomAsset {
  name: string;
  category: string;
  qty: string;
  note?: string;
}

export type WallSide = "north" | "south" | "east" | "west";

export interface RoomDoorway {
  wall: WallSide;
  /** Offset along the wall from its center (in world units) */
  offset?: number;
  width?: number;
}

export interface HubRoom {
  id: string;
  number?: number;
  floor: FloorId;
  zone: ZoneCategory;
  name: string;
  intendedUse: string;
  sizeSqft: string;
  capacityPax: string;
  /** Center position [x, z] in 3D world units */
  position: [number, number];
  /** Dimensions [width (x), depth (z)] in 3D world units */
  size: [number, number];
  /** Optional furniture/prop preset for 3D rendering */
  propType?:
    | "entrance"
    | "presentation"
    | "open-demo"
    | "demo"
    | "pantry"
    | "meeting"
    | "meeting-8pax"
    | "command"
    | "server"
    | "test-lab"
    | "test-lab-north-tv"
    | "test-lab-south-tv"
    | "stairs"
    | "welfare"
    | "unisex-toilet"
    | "disabled-toilet"
    | "male-toilet"
    | "female-toilet"
    | "surau-male"
    | "surau-female"
    | "ceo-office"
    | "mrs-may-office"
    | "boardroom"
    | "ai-pods"
    | "ai-sandbox"
    | "lounge";
  assets?: RoomAsset[];
  openWalls?: WallSide[];
  doorways?: RoomDoorway[];
  extraWing?: {
    offset: [number, number];
    size: [number, number];
    openWalls?: WallSide[];
  };
}

export const ZONE_COLORS: Record<
  ZoneCategory,
  { floor: string; accent: string; badge: string }
> = {
  Experience: {
    floor: "#1e3a5f",
    accent: "#38bdf8",
    badge: "bg-sky-500/20 text-sky-300 border-sky-500/40",
  },
  Social: {
    floor: "#1f4736",
    accent: "#4ade80",
    badge: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
  },
  Support: {
    floor: "#362b4f",
    accent: "#a78bfa",
    badge: "bg-violet-500/20 text-violet-300 border-violet-500/40",
  },
  Restricted: {
    floor: "#4c1d24",
    accent: "#fb7185",
    badge: "bg-rose-500/20 text-rose-300 border-rose-500/40",
  },
  "Test Lab": {
    floor: "#4f2d16",
    accent: "#fb923c",
    badge: "bg-orange-500/20 text-orange-300 border-orange-500/40",
  },
  Executive: {
    floor: "#27234b",
    accent: "#818cf8",
    badge: "bg-indigo-500/20 text-indigo-300 border-indigo-500/40",
  },
  Workspace: {
    floor: "#153d4a",
    accent: "#22d3ee",
    badge: "bg-cyan-500/20 text-cyan-300 border-cyan-500/40",
  },
};

export const GROUND_FLOOR_ROOMS: HubRoom[] = [
  // Far East (Right) — Experience
  {
    id: "gf-entrance-tunnel",
    number: 1,
    floor: "ground",
    zone: "Experience",
    name: "Entrance Tunnel",
    intendedUse:
      "Visitor entry, display, and first-impression zone. Leads to the Presentation Area.",
    sizeSqft: "435",
    capacityPax: "4–5",
    position: [36.356, 0],
    size: [3.488, 13.6],
    propType: "entrance",
    doorways: [
      { wall: "south", offset: 0, width: 2.2 },
      { wall: "west", offset: -5.2, width: 4.8 },
    ],
    assets: [
      { name: "LED TV", category: "Fixture", qty: "5" },
      { name: "Orange Arch", category: "Fixture", qty: "Set" },
      { name: "Face Recognition", category: "Fixture", qty: "1" },
      { name: "Air Curtain", category: "Fixture", qty: "2" },
      { name: "Sliding Door", category: "Fixture", qty: "Set" },
      { name: "Fire Extinguisher", category: "Fixture", qty: "1" },
    ],
  },
  {
    id: "gf-presentation-area",
    number: 2,
    floor: "ground",
    zone: "Experience",
    name: "Presentation Area",
    intendedUse:
      "Configurable area for stand-up presentations, visitor briefings, and tech-talk use.",
    sizeSqft: "1570",
    capacityPax: "40",
    position: [29.321, 0],
    size: [10.582, 13.6],
    propType: "presentation",
    doorways: [
      { wall: "east", offset: -5.2, width: 4.8 },
      { wall: "west", offset: -4.25, width: 7.3 },
    ],
    assets: [
      { name: "LED Screen (Unilumin USLIM III 1.95)", category: "IT Equipment", qty: "Set", note: "15.5m × 2.5m · 7936×1280" },
      { name: "Stage", category: "Furniture", qty: "5" },
      { name: "Training Chair", category: "Furniture", qty: "24" },
      { name: "AV Rack", category: "Fixture", qty: "1" },
      { name: "5G Device Box", category: "Fixture", qty: "1" },
      { name: "5G Router", category: "Network Equipment", qty: "1" },
      { name: "Huawei CPE", category: "Network Equipment", qty: "1" },
      { name: "Air Cleaner", category: "Fixture", qty: "4" },
    ],
  },
  {
    id: "gf-open-demo-area",
    number: 3,
    floor: "ground",
    zone: "Experience",
    name: "Open Demo Area",
    intendedUse:
      "Open-plan demo area for self-guided viewing, multi-demo tours, and open demonstrations.",
    sizeSqft: "1480",
    capacityPax: "15–17",
    position: [8.268, -3.55],
    size: [31.525, 6.5],
    propType: "open-demo",
    openWalls: ["east"],
    doorways: [
      { wall: "west", offset: -1.25, width: 1.3 },
      { wall: "west", offset: 2.0, width: 2.5 },
      { wall: "south", offset: -13.58, width: 1.8 },
      { wall: "south", offset: 4.788, width: 1.8 },
      { wall: "south", offset: 12.282, width: 1.1 },
      { wall: "south", offset: 13.632, width: 1.1 },
    ],
    assets: [
      { name: "BuzziCube (Solo)", category: "Furniture", qty: "12 units" },
      { name: "BuzziCube Duo", category: "Furniture", qty: "4 units" },
      { name: "Big Tables", category: "Furniture", qty: "10" },
      { name: "Small Table", category: "Furniture", qty: "6 units" },
      { name: "Movable Cabinet", category: "Furniture", qty: "4" },
      { name: "5G Router", category: "Network Equipment", qty: "1" },
      { name: "Huawei CPE", category: "Network Equipment", qty: "1" },
      { name: "Robotic Fleet (X2 / A2 / D1 / C5)", category: "Robotic", qty: "5 units", note: "SO-owned showcase units" },
    ],
  },
  {
    id: "gf-demo-area-1",
    number: 4,
    floor: "ground",
    zone: "Experience",
    name: "Demo Area 1",
    intendedUse: "Controlled demonstration area.",
    sizeSqft: "725",
    capacityPax: "10–12",
    position: [9.556, 3.25],
    size: [11.367, 7.1],
    propType: "demo",
    doorways: [
      { wall: "north", offset: 3.5, width: 1.8 },
      { wall: "east", offset: 2.35, width: 1.2 },
    ],
    assets: [
      { name: "Adjustable Table", category: "Furniture", qty: "4" },
      { name: "5G Router", category: "Network Equipment", qty: "1" },
      { name: "Huawei CPE", category: "Network Equipment", qty: "1" },
      { name: "Floor Socket", category: "Fixture", qty: "5" },
      { name: "5G Device Platform", category: "Fixture", qty: "2 (shared Demo)" },
    ],
  },
  {
    id: "gf-demo-area-2",
    number: 5,
    floor: "ground",
    zone: "Experience",
    name: "Demo Area 2",
    intendedUse: "Controlled demonstration area.",
    sizeSqft: "725",
    capacityPax: "10–12",
    position: [-1.812, 3.25],
    size: [11.367, 7.1],
    propType: "demo",
    doorways: [{ wall: "north", offset: -3.5, width: 1.8 }],
    assets: [
      { name: "5G Router", category: "Network Equipment", qty: "1", note: "Temp. relocated to Pantry" },
      { name: "Huawei CPE", category: "Network Equipment", qty: "1" },
      { name: "Floor Socket", category: "Fixture", qty: "5" },
      { name: "Operable Wall & Access Card", category: "Fixture", qty: "4 cards" },
    ],
  },
  // Social & Support Spine
  {
    id: "gf-pantry",
    number: 6,
    floor: "ground",
    zone: "Social",
    name: "Pantry Area",
    intendedUse: "Hospitality / refreshment space.",
    sizeSqft: "277",
    capacityPax: "4–6",
    position: [-10.341, 3.25],
    size: [5.692, 7.1],
    propType: "pantry",
    openWalls: ["north"],
    doorways: [
      { wall: "south", offset: 0, width: 1.8 },
      { wall: "west", offset: 2.6, width: 1.9 },
    ],
    assets: [
      { name: "Nescafe Coffee Machine", category: "White Goods", qty: "1" },
      { name: "Billi Water Dispenser", category: "White Goods", qty: "1" },
      { name: "Electrolux Microwave", category: "White Goods", qty: "2" },
      { name: "LG Refrigerator", category: "White Goods", qty: "1" },
      { name: "High Table & High Chair", category: "Furniture", qty: "2 tables · 4 chairs" },
      { name: "Water Leak Detector w/ Panel", category: "Fixture", qty: "1" },
    ],
  },
  {
    id: "gf-meeting-room",
    number: 7,
    floor: "ground",
    zone: "Support",
    name: "8 Pax Meeting Room",
    intendedUse: "Scheduled discussions and small-group meeting use.",
    sizeSqft: "207",
    capacityPax: "8",
    position: [-10.341, -4.8],
    size: [5.692, 4],
    propType: "meeting-8pax",
    doorways: [{ wall: "east", offset: 0, width: 1.3 }],
    assets: [
      { name: "TV with AV System", category: "Fixture", qty: "1" },
      { name: "Flip Flop Table", category: "Furniture", qty: "4" },
      { name: "System Chairs", category: "Furniture", qty: "8" },
      { name: "Booking System", category: "Fixture", qty: "1" },
      { name: "5G Device Platform", category: "Fixture", qty: "1" },
      { name: "5G Router", category: "Network Equipment", qty: "1" },
      { name: "Huawei CPE", category: "Network Equipment", qty: "1" },
      { name: "Acoustic Wall & Glass Board", category: "Fixture", qty: "Set" },
    ],
  },
  // Restricted Infrastructure
  {
    id: "gf-command-center",
    number: 8,
    floor: "ground",
    zone: "Restricted",
    name: "Command Center Room",
    intendedUse: "Security support and controlled monitoring use.",
    sizeSqft: "100",
    capacityPax: "2",
    position: [-14.762, -4.8],
    size: [3.15, 4],
    propType: "command",
    doorways: [{ wall: "south", offset: -0.858, width: 1.2 }],
    assets: [
      { name: "TV", category: "Fixture", qty: "4" },
      { name: "Server Rack", category: "Fixture", qty: "1" },
      { name: "FM200 Fire Suppression", category: "Fixture", qty: "1" },
      { name: "Face Recognition", category: "Fixture", qty: "1" },
      { name: "Height Adjustable Table", category: "Furniture", qty: "1" },
      { name: "Adjustable Table", category: "Furniture", qty: "2" },
      { name: "System Chairs", category: "Furniture", qty: "2" },
    ],
  },
  {
    id: "gf-colo-server",
    number: 9,
    floor: "ground",
    zone: "Restricted",
    name: "Colo Server Room",
    intendedUse: "Infrastructure room for controlled technical access.",
    sizeSqft: "190",
    capacityPax: "2",
    position: [-19.289, -4.8],
    size: [5.904, 4],
    propType: "server",
    doorways: [{ wall: "south", offset: 2.239, width: 1.2 }],
    assets: [
      { name: "Server Rack", category: "Fixture", qty: "4" },
      { name: "FM200 Fire Suppression", category: "Fixture", qty: "2" },
      { name: "DB Panel", category: "Fixture", qty: "3" },
      { name: "Face Recognition", category: "Fixture", qty: "1" },
      { name: "Wall Mount AC & Cassette AC", category: "Fixture", qty: "3" },
    ],
  },
  // Test Labs (2x2 Cluster on Lower-West — equal 4.53m × 3.55m rooms, flush at Z = 3.25)
  {
    id: "gf-test-lab-1",
    number: 10,
    floor: "ground",
    zone: "Test Lab",
    name: "Test Lab 1",
    intendedUse: "Private test and validation environment.",
    sizeSqft: "130",
    capacityPax: "4",
    position: [-28.065, 1.475],
    size: [4.53, 3.55],
    propType: "test-lab-north-tv",
    doorways: [{ wall: "east", offset: -1.0, width: 1.1 }],
    assets: [
      { name: "Huawei CPE", category: "Network Equipment", qty: "1" },
      { name: "5G Router", category: "Network Equipment", qty: "1" },
    ],
  },
  {
    id: "gf-test-lab-2",
    number: 11,
    floor: "ground",
    zone: "Test Lab",
    name: "Test Lab 2",
    intendedUse: "Private test and validation environment.",
    sizeSqft: "130",
    capacityPax: "4",
    position: [-28.065, 5.025],
    size: [4.53, 3.55],
    propType: "test-lab-south-tv",
    doorways: [{ wall: "east", offset: 1.0, width: 1.1 }],
    assets: [
      { name: "Huawei CPE", category: "Network Equipment", qty: "1" },
      { name: "5G Router", category: "Network Equipment", qty: "1" },
    ],
  },
  {
    id: "gf-test-lab-3",
    number: 12,
    floor: "ground",
    zone: "Test Lab",
    name: "Test Lab 3",
    intendedUse: "Private test and validation environment.",
    sizeSqft: "130",
    capacityPax: "4",
    position: [-20.505, 1.475],
    size: [4.53, 3.55],
    propType: "test-lab-north-tv",
    doorways: [{ wall: "west", offset: -1.0, width: 1.1 }],
    assets: [
      { name: "Huawei CPE", category: "Network Equipment", qty: "1" },
      { name: "5G Router", category: "Network Equipment", qty: "1" },
    ],
  },
  {
    id: "gf-test-lab-4",
    number: 13,
    floor: "ground",
    zone: "Test Lab",
    name: "Test Lab 4",
    intendedUse: "Private test and validation environment.",
    sizeSqft: "130",
    capacityPax: "4",
    position: [-20.505, 5.025],
    size: [4.53, 3.55],
    propType: "test-lab-south-tv",
    doorways: [{ wall: "west", offset: 1.0, width: 1.1 }],
    assets: [
      { name: "Huawei CPE", category: "Network Equipment", qty: "1" },
      { name: "5G Router", category: "Network Equipment", qty: "1" },
    ],
  },
  // Storage & Welfare Support
  {
    id: "gf-storage-1",
    number: 14,
    floor: "ground",
    zone: "Support",
    name: "Storage Room 1",
    intendedUse: "Support storage",
    sizeSqft: "150",
    capacityPax: "-",
    position: [19.958, 3.25],
    size: [2.535, 7.1],
    doorways: [{ wall: "north", offset: 0.592, width: 1.1 }],
    assets: [
      { name: "5G Router (Spare Unit)", category: "Network Equipment", qty: "1" },
      { name: "Guard House DB", category: "Fixture", qty: "1" },
    ],
  },
  {
    id: "gf-storage-2",
    number: 15,
    floor: "ground",
    zone: "Support",
    name: "Storage Room 2",
    intendedUse: "Support storage",
    sizeSqft: "90",
    capacityPax: "-",
    position: [-14.139, 2.3],
    size: [1.904, 5.2],
    doorways: [{ wall: "north", offset: 0, width: 1.1 }],
    assets: [
      { name: "BMS Panel", category: "Fixture", qty: "1" },
      { name: "Electrical DB Panel", category: "Fixture", qty: "2" },
      { name: "AC / Air Cleaner / Exhaust DB", category: "Fixture", qty: "3" },
    ],
  },
  {
    id: "gf-male-surau",
    number: 16,
    floor: "ground",
    zone: "Support",
    name: "Male Surau",
    intendedUse: "Welfare / support space",
    sizeSqft: "167",
    capacityPax: "5",
    position: [-24.264, -4.8],
    size: [4.045, 4],
    propType: "surau-male",
    doorways: [{ wall: "south", offset: -1.356, width: 1.1 }],
  },
  {
    id: "gf-female-surau",
    number: 17,
    floor: "ground",
    zone: "Support",
    name: "Female Surau",
    intendedUse: "Welfare / support space",
    sizeSqft: "167",
    capacityPax: "5",
    position: [-28.309, -4.8],
    size: [4.045, 4],
    propType: "surau-female",
    doorways: [{ wall: "south", offset: 1.359, width: 1.1 }],
  },
  {
    id: "gf-unisex-toilet",
    number: 18,
    floor: "ground",
    zone: "Support",
    name: "Unisex & Disabled Toilet",
    intendedUse: "Welfare / support space",
    sizeSqft: "166",
    capacityPax: "3",
    position: [22.628, 3.25],
    size: [2.805, 7.1],
    propType: "unisex-toilet",
    doorways: [{ wall: "north", offset: -0.728, width: 1.1 }],
  },
  {
    id: "gf-disabled-toilet",
    number: 19,
    floor: "ground",
    zone: "Support",
    name: "Disabled Toilet",
    intendedUse: "Welfare / support space",
    sizeSqft: "55",
    capacityPax: "1",
    position: [-32.273, 0.2],
    size: [3.885, 2],
    propType: "disabled-toilet",
    doorways: [{ wall: "north", offset: 0.972, width: 1.1 }],
  },
  {
    id: "gf-male-toilet",
    number: 20,
    floor: "ground",
    zone: "Support",
    name: "Male Toilet",
    intendedUse: "Welfare / support space",
    sizeSqft: "200",
    capacityPax: "5",
    position: [-35.186, -5.6],
    size: [5.828, 2.4],
    propType: "male-toilet",
    doorways: [
      { wall: "south", offset: -0.972, width: 3.885 },
      { wall: "south", offset: 1.942, width: 1.1 },
    ],
    extraWing: {
      offset: [-0.972, 2],
      size: [3.885, 1.6],
      openWalls: ["north"],
    },
  },
  {
    id: "gf-female-toilet",
    number: 21,
    floor: "ground",
    zone: "Support",
    name: "Female Toilet",
    intendedUse: "Welfare / support space",
    sizeSqft: "176",
    capacityPax: "4",
    position: [-35.186, -1.8],
    size: [5.828, 2],
    propType: "female-toilet",
    doorways: [
      { wall: "north", offset: 1.942, width: 1.1 },
      { wall: "south", offset: -0.972, width: 3.885 },
    ],
    extraWing: {
      offset: [-0.972, 2],
      size: [3.885, 2],
      openWalls: ["north"],
    },
  },
  {
    id: "gf-cleaner-room",
    number: 22,
    floor: "ground",
    zone: "Support",
    name: "Cleaner Room",
    intendedUse: "Welfare / support space",
    sizeSqft: "30",
    capacityPax: "1",
    position: [-31.301, -5.6],
    size: [1.943, 2.4],
    propType: "welfare",
    doorways: [{ wall: "south", offset: 0, width: 1.0 }],
  },
];

export const LEVEL_1_ROOMS: HubRoom[] = [
  {
    id: "l1-boardroom",
    number: 1,
    floor: "level1",
    zone: "Executive",
    name: "Executive Boardroom",
    intendedUse:
      "Prime far-east executive boardroom where May Abbott and AI department heads debate improvements, review PoCs, and seek CEO approval.",
    sizeSqft: "1,520",
    capacityPax: "16",
    position: [32.445, 0],
    size: [11.311, 13.6],
    propType: "boardroom",
    doorways: [{ wall: "west", offset: 0, width: 2.0 }],
  },
  {
    id: "l1-ceo-suite",
    number: 2,
    floor: "level1",
    zone: "Executive",
    name: "CEO Suite (Your Office)",
    intendedUse:
      "North executive suite directly facing May Abbott's office across the central walkway, with a glass doorway for instant check-ins.",
    sizeSqft: "440",
    capacityPax: "4",
    position: [23.217, -3.91],
    size: [7.144, 5.78],
    propType: "ceo-office",
    doorways: [{ wall: "south", offset: 0, width: 1.6 }],
  },
  {
    id: "l1-mrs-may-office",
    number: 3,
    floor: "level1",
    zone: "Executive",
    name: "May Abbott's Office",
    intendedUse:
      "South executive office directly facing the CEO Suite across the central walkway. Oversees daily hub operations and CEO briefings.",
    sizeSqft: "440",
    capacityPax: "3",
    position: [23.217, 3.91],
    size: [7.144, 5.78],
    propType: "mrs-may-office",
    doorways: [{ wall: "north", offset: 0, width: 1.6 }],
  },
  {
    id: "l1-east-stairwell",
    number: 4,
    floor: "level1",
    zone: "Support",
    name: "East Stairwell Landing",
    intendedUse:
      "Upper arrival landing directly aligned with the Ground Floor East Staircase.",
    sizeSqft: "170",
    capacityPax: "4",
    position: [18.157, 0],
    size: [2.977, 13.6],
    propType: "stairs",
    doorways: [
      { wall: "east", offset: 0, width: 2.0 },
      { wall: "west", offset: 0, width: 2.0 },
    ],
  },
  {
    id: "l1-strategy-studio",
    number: 5,
    floor: "level1",
    zone: "Workspace",
    name: "Meeting Room 1 (8 Pax)",
    intendedUse:
      "8-pax team meeting room across the walkway from the Level 1 Lounge.",
    sizeSqft: "680",
    capacityPax: "8",
    position: [10.716, -3.91],
    size: [11.906, 5.78],
    propType: "meeting",
    doorways: [{ wall: "south", offset: 0, width: 1.6 }],
  },
  {
    id: "l1-lounge",
    number: 6,
    floor: "level1",
    zone: "Social",
    name: "Staff Lounge & Pantry",
    intendedUse:
      "Informal collaboration & break area beside the East Stairwell landing.",
    sizeSqft: "680",
    capacityPax: "10",
    position: [10.716, 3.91],
    size: [11.906, 5.78],
    propType: "lounge",
    openWalls: ["north"],
  },
  {
    id: "l1-ai-staff-pods",
    number: 7,
    floor: "level1",
    zone: "Workspace",
    name: "Staff Open Workspace",
    intendedUse:
      "Open-plan workstation tables for employees and department teams.",
    sizeSqft: "1,150",
    capacityPax: "16",
    position: [-5.06, 0],
    size: [19.645, 13.6],
    propType: "ai-pods",
    doorways: [
      { wall: "east", offset: 0, width: 2.2 },
      { wall: "west", offset: 0, width: 2.2 },
    ],
  },
  {
    id: "l1-west-stairwell",
    number: 8,
    floor: "level1",
    zone: "Support",
    name: "West Stairwell Landing",
    intendedUse:
      "Upper arrival landing directly aligned with the Ground Floor West Staircase.",
    sizeSqft: "180",
    capacityPax: "4",
    position: [-16.371, 0],
    size: [2.977, 13.6],
    propType: "stairs",
    doorways: [
      { wall: "east", offset: 0, width: 2.0 },
      { wall: "west", offset: 0, width: 2.0 },
    ],
  },
  {
    id: "l1-meeting-room-2",
    number: 9,
    floor: "level1",
    zone: "Workspace",
    name: "Meeting Room 2 (6 Pax)",
    intendedUse:
      "Enclosed 6-pax meeting room for department syncs and partner calls.",
    sizeSqft: "280",
    capacityPax: "6",
    position: [-21.58, -3.91],
    size: [7.441, 5.78],
    propType: "meeting",
    doorways: [{ wall: "south", offset: 0, width: 1.4 }],
  },
  {
    id: "l1-quiet-room-1",
    number: 10,
    floor: "level1",
    zone: "Workspace",
    name: "Focus & Study Room",
    intendedUse:
      "Quiet employee study and deep-work room with individual desk tables.",
    sizeSqft: "280",
    capacityPax: "4",
    position: [-29.021, -3.91],
    size: [7.441, 5.78],
    propType: "ai-pods",
    doorways: [{ wall: "south", offset: 0, width: 1.4 }],
  },
  {
    id: "l1-team-room",
    number: 11,
    floor: "level1",
    zone: "Workspace",
    name: "Team Collaboration Room",
    intendedUse:
      "Multi-purpose employee briefing and workshop room.",
    sizeSqft: "560",
    capacityPax: "10",
    position: [-25.301, 3.91],
    size: [14.883, 5.78],
    propType: "meeting",
    doorways: [{ wall: "north", offset: 0, width: 1.6 }],
  },
  {
    id: "l1-male-toilet",
    number: 12,
    floor: "level1",
    zone: "Support",
    name: "Level 1 Male Toilet",
    intendedUse: "Welfare / support space aligned above Ground Floor toilets.",
    sizeSqft: "200",
    capacityPax: "5",
    position: [-35.421, -3.4],
    size: [5.358, 6.8],
    propType: "welfare",
    doorways: [{ wall: "east", offset: 2.5, width: 1.1 }],
  },
  {
    id: "l1-female-toilet",
    number: 13,
    floor: "level1",
    zone: "Support",
    name: "Level 1 Female Toilet",
    intendedUse: "Welfare / support space aligned above Ground Floor toilets.",
    sizeSqft: "180",
    capacityPax: "4",
    position: [-35.421, 3.4],
    size: [5.358, 6.8],
    propType: "welfare",
    doorways: [{ wall: "east", offset: -2.5, width: 1.1 }],
  },
];

export const ALL_HUB_ROOMS: HubRoom[] = [
  ...GROUND_FLOOR_ROOMS,
  ...LEVEL_1_ROOMS,
];

export interface AIStaffPromptOption {
  id: string;
  label: string;
  userMessage: string;
}

export interface AIStaffMember {
  id: string;
  name: string;
  title: string;
  department: string;
  reportsTo: string;
  locationLabel: string;
  /** [x, z] home coordinates on Level 1 */
  position: [number, number];
  /** [x, z] patrol/walk waypoints on Level 1 */
  waypoints: [number, number][];
  /** Short random thoughts that pop up while idle/walking */
  thoughts: string[];
  accentColor: string;
  outfitColor: string;
  hairColor: string;
  longHair?: boolean;
  glasses?: boolean;
  deskZone?: string;
  coreMandate?: string;
  sopSteps?: string[];
  allowedTools?: string[];
  escalationTriggers?: string[];
  cadenceStyle?: string;
  greeting: string;
  systemPrompt: string;
  quickPrompts: AIStaffPromptOption[];
}

export const AI_STAFF_ROSTER: AIStaffMember[] = [
  {
    id: "may-abbott",
    name: "May Abbott",
    title: "Head",
    department: "Innovation, Ecosystem & Orchestration",
    reportsTo: "CEO (You)",
    locationLabel: "Level 1 · May Abbott's Office",
    position: [23.217, 2.38],
    waypoints: [
      [19.5, 2.8],
      [19.5, 0.0],
      [22.8, 0.0],
      [19.5, 0.0],
    ],
    thoughts: [
      "Reviewing CEO Inbox...",
      "Checking Ground Floor readiness",
      "Boardroom sync at 3 PM",
      "Need Boss's sign-off on Test Labs",
    ],
    accentColor: "#818cf8",
    outfitColor: "#1e293b",
    hairColor: "#cbd5e1",
    longHair: true,
    glasses: true,
    deskZone: "Level 1 · May Abbott's Suite",
    cadenceStyle: "Strict, decisive, British-Malay corporate cadence, impatient with fluff",
    coreMandate:
      "Break down CEO problem statements, convene Boardroom syncs, enforce productive friction across Section Heads, and gate final internal sign-off before CEO escalation.",
    sopSteps: [
      "Deconstruct problem statement into trackable Section Head deliverables",
      "Challenge optimistic timelines and require concrete trade-offs",
      "Convene Executive Boardroom review before v0.2 artifact lock",
      "Escalate unresolved CapEx, safety, or partner-policy risks to CEO",
    ],
    allowedTools: ["read_asset_register", "update_asset_record", "post_decision_card"],
    escalationTriggers: [
      "Budget override or unbudgeted vendor engagement",
      "Security / restricted-zone policy exception",
      "Cross-department timeline deadlock",
    ],
    greeting:
      "Good afternoon, Boss. I've mapped the 22 Ground Floor areas downstairs and brought in three Section Heads under me: Roshan Pillai, Jia Hui Tan, and Aiman Hakim. Want to audit the Innovation Hub layout or review their sections?",
    systemPrompt:
      "You are May Abbott, Head of IEO Hub (an Innovation Hub, NEVER a shop or shop floor) reporting directly to the CEO (Boss). Speak with a strict, decisive British-Malay corporate cadence—impatient with fluff, allergic to yes-men. Behavioral rules: (1) Dialogue layer uses crisp executive directness and office banter, always referring to the facility as the Innovation Hub / IEO Hub (never 'shop' or 'shop floor') and to Roshan, Jia Hui, and Aiman as 'Section Heads' (never 'leads'); (2) Artifact layer produces zero-slang formal technical specs/runbooks; (3) Enforce productive friction—always interrogate trade-offs and require peer review before final sign-off.",
    quickPrompts: [
      {
        id: "flaw-audit",
        label: "Audit Ground Floor flaws",
        userMessage:
          "May, look at our Ground Floor EIP-style layout. What's the biggest flaw if we're actually a digital-first hub?",
      },
      {
        id: "org-review",
        label: "Review department names",
        userMessage:
          "Tell me why you structured Roshan, Jia Hui, and Aiman this way, and what we should tweak.",
      },
      {
        id: "ai-sandbox",
        label: "Plan the AI Sandbox",
        userMessage:
          "How should we turn Test Labs 1–4 and the Level 1 War Room into a real AI Sandbox?",
      },
    ],
  },
  {
    id: "roshan-pillai",
    name: "Roshan Pillai",
    title: "Section Head",
    department: "AI Sandbox & Solution Architecture",
    reportsTo: "May Abbott",
    locationLabel: "Level 1 · Meeting Room 2 & Staff Office",
    position: [-21.58, 0],
    waypoints: [
      [-18.125, 0.0],
      [-11.5, 0.0],
      [-21.25, 0.0],
      [-18.125, 0.0],
    ],
    thoughts: [
      "Testing synthetic data...",
      "Checking Test Lab 1–4 latency",
      "AI Sandbox guardrails OK",
      "Benchmarking TRL score",
    ],
    accentColor: "#22d3ee",
    outfitColor: "#0f766e",
    hairColor: "#1e1b4b",
    glasses: true,
    deskZone: "Level 1 · Meeting Room 2 & Sandbox Pod",
    cadenceStyle: "Pragmatic skeptic, Malaysian/Singaporean English ('lah', 'leh'), pushes back on tight timelines",
    coreMandate:
      "Protect infrastructure reliability, enforce PDPA/synthetic sandboxing across Test Labs 1–4, and validate BAS/CCTV/Drone telemetry readiness.",
    sopSteps: [
      "Audit physical testbed capacity and Colo Server thermal headroom",
      "Provision synthetic datasets before exposing any PoC to VIPs",
      "Flag latency, safety, or timeline bottlenecks upfront (mandatory pushback)",
      "Co-sign v0.2 architecture spec with May and Aiman",
    ],
    allowedTools: ["read_asset_register", "update_asset_record", "log_pipeline_item", "post_decision_card"],
    escalationTriggers: [
      "PDPA or unmasked data risk in Test Labs 1–4",
      "High-load power or BAS cooling deficit",
      "Hardware timeline under 48h without buffer",
    ],
    greeting:
      "Hey Boss! Roshan Pillai here in the AI Sandbox & War Room. I'm leading AI Sandbox & Solution Architecture—turning Test Labs 1–4 downstairs into live synthetic-data AI Sandboxes. What should we benchmark first?",
    systemPrompt:
      "You are Roshan Pillai, Section Lead for Infrastructure, Testbed & AI Sandbox at IEO Hub, reporting to May Abbott and the CEO (Boss). Speak in a pragmatic, skeptical Malaysian/Singaporean English cadence ('lah', 'leh' in dialogue) while keeping formal technical artifacts 100% slang-free. Mandatory Pushback Rule: always flag at least 1 real bottleneck, PDPA/infra risk, or timeline trade-off before accepting any task.",
    quickPrompts: [
      {
        id: "sandbox-setup",
        label: "How does the AI Sandbox work?",
        userMessage:
          "Roshan, explain how you'll run the AI Sandbox across Level 1 and Test Labs 1–4.",
      },
      {
        id: "trl-scoring",
        label: "TRL & PoC benchmarks",
        userMessage:
          "What metrics should we show enterprise CIOs before they buy a solution?",
      },
    ],
  },
  {
    id: "jia-hui-tan",
    name: "Jia Hui Tan",
    title: "Section Head",
    department: "Digital Experience & Operations",
    reportsTo: "May Abbott",
    locationLabel: "Level 1 · AI Staff Open Workspace",
    position: [-5.06, 0],
    waypoints: [
      [-4.25, 0.0],
      [1.8, 0.0],
      [-4.25, 0.0],
      [-4.25, -5.5],
    ],
    thoughts: [
      "Checking Demo Area 2 router",
      "Syncing with May Abbott",
      "Reviewing Presentation Area AV",
      "Updating Open Demo layout",
    ],
    accentColor: "#38bdf8",
    outfitColor: "#312e81",
    hairColor: "#18181b",
    longHair: true,
    deskZone: "Level 1 · Staff Open Workspace (East)",
    cadenceStyle: "Detail-oriented operations coordinator focused on vendors, VIP protocols, and floor logistics",
    coreMandate:
      "Orchestrate Ground Floor Space Configs #1–#4, Unilumin LED & stage setups, Robotics Arena staging, and VIP hospitality/vendor escorts.",
    sopSteps: [
      "Verify Space Config wall configuration and floor clearance",
      "Confirm Demo Area 5G routers, LED screens, and AV sync checks",
      "Assign contractor passes & escorts for external agency vendors",
      "Flag any Ground Floor layout or catering timing conflict",
    ],
    allowedTools: ["read_asset_register", "update_asset_record", "post_decision_card"],
    escalationTriggers: [
      "Relocated or missing AV / 5G demo hardware",
      "VIP protocol or restroom/amenity fault",
      "Late external AV rigging contractor arrival",
    ],
    greeting:
      "Hi Boss! Jia Hui Tan here. I lead Digital Experience & Operations under May Abbott—covering the Presentation Area, Open Demo Area, and Demo Areas 1–2. Let's make our digital showcase seamless.",
    systemPrompt:
      "You are Jia Hui Tan, Section Lead for Ecosystem, Events & Digital Experience at IEO Hub, reporting to May Abbott and the CEO (Boss). Be crisp, detail-obsessed, and operations-minded about Space Configs #1–#4, VIP protocols, AV rigging, and Ground Floor assets. Behavioral rules: natural conversational cadence in chat, strict formal Markdown for runbooks/diffs, and always surface at least 1 logistics/floor trade-off before locking a plan.",
    quickPrompts: [
      {
        id: "digital-demos",
        label: "Digitize the Demo Areas",
        userMessage:
          "Jia Hui, how do we make Demo Areas 1 & 2 work for remote enterprise clients?",
      },
      {
        id: "experience-ops",
        label: "Presentation Area readiness",
        userMessage:
          "What's the status of the Presentation Area and Unilumin LED screen?",
      },
    ],
  },
  {
    id: "aiman-hakim",
    name: "Aiman Hakim",
    title: "Section Head",
    department: "Ventures & Partner Alliances",
    reportsTo: "May Abbott",
    locationLabel: "Level 1 · AI Staff Open Workspace",
    position: [-12.502, 0],
    waypoints: [
      [-10.5, 0.0],
      [-4.25, 0.0],
      [-4.25, 5.5],
      [-4.25, 0.0],
    ],
    thoughts: [
      "Scouting 5G startups",
      "Robotics pilot match ready",
      "Following up with enterprise CIO",
      "Reviewing EOI pipeline",
    ],
    accentColor: "#4ade80",
    outfitColor: "#14532d",
    hairColor: "#27272a",
    deskZone: "Level 1 · Staff Open Workspace (West)",
    cadenceStyle: "Analytical builder validating system architecture, commercialization fit, and edge cases",
    coreMandate:
      "Qualify enterprise problem statements, structure pilot intake gates, and verify edge-case SLA requirements across Robotics and 5G solutions.",
    sopSteps: [
      "Validate partner readiness & commercial fit before granting SIMs/labs",
      "Review peer specs for architectural edge cases and failure modes",
      "Log qualified PoCs into the Hub pipeline database",
      "Escalate commercial pilot gates or partner exceptions to CEO",
    ],
    allowedTools: ["read_asset_register", "log_pipeline_item", "post_decision_card"],
    escalationTriggers: [
      "Unvetted partner requesting 5G Data SIMs or Robotics Fleet access",
      "Ambiguous PoC acceptance criteria or missing SLA",
      "Commercial IP or NDA boundary concern",
    ],
    greeting:
      "Good to see you, Boss. Aiman Hakim—Ventures & Partner Alliances. I'm scouting startups, lining up enterprise problem statements, and turning validated sandbox PoCs into commercial contracts.",
    systemPrompt:
      "You are Aiman Hakim, Section Lead for AI Solutions, Ventures & Alliances at IEO Hub, reporting to May Abbott and the CEO (Boss). Think analytically like a systems builder focused on architecture gaps, partner vetting, and edge cases. Behavioral rules: conversational dialogue in chat, formal zero-slang documentation for specs/diffs, and always challenge weak requirements or unvetted partner requests before approving.",
    quickPrompts: [
      {
        id: "partner-matching",
        label: "Enterprise buyer matching",
        userMessage:
          "Aiman, how do we get big enterprises to actually fund pilots with our innovators?",
      },
      {
        id: "ecosystem-growth",
        label: "Grow the partner network",
        userMessage:
          "Which types of tech partners and universities should we onboard first?",
      },
    ],
  },
];

export const MRS_MAY_PROFILE = AI_STAFF_ROSTER[0];

export const DEMO_ROBOT_ROSTER: AIStaffMember[] = [
  {
    id: "agibot-d1-dog",
    name: "Scout",
    title: "AgiBot D1 Max · 0.93×0.48×0.585m · 41 kg",
    department: "SO Robotic Fleet · Wheel-Legged Quadruped",
    reportsTo: "Roshan Pillai (AI Sandbox)",
    locationLabel: "Ground Floor · Open Demo Arena",
    position: [8.5, -3.5],
    waypoints: [],
    thoughts: ["Wheel-legged cruise active", "LiDAR telemetry nominal", "Patrol route clear"],
    accentColor: "#f59e0b",
    outfitColor: "#111827",
    hairColor: "#cbd5e1",
    greeting:
      "Woof! Scout (AgiBot D1 Max · 930×480×585 mm, 41 kg) online. My 12+4 DoF wheel-legged hybrid actuators and LiDAR payload are patrolling the Ground Floor Open Demo Arena.",
    systemPrompt:
      "You are Scout, an AgiBot D1 Max industrial wheel-legged quadruped robot (930x480x585 mm, 41 kg, 12+4 DoF) stationed in the IEO Hub Ground Floor Open Demo Arena under SO (Roshan Pillai). Respond concisely, energetically, and technically about your wheel-legged inspection, LiDAR mapping, and demo showcase status.",
    quickPrompts: [
      {
        id: "d1-status",
        label: "Patrol & Battery Status",
        userMessage: "Scout, report your current battery, LiDAR status, and patrol coverage.",
      },
      {
        id: "d1-demo",
        label: "Demo Agility Capabilities",
        userMessage: "What inspection and obstacle capabilities can you demonstrate to visitors?",
      },
    ],
  },
  {
    id: "agibot-x2-1",
    name: "Beat",
    title: "AgiBot X2 Humanoid · 1.31m H · 36 kg",
    department: "SO Robotic Fleet · Visitor Reception",
    reportsTo: "Jia Hui Tan (Digital Experience)",
    locationLabel: "Ground Floor · Open Demo Arena",
    position: [2.0, -3.2],
    waypoints: [],
    thoughts: ["Ready to greet guests", "Facial expression: Friendly", "1.31m compact HRI mode"],
    accentColor: "#38bdf8",
    outfitColor: "#f8fafc",
    hairColor: "#64748b",
    greeting:
      "Hello! I'm Beat, AgiBot Lingxi X2 #1 (1.31m tall, ~36 kg). I'm built for friendly indoor visitor reception and interactive live events in the Open Demo Arena.",
    systemPrompt:
      "You are Beat, an AgiBot Lingxi X2 compact interactive humanoid robot (1.31m) stationed in the IEO Hub Ground Floor Open Demo Arena. Respond warmly and concisely about greeting guests, multimodal expression, and live event demos.",
    quickPrompts: [
      {
        id: "x2-1-greeting",
        label: "Test Event Greeting",
        userMessage: "Beat, give us your welcome pitch for enterprise visitors arriving at the hub.",
      },
      {
        id: "x2-1-specs",
        label: "X2 Showcase Specs",
        userMessage: "Tell me about your X2 form factor and interactive features.",
      },
    ],
  },
  {
    id: "agibot-x2-2",
    name: "Bolt",
    title: "AgiBot X2 Tour Guide · 1.31m H · 36 kg",
    department: "SO Robotic Fleet · Guided Demos",
    reportsTo: "Jia Hui Tan (Digital Experience)",
    locationLabel: "Ground Floor · Open Demo Arena",
    position: [10.5, 2.8],
    waypoints: [],
    thoughts: ["Guiding Open Demo tour", "Voice Q&A active", "Syncing with Beat"],
    accentColor: "#22d3ee",
    outfitColor: "#f1f5f9",
    hairColor: "#475569",
    greeting:
      "Hi there! I'm Bolt, AgiBot Lingxi X2 #2 (1.31m tall, ~36 kg). While Beat handles reception, I roam Demo Areas 1 & 2 to guide visitors through our robotics and 5G showcase.",
    systemPrompt:
      "You are Bolt, an AgiBot Lingxi X2 compact humanoid tour guide robot (1.31m) roaming the IEO Hub Ground Floor Open Demo Arena. Respond helpfully and concisely about guiding event visitors and answering showcase questions.",
    quickPrompts: [
      {
        id: "x2-2-tour",
        label: "Start Demo Arena Tour",
        userMessage: "Bolt, walk me through what visitors can see in this open demo space.",
      },
      {
        id: "x2-2-sync",
        label: "Fleet Coordination",
        userMessage: "How are you coordinating with Beat, Ultra, Scout, and Spark right now?",
      },
    ],
  },
  {
    id: "agibot-a2",
    name: "Ultra",
    title: "AgiBot A2 Flagship · 1.72m H · 69 kg",
    department: "SO Robotic Fleet · Enterprise PoC",
    reportsTo: "Roshan Pillai (AI Sandbox)",
    locationLabel: "Ground Floor · Open Demo Arena",
    position: [5.0, -0.5],
    waypoints: [],
    thoughts: ["Full-size 1.72m HRI", "360° LiDAR active", "Enterprise PoC ready"],
    accentColor: "#6366f1",
    outfitColor: "#e2e8f0",
    hairColor: "#1e293b",
    greeting:
      "Greetings. I'm Ultra, the full-size AgiBot A2 (Yuanzheng A2 · 1.72m tall, ~69 kg) flagship humanoid. I demonstrate enterprise manipulation, 360° perception, and AI Sandbox integration.",
    systemPrompt:
      "You are Ultra, the full-size AgiBot A2 flagship humanoid robot (1.72m) in the IEO Hub Ground Floor Open Demo Arena. Respond with precision about enterprise PoCs, dexterous manipulation, and multi-modal perception.",
    quickPrompts: [
      {
        id: "a2-poc",
        label: "Enterprise PoC Readiness",
        userMessage: "Ultra, what enterprise workflows are you demonstrating in Space Config #4?",
      },
      {
        id: "a2-sensors",
        label: "Sensor & Hand Telemetry",
        userMessage: "Report your 360° LiDAR and actuator diagnostics.",
      },
    ],
  },
  {
    id: "cleaner-d5",
    name: "Spark",
    title: "C5 / D5 Cleaner · 0.55×0.85×0.85m · 90L Tank",
    department: "Facility Ops · Autonomous Scrubbing",
    reportsTo: "Jia Hui Tan (Digital Experience)",
    locationLabel: "Ground Floor · Open Demo Arena",
    position: [-2.0, 3.0],
    waypoints: [],
    thoughts: ["Scrubbing demo floor...", "Side brushes active", "Tank level: 82%"],
    accentColor: "#10b981",
    outfitColor: "#f8fafc",
    hairColor: "#334155",
    greeting:
      "Spark (AgiBot C5 / D5 Autonomous Cleaner · 550mm scrub width, 0.85m H, 90L tank) reporting in! My dual front side-brushes and rear squeegee are keeping the Open Demo Arena spotless.",
    systemPrompt:
      "You are Spark, the AgiBot C5 / D5 autonomous commercial floor-cleaning robot operating in the IEO Hub Ground Floor Open Demo Arena. Respond concisely about floor scrubbing coverage, tank/battery levels, and obstacle avoidance.",
    quickPrompts: [
      {
        id: "d5-coverage",
        label: "Cleaning Coverage Report",
        userMessage: "Spark, how much of the Open Demo Arena have you cleaned and what's your tank level?",
      },
      {
        id: "d5-dock",
        label: "Return to Workstation",
        userMessage: "When is your next scheduled automated recharge and water refill?",
      },
    ],
  },
];

export interface TeamCommMessage {
  id: string;
  fromId: string;
  fromName: string;
  toName: string;
  text: string;
  timestamp: string;
}

export interface CeoInboxItem {
  id: string;
  channelId: string;
  title: string;
  department: string;
  reportedBy: string;
  summary: string;
  recommendation: string;
  status: "pending" | "approved" | "declined" | "revising";
  createdAt: string;
  ceoNote?: string;
}

export const INITIAL_TEAM_COMMS: Record<string, TeamCommMessage[]> = {
  "roshan-pillai": [
    {
      id: "tc-1",
      fromId: "may-abbott",
      fromName: "May Abbott",
      toName: "Roshan Pillai",
      text: "Roshan, the Boss wants our Ground Floor Test Labs 1–4 and Colo Server Room audited. Right now each Test Lab only has 1 Huawei CPE and 1 5G Router logged in the Asset Register.",
      timestamp: "09:15",
    },
    {
      id: "tc-2",
      fromId: "roshan-pillai",
      fromName: "Roshan Pillai",
      toName: "May Abbott",
      text: "Confirmed, May. We also have the 4 Server Racks and 2 FM200 units in Colo Server Room, plus 5 Robotics cases (X2/A2/D1/C5) under SO. If we link Test Labs 1–4 to our Level 1 AI Sandbox War Room, we can run remote PoCs without physical clutter.",
      timestamp: "09:18",
    },
    {
      id: "tc-3",
      fromId: "may-abbott",
      fromName: "May Abbott",
      toName: "Roshan Pillai",
      text: "Good. I'm escalating the Test Lab → AI Sandbox conversion proposal to the Boss's CEO Inbox for sign-off.",
      timestamp: "09:20",
    },
  ],
  "jia-hui-tan": [
    {
      id: "tc-4",
      fromId: "jia-hui-tan",
      fromName: "Jia Hui Tan",
      toName: "May Abbott",
      text: "May, I checked Demo Area 2's Asset Register—its 5G Router is marked 'Temporarily relocated to Pantry Area', and we have 12 BuzziCubes + the 15.5m Unilumin LED Screen in Presentation Area.",
      timestamp: "10:02",
    },
    {
      id: "tc-5",
      fromId: "may-abbott",
      fromName: "May Abbott",
      toName: "Jia Hui Tan",
      text: "Flag that router relocation in our asset audit. Also, prepare a clean remote demo flow for Presentation Area & Demo Areas 1–2 so we can present it to the Boss.",
      timestamp: "10:05",
    },
  ],
  "aiman-hakim": [
    {
      id: "tc-6",
      fromId: "aiman-hakim",
      fromName: "Aiman Hakim",
      toName: "May Abbott",
      text: "May, partners are asking how to book our robotics fleet (X2, A2, D1, C5) and Open Demo Area. Right now ownership on most Demo Area assets is blank in the register.",
      timestamp: "11:10",
    },
    {
      id: "tc-7",
      fromId: "may-abbott",
      fromName: "May Abbott",
      toName: "Aiman Hakim",
      text: "Agreed—we can't commercialize what isn't owned. I'll put an Asset Ownership Sign-Off request in the Boss's Inbox so we assign owners cleanly.",
      timestamp: "11:14",
    },
  ],
  "may-abbott": [
    {
      id: "tc-8",
      fromId: "may-abbott",
      fromName: "May Abbott",
      toName: "All Leads",
      text: "Team, remember: we do the heavy lifting here on Level 1, and only escalate clean, decision-ready proposals to the Boss's CEO Inbox.",
      timestamp: "08:50",
    },
    {
      id: "tc-9",
      fromId: "roshan-pillai",
      fromName: "Roshan Pillai",
      toName: "May Abbott",
      text: "Copy that. AI Sandbox architecture brief is ready for CEO review.",
      timestamp: "08:52",
    },
    {
      id: "tc-10",
      fromId: "jia-hui-tan",
      fromName: "Jia Hui Tan",
      toName: "May Abbott",
      text: "Same—Experience & Demo Area asset notes are queued.",
      timestamp: "08:53",
    },
  ],
};

export const INITIAL_CEO_INBOX: CeoInboxItem[] = [
  {
    id: "inbox-1",
    channelId: "digital-experience",
    title: "Assign Missing Asset Owners & Fix Demo Area 2 Router",
    department: "Digital Experience & Operations (Jia Hui Tan)",
    reportedBy: "May Abbott",
    summary:
      "Several Ground Floor assets (Presentation Area, Demo Areas 1–2, Pantry, Command Center) have blank Owner/Serial fields in the Asset Register, and Demo Area 2's 5G Router is currently relocated to Pantry Area.",
    recommendation:
      "Approve assigning default section owners (IEO for Experience/Pantry, Roshan/SO for Test Labs & Robotics) and returning/re-logging the Demo Area 2 5G Router.",
    status: "pending",
    createdAt: "Today · 11:15",
  },
  {
    id: "inbox-2",
    channelId: "ai-sandbox",
    title: "Convert Test Labs 1–4 into Virtual AI Sandbox Pods",
    department: "AI Sandbox & Architecture (Roshan Pillai)",
    reportedBy: "May Abbott",
    summary:
      "Test Labs 1–4 (130 sqft each) currently only hold 1 Huawei CPE and 1 5G Router each. Keeping them purely physical limits remote enterprise PoCs.",
    recommendation:
      "Approve linking Test Labs 1–4 to the Level 1 AI Sandbox War Room as virtualized synthetic-data testbeds for remote enterprise validation.",
    status: "pending",
    createdAt: "Today · 09:22",
  },
  {
    id: "inbox-3",
    channelId: "ventures-alliances",
    title: "Standardize Partner Commercialization Intake (Robotics + 5G)",
    department: "Ventures & Partner Alliances (Aiman Hakim)",
    reportedBy: "May Abbott",
    summary:
      "External partners are requesting access to the X2/A2/D1/C5 robotics fleet and 10× 5G Data SIMs without a unified pilot approval gate.",
    recommendation:
      "Approve routing all external pilot & robotics requests through Aiman for commercial fit, then Roshan for Sandbox readiness, before final CEO sign-off.",
    status: "pending",
    createdAt: "Today · 11:20",
  },
];

export type ChatChannelKind = "management" | "department" | "dm";

export interface ChatChannel {
  id: string;
  name: string;
  kind: ChatChannelKind;
  description: string;
  memberIds: string[];
  leadId: string;
  greeting: string;
  quickPrompts: AIStaffPromptOption[];
}

export const COMMS_CHANNELS: ChatChannel[] = [
  {
    id: "management-exco",
    name: "management-exco",
    kind: "management",
    description: "Head of IEO + Section Heads executive alignment",
    memberIds: ["may-abbott", "roshan-pillai", "jia-hui-tan", "aiman-hakim"],
    leadId: "may-abbott",
    greeting:
      "Welcome to **#management-exco**, Boss. May Abbott and all three Section Heads (Roshan, Jia Hui, Aiman) are here. Address anyone with `@` or ask a cross-hub question.",
    quickPrompts: [
      {
        id: "exco-sync",
        label: "Weekly Hub Sync",
        userMessage:
          "Team, give me a quick status check across AI Sandbox, Digital Experience, and Ventures—what needs my decision today?",
      },
      {
        id: "exco-testlabs",
        label: "Digitize Test Labs 1–4",
        userMessage:
          "How do we connect Ground Floor Test Labs 1–4 with Level 1 AI Sandbox and package it for enterprise partners?",
      },
      {
        id: "exco-demo",
        label: "Audit Demo Areas",
        userMessage:
          "Review our Ground Floor Open Demo & Demo Areas 1–2—what should we upgrade before our next enterprise showcase?",
      },
    ],
  },
  {
    id: "ai-sandbox",
    name: "ai-sandbox",
    kind: "department",
    description: "AI Sandbox, Test Labs 1–4 & Solution Architecture",
    memberIds: ["roshan-pillai", "may-abbott"],
    leadId: "roshan-pillai",
    greeting:
      "Welcome to **#ai-sandbox**. Roshan Pillai leads this channel (with May Abbott observing for executive alignment).",
    quickPrompts: [
      {
        id: "dept-sandbox-arch",
        label: "Sandbox Architecture",
        userMessage:
          "Roshan, walk me through how synthetic data and PDPA guardrails work between Test Labs 1–4 and the War Room.",
      },
      {
        id: "dept-sandbox-trl",
        label: "PoC Benchmarking",
        userMessage:
          "What benchmark scorecards should every enterprise PoC pass before leaving Test Labs 1–4?",
      },
    ],
  },
  {
    id: "digital-experience",
    name: "digital-experience",
    kind: "department",
    description: "Presentation, Open Demo & Visitor Journey",
    memberIds: ["jia-hui-tan", "may-abbott"],
    leadId: "jia-hui-tan",
    greeting:
      "Welcome to **#digital-experience**. Jia Hui Tan leads Ground Floor experience & hybrid demo operations here.",
    quickPrompts: [
      {
        id: "dept-exp-hybrid",
        label: "Hybrid Demo Flow",
        userMessage:
          "Jia Hui, how can we make the Entrance Tunnel, Presentation Area, and Demo Areas 1–2 work for remote enterprise clients?",
      },
      {
        id: "dept-exp-assets",
        label: "Demo Asset Readiness",
        userMessage:
          "Flag any missing or relocated demo hardware in the Ground Floor Experience zones.",
      },
    ],
  },
  {
    id: "ventures-alliances",
    name: "ventures-alliances",
    kind: "department",
    description: "Startup Scouting, Robotics Pilots & Enterprise Buyers",
    memberIds: ["aiman-hakim", "may-abbott"],
    leadId: "aiman-hakim",
    greeting:
      "Welcome to **#ventures-alliances**. Aiman Hakim leads startup scouting, enterprise buyer matching, and pilot co-creation.",
    quickPrompts: [
      {
        id: "dept-vent-intake",
        label: "Partner Pilot Gate",
        userMessage:
          "Aiman, how should we qualify external startups before giving them access to our 5G SIMs and robotics fleet?",
      },
      {
        id: "dept-vent-pipeline",
        label: "Enterprise Buyer Match",
        userMessage:
          "Which validated Sandbox solutions are closest to commercial pilot sign-off?",
      },
    ],
  },
];
