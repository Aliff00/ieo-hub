import {
  GROUND_FLOOR_ROOMS,
  LEVEL_1_ROOMS,
  type DemoLayoutPreset,
  type HubRoom,
} from "@/components/virtual-hub/hub-data";

export function applyModularRoomConfig(
  room: HubRoom,
  demoLayout: DemoLayoutPreset
): HubRoom {
  if (demoLayout === "layout1") return room;

  if (room.id === "gf-demo-area-1") {
    if (demoLayout === "layout2") return { ...room, openWalls: ["west"] };
    if (demoLayout === "layout3") return { ...room, openWalls: ["north"] };
    if (demoLayout === "layout4")
      return { ...room, openWalls: ["north", "west"] };
  }
  if (room.id === "gf-demo-area-2") {
    if (demoLayout === "layout2") return { ...room, openWalls: ["east"] };
    if (demoLayout === "layout3" || demoLayout === "layout4") {
      return { ...room, openWalls: ["north", "east", "west"] };
    }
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

const MIN_X = -38.1;
const MAX_X = 38.1;
const MIN_Z = -6.8;
const MAX_Z = 6.8;
const CELL = 0.4;
const COLS = Math.ceil((MAX_X - MIN_X) / CELL);
const ROWS = Math.ceil((MAX_Z - MIN_Z) / CELL);

const EVENT_ROOM_IDS = new Set([
  "gf-presentation-area",
  "gf-open-demo-area",
  "gf-demo-area-1",
  "gf-demo-area-2",
  "gf-pantry",
]);

export interface GroundNavGrid {
  cols: number;
  rows: number;
  cellSize: number;
  walkable: Uint8Array;
  eventPoints: [number, number][];
  findPath: (
    start: [number, number],
    goal: [number, number]
  ) => [number, number][];
  pickRandomEventPoint: () => [number, number];
  pickRandomDemoArenaPoint: () => [number, number];
}

function toGrid(x: number, z: number): [number, number] {
  const c = Math.max(0, Math.min(COLS - 1, Math.floor((x - MIN_X) / CELL)));
  const r = Math.max(0, Math.min(ROWS - 1, Math.floor((z - MIN_Z) / CELL)));
  return [c, r];
}

function toWorld(c: number, r: number): [number, number] {
  return [MIN_X + (c + 0.5) * CELL, MIN_Z + (r + 0.5) * CELL];
}

function createNavGridCore() {
  const walkable = new Uint8Array(COLS * ROWS);
  walkable.fill(1);

  const blockRect = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    pad = 0.25
  ) => {
    const [c1, r1] = toGrid(x1 - pad, z1 - pad);
    const [c2, r2] = toGrid(x2 + pad, z2 + pad);
    for (let r = r1; r <= r2; r++) {
      for (let c = c1; c <= c2; c++) {
        walkable[r * COLS + c] = 0;
      }
    }
  };

  // Outer perimeter padding
  blockRect(MIN_X, MIN_Z, MAX_X, MIN_Z + 0.15, 0.15);
  blockRect(MIN_X, MAX_Z - 0.15, MAX_X, MAX_Z, 0.15);
  blockRect(MIN_X, MIN_Z, MIN_X + 0.15, MAX_Z, 0.15);
  blockRect(MAX_X - 0.15, MIN_Z, MAX_X, MAX_Z, 0.15);

  return { walkable, blockRect };
}

function blockRoomWalls(
  room: HubRoom,
  blockRect: (x1: number, z1: number, x2: number, z2: number, pad?: number) => void
) {
  const [rx, rz] = room.position;
  const [rw, rd] = room.size;
  const x1 = rx - rw / 2;
  const x2 = rx + rw / 2;
  const z1 = rz - rd / 2;
  const z2 = rz + rd / 2;

  const open = new Set(room.openWalls ?? []);
  const doors = room.doorways ?? [];
  const wallPad = 0.22;

  const addWallSegments = (
    side: "north" | "south" | "east" | "west",
    isHorizontal: boolean,
    fixedCoord: number,
    minCoord: number,
    maxCoord: number
  ) => {
    if (open.has(side)) return;
    const centerBase = (minCoord + maxCoord) / 2;
    const sideDoors = doors
      .filter((d) => d.wall === side)
      .map((d) => {
        const w = d.width ?? 1.2;
        const c = centerBase + (d.offset ?? 0);
        return { start: c - w / 2, end: c + w / 2 };
      })
      .sort((a, b) => a.start - b.start);

    let cursor = minCoord;
    for (const door of sideDoors) {
      if (door.start > cursor + 0.05) {
        if (isHorizontal) {
          blockRect(cursor, fixedCoord, door.start, fixedCoord, wallPad);
        } else {
          blockRect(fixedCoord, cursor, fixedCoord, door.start, wallPad);
        }
      }
      cursor = Math.max(cursor, door.end);
    }
    if (cursor < maxCoord - 0.05) {
      if (isHorizontal) {
        blockRect(cursor, fixedCoord, maxCoord, fixedCoord, wallPad);
      } else {
        blockRect(fixedCoord, cursor, fixedCoord, maxCoord, wallPad);
      }
    }
  };

  addWallSegments("north", true, z1, x1, x2);
  addWallSegments("south", true, z2, x1, x2);
  addWallSegments("west", false, x1, z1, z2);
  addWallSegments("east", false, x2, z1, z2);
}

function createPathfinder(walkable: Uint8Array) {
  const findNearestWalkable = (c0: number, r0: number): [number, number] => {
    if (walkable[r0 * COLS + c0] === 1) return [c0, r0];
    for (let rad = 1; rad <= 10; rad++) {
      for (let dr = -rad; dr <= rad; dr++) {
        for (let dc = -rad; dc <= rad; dc++) {
          const nc = c0 + dc;
          const nr = r0 + dr;
          if (
            nc >= 0 &&
            nc < COLS &&
            nr >= 0 &&
            nr < ROWS &&
            walkable[nr * COLS + nc] === 1
          ) {
            return [nc, nr];
          }
        }
      }
    }
    return [c0, r0];
  };

  return (
    start: [number, number],
    goal: [number, number]
  ): [number, number][] => {
    const [sc0, sr0] = toGrid(start[0], start[1]);
    const [gc0, gr0] = toGrid(goal[0], goal[1]);
    const [sc, sr] = findNearestWalkable(sc0, sr0);
    const [gc, gr] = findNearestWalkable(gc0, gr0);

    const total = COLS * ROWS;
    const gScore = new Float32Array(total).fill(Infinity);
    const fScore = new Float32Array(total).fill(Infinity);
    const cameFrom = new Int32Array(total).fill(-1);
    const closed = new Uint8Array(total);

    const startIdx = sr * COLS + sc;
    const goalIdx = gr * COLS + gc;
    gScore[startIdx] = 0;
    fScore[startIdx] = Math.hypot(gc - sc, gr - sr);

    const openList: number[] = [startIdx];
    const dirs = [
      [1, 0, 1],
      [-1, 0, 1],
      [0, 1, 1],
      [0, -1, 1],
      [1, 1, 1.414],
      [1, -1, 1.414],
      [-1, 1, 1.414],
      [-1, -1, 1.414],
    ];

    while (openList.length > 0) {
      let bestPos = 0;
      for (let i = 1; i < openList.length; i++) {
        if (fScore[openList[i]] < fScore[openList[bestPos]]) bestPos = i;
      }
      const current = openList[bestPos];
      if (current === goalIdx) {
        const path: [number, number][] = [];
        let cur = current;
        while (cur !== -1 && cur !== startIdx) {
          const cr = Math.floor(cur / COLS);
          const cc = cur % COLS;
          path.push(toWorld(cc, cr));
          cur = cameFrom[cur];
        }
        path.reverse();
        const sampled = path.filter(
          (_, i) => i % 2 === 0 || i === path.length - 1
        );
        if (gc === gc0 && gr === gr0) {
          const last = sampled[sampled.length - 1];
          if (
            !last ||
            Math.hypot(last[0] - goal[0], last[1] - goal[1]) > 0.05
          ) {
            sampled.push(goal);
          }
        }
        return sampled;
      }

      openList.splice(bestPos, 1);
      closed[current] = 1;
      const cr = Math.floor(current / COLS);
      const cc = current % COLS;

      for (const [dc, dr, cost] of dirs) {
        const nc = cc + dc;
        const nr = cr + dr;
        if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS) continue;
        const nIdx = nr * COLS + nc;
        if (closed[nIdx] || walkable[nIdx] === 0) continue;
        // Prevent diagonal corner cutting
        if (dc !== 0 && dr !== 0) {
          if (
            walkable[cr * COLS + nc] === 0 ||
            walkable[nr * COLS + cc] === 0
          ) {
            continue;
          }
        }
        const tentative = gScore[current] + cost;
        if (tentative < gScore[nIdx]) {
          cameFrom[nIdx] = current;
          gScore[nIdx] = tentative;
          fScore[nIdx] = tentative + Math.hypot(gc - nc, gr - nr);
          if (!openList.includes(nIdx)) openList.push(nIdx);
        }
      }
    }

    return [goal];
  };
}

