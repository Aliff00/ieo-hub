import type { DemoLayoutPreset } from "@/components/virtual-hub/hub-data";
import type { WeatherCondition } from "@/lib/hub-telemetry";

export type VendorRole = "av-engineer" | "waiter" | "cleaner" | "security";

export interface VendorNpcState {
  id: string;
  role: VendorRole;
  roleLabel: string;
  name: string;
  color: string;
  zoneLabel: string;
  startPos: [number, number];
  patrolPoints: [number, number][];
  permitLogged: boolean;
  escorted: boolean;
  nearRestricted: boolean;
}

export type ChaosFaultType =
  | "bidet_jam"
  | "av_late"
  | "unescorted_vendor"
  | "storm_burst";

export interface WargameIncident {
  id: string;
  type: ChaosFaultType;
  title: string;
  severity: "high" | "medium";
  triggeredAt: string;
  summary: string;
  mitigationAction: string;
  resolved: boolean;
  resolvedAt?: string;
  ownerName: string;
}

export interface WargameConfig {
  active: boolean;
  scenarioName: string;
  guestCount: number;
  vipWaveMode: "staggered" | "single-convoy";
  shuttleLoopEnabled: boolean;
}

export const INITIAL_WARGAME_CONFIG: WargameConfig = {
  active: false,
  scenarioName: "Ministry VIP Innovation Showcase",
  guestCount: 24,
  vipWaveMode: "staggered",
  shuttleLoopEnabled: true,
};

export const INITIAL_VENDOR_NPCS: VendorNpcState[] = [
  {
    id: "vendor-av-1",
    role: "av-engineer",
    roleLabel: "AV Engineer",
    name: "Rigging Lead (Ext)",
    color: "#f59e0b",
    zoneLabel: "Presentation Area & Stage",
    startPos: [28.5, 4.5],
    patrolPoints: [
      [28.5, 4.5],
      [26.5, -2.5],
      [33.5, 1.5],
    ],
    permitLogged: false,
    escorted: true,
    nearRestricted: false,
  },
  {
    id: "vendor-waiter-1",
    role: "waiter",
    roleLabel: "Agency Waiter",
    name: "Catering Steward (Ext)",
    color: "#e2e8f0",
    zoneLabel: "Pantry & Open Demo Area",
    startPos: [-8.5, 3.0],
    patrolPoints: [
      [-8.5, 3.0],
      [2.0, -3.5],
      [14.0, -3.5],
    ],
    permitLogged: true,
    escorted: true,
    nearRestricted: false,
  },
  {
    id: "vendor-cleaner-1",
    role: "cleaner",
    roleLabel: "Cleaning Crew",
    name: "Hygiene Tech (Ext)",
    color: "#14b8a6",
    zoneLabel: "Demo Areas & Restrooms",
    startPos: [5.0, 2.5],
    patrolPoints: [
      [5.0, 2.5],
      [21.5, 2.0],
      [12.0, -4.0],
    ],
    permitLogged: true,
    escorted: true,
    nearRestricted: false,
  },
  {
    id: "vendor-sec-1",
    role: "security",
    roleLabel: "Security Guard",
    name: "Perimeter Marshal (Ext)",
    color: "#3b82f6",
    zoneLabel: "Entrance & Spine Corridor",
    startPos: [-11.5, -1.55],
    patrolPoints: [
      [-11.5, -1.55],
      [-23.5, -1.55],
      [34.0, 5.5],
    ],
    permitLogged: true,
    escorted: true,
    nearRestricted: false,
  },
];

export const CHAOS_CATALOG: Record<
  ChaosFaultType,
  {
    title: string;
    severity: "high" | "medium";
    summary: string;
    mitigationAction: string;
    ownerId: string;
    ownerName: string;
    roomTarget?: string;
  }