export function buildGroundFloorNavGrid(
  demoLayout: DemoLayoutPreset
): GroundNavGrid {
  const { walkable, blockRect } = createNavGridCore();

  const rooms = GROUND_FLOOR_ROOMS.map((r) =>
    applyModularRoomConfig(r, demoLayout)
  );

  // Block non-event / restricted / back-of-house rooms & utility
  blockRect(-38.1, 1.2, -30.33, 6.8, 0.2); // Existing Utility Room
  blockRect(-18.24, -0.3, -15.09, 6.8, 0.2); // West Staircase
  blockRect(15.24, -0.3, 18.69, 6.8, 0.2); // East Staircase

  for (const room of rooms) {
    const [rx, rz] = room.position;
    const [rw, rd] = room.size;
    const x1 = rx - rw / 2;
    const x2 = rx + rw / 2;
    const z1 = rz - rd / 2;
    const z2 = rz + rd / 2;

    if (
      room.zone === "Restricted" ||
      room.zone === "Test Lab" ||
      room.id.startsWith("gf-storage") ||
      room.id.includes("surau") ||
      room.id.includes("toilet") ||
      room.id.includes("cleaner")
    ) {
      blockRect(x1, z1, x2, z2, 0.2);
      continue;
    }

    // Block room walls except openWalls and doorways
    blockRoomWalls(room, blockRect);
  }

  // Space Config #3 divider wall in Open Demo Area
  if (demoLayout === "layout3") {
    blockRect(3.872, -6.8, 3.872, -0.3, 0.22);
  }

  // Block Furniture & Stage Obstacles
  // Presentation Area: Curved L-Stage + 24 Chairs
  blockRect(24.03, -0.3, 25.8, 6.8, 0.25); // Stage West leg
  blockRect(24.03, 5.1, 29.2, 6.8, 0.25); // Stage South leg
  blockRect(27.0, 0.2, 32.9, 3.4, 0.25); // 24 audience chairs

  // Open Demo Area: 4 demo pods, counter, BuzziCubes (cleared in Space Config #3 & #4)
  if (demoLayout !== "layout3" && demoLayout !== "layout4") {
    const openDemo = rooms.find((r) => r.id === "gf-open-demo-area");
    if (openDemo) {
      const [ox, oz] = openDemo.position;
      [-10, -4.5, 0.5, 6].forEach((dx, i) => {
        const pz = oz + (i % 2 === 0 ? 0.5 : -0.6);
        blockRect(ox + dx - 1.1, pz - 0.65, ox + dx + 1.1, pz + 0.65, 0.25);
      });
      blockRect(ox + 11 - 2.1, oz - 2.7, ox + 11 + 2.1, oz - 1.7, 0.25); // Long counter
    }

    // Demo Area 1 & 2: angled table + straight table (cleared in Space Config #4)
    for (const id of ["gf-demo-area-1", "gf-demo-area-2"]) {
      const rm = rooms.find((r) => r.id === id);
      if (rm) {
        const [dx, dz] = rm.position;
        blockRect(dx - 3.3, dz - 1.9, dx - 0.9, dz + 1.9, 0.2);
        blockRect(dx + 0.9, dz - 0.9, dx + 3.5, dz + 1.7, 0.2);
      }
    }
  }

  // Pantry Area: Kitchen cabinet + Fridge + 2 High tables
  const pantry = rooms.find((r) => r.id === "gf-pantry");
  if (pantry) {
    const [px, pz] = pantry.position;
    const [pw] = pantry.size;
    blockRect(px - pw / 2, pz - 3.5, px - pw / 2 + 0.95, pz + 1.1, 0.2);
    blockRect(px + pw * 0.16 - 0.9, pz - 1.8, px + pw * 0.16 + 0.9, pz + 2.1, 0.2);
  }

  // 8 Pax Meeting Room: table + 8 chairs
  const mtg = rooms.find((r) => r.id === "gf-meeting-room");
  if (mtg) {
    const [mx, mz] = mtg.position;
    blockRect(mx - 1.65, mz - 1.4, mx + 2.15, mz + 1.4, 0.2);
  }

  // Collect valid event-zone walkable coordinates
  const eventPoints: [number, number][] = [];
  const demoArenaPoints: [number, number][] = [];
  const demoArenaIds = new Set([
    "gf-open-demo-area",
    "gf-demo-area-1",
    "gf-demo-area-2",
  ]);
  for (const room of rooms) {
    if (!EVENT_ROOM_IDS.has(room.id)) continue;
    const [rx, rz] = room.position;
    const [rw, rd] = room.size;
    const [c1, r1] = toGrid(rx - rw / 2 + 0.5, rz - rd / 2 + 0.5);
    const [c2, r2] = toGrid(rx + rw / 2 - 0.5, rz + rd / 2 - 0.5);
    for (let r = r1; r <= r2; r++) {
      for (let c = c1; c <= c2; c++) {
        if (walkable[r * COLS + c] === 1) {
          const pt = toWorld(c, r);
          eventPoints.push(pt);
          if (demoArenaIds.has(room.id)) {
            demoArenaPoints.push(pt);
          }
        }
      }
    }
  }

  const findPath = createPathfinder(walkable);

  const pickRandomEventPoint = (): [number, number] => {
    if (eventPoints.length === 0) return [29.0, -2.5];
    return eventPoints[Math.floor(Math.random() * eventPoints.length)];
  };

  const pickRandomDemoArenaPoint = (): [number, number] => {
    if (demoArenaPoints.length === 0) return [5.0, -2.5];
    return demoArenaPoints[Math.floor(Math.random() * demoArenaPoints.length)];
  };

  return {
    cols: COLS,
    rows: ROWS,
    cellSize: CELL,
    walkable,
    eventPoints,
    findPath,
    pickRandomEventPoint,
    pickRandomDemoArenaPoint,
  };
}

export interface Level1NavGrid {
  cols: number;
  rows: number;
  cellSize: number;
  walkable: Uint8Array;
  findPath: (
    start: [number, number],
    goal: [number, number]
  ) => [number, number][];
}

export function buildLevel1NavGrid(): Level1NavGrid {
  const { walkable, blockRect } = createNavGridCore();

  for (const room of LEVEL_1_ROOMS) {
    const [rx, rz] = room.position;
    const [rw, rd] = room.size;
    if (room.id.includes("toilet")) {
      blockRect(rx - rw / 2, rz - rd / 2, rx + rw / 2, rz + rd / 2, 0.2);
      continue;
    }
    blockRoomWalls(room, blockRect);
  }

  // Boardroom U-shaped table (leaving outer/head chairs walkable)
  blockRect(29.75, 2.08, 35.15, 3.12, 0.12);
  blockRect(29.75, -3.27, 30.8, 2.6, 0.12);
  blockRect(34.1, -3.27, 35.15, 2.6, 0.12);

  // Mrs May's Office executive desk (leaving chair at [23.217, 5.16] walkable)
  blockRect(22.2, 3.9, 24.2, 4.65, 0.12);

  // Meeting Room 2 central table
  blockRect(-22.6, -4.4, -20.5, -3.4, 0.12);

  return {
    cols: COLS,
    rows: ROWS,
    cellSize: CELL,
    walkable,
    findPath: createPathfinder(walkable),
  };
}