> = {
  bidet_jam: {
    title: "Smart Electric Bidet Toilet Jam",
    severity: "medium",
    summary:
      "Ground Floor Unisex Restroom bidet valve jammed in open flush cycle; sensor fault flagged in BAS.",
    mitigationAction:
      "Lock Ground Floor cubicle remotely, dispatch Hygiene Tech maintenance, and reroute VIPs to Level 1 Welfare Suite.",
    ownerId: "jia-hui-tan",
    ownerName: "Jia Hui Tan",
    roomTarget: "gf-unisex-toilet",
  },
  av_late: {
    title: "Late AV Rigging & LED Wall Sync Fault",
    severity: "high",
    summary:
      "External AV engineer arrived late at Main Boom Gate; Presentation Area LED controller reports frame drop.",
    mitigationAction:
      "Issue express loading-bay clearance, log after-hours contractor permit, and force dual-link HDMI failover sync.",
    ownerId: "jia-hui-tan",
    ownerName: "Jia Hui Tan",
    roomTarget: "gf-presentation-area",
  },
  unescorted_vendor: {
    title: "Unescorted Contractor Near Restricted Zone",
    severity: "high",
    summary:
      "HikCentral GF-CAM-10/13 detected unescorted external contractor approaching Spine Corridor & Colo Server Room.",
    mitigationAction:
      "Dispatch Security Guard patrol, verify contractor pass, and escort vendor back to Presentation/Open Demo zone.",
    ownerId: "roshan-pillai",
    ownerName: "Roshan Pillai",
    roomTarget: "gf-colo-server",
  },
  storm_burst: {
    title: "Heavy Thunderstorm & High Wind Interlock",
    severity: "high",
    summary:
      "Sudden wind gust (>38 km/h) and rain squall detected; rooftop Drone-in-a-Box weather interlock triggered.",
    mitigationAction:
      "Retract drone mast into AC nest, hand perimeter watch to 19 outdoor HikCentral CCTVs, and shelter VIP shuttle under canopy.",
    ownerId: "may-abbott",
    ownerName: "May Abbott",
  },
};

export function compileEventRunbookMarkdown(params: {
  config: WargameConfig;
  demoLayout: DemoLayoutPreset;
  vendors: VendorNpcState[];
  incidents: WargameIncident[];
  weather: WeatherCondition;
}): string {
  const { config, demoLayout, vendors, incidents, weather } = params;
  const resolvedCount = incidents.filter((i) => i.resolved).length;
  const openCount = incidents.length - resolvedCount;

  const vendorRows = vendors
    .map(
      (v) =>
        `| ${v.roleLabel} (${v.name}) | ${v.zoneLabel} | ${
          v.permitLogged ? "Logged" : "PENDING"
        } | ${v.nearRestricted ? "RESTRICTED ALERT" : v.escorted ? "Escorted" : "Unescorted"} |`
    )
    .join("\n");

  const incidentLines =
    incidents.length === 0
      ? "- No chaos faults injected during this run."
      : incidents
          .map(
            (inc, idx) =>
              `${idx + 1}. **[${inc.resolved ? "MITIGATED" : "OPEN"}] ${
                inc.title
              }** (${inc.severity.toUpperCase()} · ${inc.triggeredAt})\n   - **Trigger:** ${
                inc.summary
              }\n   - **Mitigation (${inc.ownerName}):** ${
                inc.mitigationAction
              }${inc.resolvedAt ? ` *(Resolved at ${inc.resolvedAt})*` : ""}`
          )
          .join("\n");

  return `# Event Operations Runbook (SOP) — ${config.scenarioName}

## 1. Event & Spatial Configuration
- **Scenario Status:** ${config.active ? "Active Wargame" : "Standby / Post-Run"}
- **VIP / Guest Volume:** ${config.guestCount} guests (${
    config.vipWaveMode === "staggered"
      ? "Staggered 2-Wave Arrival"
      : "Single Convoy Arrival"
  })
- **Ground Floor Preset:** \`${demoLayout}\`
- **Shuttle Van Loop:** ${
    config.shuttleLoopEnabled
      ? "Enabled (Boom Gate IN → Front Canopy Drop-off → Loop Road Exit)"
      : "Disabled"
  }
- **Weather Posture:** ${weather.toUpperCase()} (${
    weather === "storm"
      ? "Drone Mast Retracted · 19 Outdoor CCTVs Primary"
      : "Drone-in-a-Box Elevated · Outdoor CCTVs Assisting"
  })

## 2. Outsourced Vendor Permit & Escort Matrix
| Role | Assigned Zone | Entry Permit | Escort & Access Status |
| :--- | :--- | :--- | :--- |
${vendorRows}

## 3. Incident & Fault Mitigation Log (${resolvedCount}/${incidents.length} Resolved)
${incidentLines}

## 4. Sign-Off Checklist
- [${openCount === 0 ? "x" : " "}] All injected chaos faults mitigated and closed (${openCount} open)
- [${
    vendors.every((v) => v.permitLogged && !v.nearRestricted) ? "x" : " "
  }] All external vendor permits verified and restricted-zone alerts cleared
- [${config.shuttleLoopEnabled ? "x" : " "}] Main Boom Gate & Shuttle Drop-off loop clear of single-road congestion
- [x] HikCentral 41-camera watch (22 indoor / 19 outdoor) confirmed nominal
`;
}
