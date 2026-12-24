import {
  ALL_COLORS,
  BOARD_SIZE,
  BossId,
  ColorPoolState,
  GemColor,
  Tile
} from './types';

let tileUidCounter = 1;
export function nextTileId(): string {
  tileUidCounter += 1;
  return `t_${tileUidCounter}`;
}

export function cloneBoard(board: Tile[][], keepAnimFlags = false): Tile[][] {
  return board.map((row) =>
    row.map((tile) => ({
      ...tile,
      justSpawned: keepAnimFlags ? tile.justSpawned : false,
      justTransformed: keepAnimFlags ? tile.justTransformed : false,
      dropRows: keepAnimFlags ? tile.dropRows : 0,
      isClearing: keepAnimFlags ? tile.isClearing : false,
      clearKind: keepAnimFlags ? tile.clearKind : undefined
    }))
  );
}

export function getActiveColors(pool: ColorPoolState): GemColor[] {
  return ALL_COLORS.filter((c) => pool.weights[c] > 0);
}

export function getDominantColor(pool: ColorPoolState): GemColor {
  const active = getActiveColors(pool);
  let best = active[0] ?? 'blue';
  for (const c of active) {
    if (
      pool.weights[c] > pool.weights[best] ||
      (pool.weights[c] === pool.weights[best] && pool.levels[c] > pool.levels[best])
    ) {
      best = c;
    }
  }
  return best;
}

export function pickWeightedColor(
  pool: ColorPoolState,
  exclude: GemColor[] = []
): GemColor {
  const active = getActiveColors(pool);
  const candidates = active.filter((c) => !exclude.includes(c));
  const list = candidates.length > 0 ? candidates : active;

  const total = list.reduce((sum, c) => sum + pool.weights[c], 0);
  if (total <= 0) return list[0] ?? 'blue';

  let r = Math.random() * total;
  for (const c of list) {
    r -= pool.weights[c];
    if (r <= 0) return c;
  }
  return list[list.length - 1];
}

export interface MatchGroup {
  color: GemColor;
  cells: { row: number; col: number }[];
  maxLineLength: number;
  isFourPlus: boolean;
  isFiveOrShape: boolean;
  anchor: { row: number; col: number };
}

export function findMatchGroups(
  board: Tile[][],
  preferredCells: { row: number; col: number }[] = []
): MatchGroup[] {
  const hLines: { row: number; col: number; color: GemColor; len: number }[][] = [];
  const vLines: { row: number; col: number; color: GemColor; len: number }[][] = [];

  for (let r = 0; r < BOARD_SIZE; r++) {
    let c = 0;
    while (c < BOARD_SIZE) {
      const color = board[r][c].color;
      if (!color || board[r][c].isMonolith) {
        c++;
        continue;
      }
      let end = c + 1;
      while (
        end < BOARD_SIZE &&
        !board[r][end].isMonolith &&
        board[r][end].color === color
      ) {
        end++;
      }
      const len = end - c;
      if (len >= 3) {
        const line = [];
        for (let k = c; k < end; k++) {
          line.push({ row: r, col: k, color, len });
        }
        hLines.push(line);
      }
      c = end;
    }
  }

  for (let c = 0; c < BOARD_SIZE; c++) {
    let r = 0;
    while (r < BOARD_SIZE) {
      const color = board[r][c].color;
      if (!color || board[r][c].isMonolith) {
        r++;
        continue;
      }
      let end = r + 1;
      while (
        end < BOARD_SIZE &&
        !board[end][c].isMonolith &&
        board[end][c].color === color
      ) {
        end++;
      }
      const len = end - r;
      if (len >= 3) {
        const line = [];
        for (let k = r; k < end; k++) {
          line.push({ row: k, col: c, color, len });
        }
        vLines.push(line);
      }
      r = end;
    }
  }

  if (hLines.length === 0 && vLines.length === 0) return [];

  const matchedMap = new Map<
    string,
    { row: number; col: number; color: GemColor; maxLen: number; inH: boolean; inV: boolean }
  >();

  for (const line of hLines) {
    for (const item of line) {
      const key = `${item.row},${item.col}`;
      const existing = matchedMap.get(key);
      if (existing) {
        existing.maxLen = Math.max(existing.maxLen, item.len);
        existing.inH = true;
      } else {
        matchedMap.set(key, {
          row: item.row,
          col: item.col,
          color: item.color,
          maxLen: item.len,
          inH: true,
          inV: false
        });
      }
    }
  }

  for (const line of vLines) {
    for (const item of line) {
      const key = `${item.row},${item.col}`;
      const existing = matchedMap.get(key);
      if (existing) {
        existing.maxLen = Math.max(existing.maxLen, item.len);
        existing.inV = true;
      } else {
        matchedMap.set(key, {
          row: item.row,
          col: item.col,
          color: item.color,
          maxLen: item.len,
          inH: false,
          inV: true
        });
      }
    }
  }

  const visited = new Set<string>();
  const groups: MatchGroup[] = [];
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1]
  ];

  for (const [startKey, startNode] of matchedMap.entries()) {
    if (visited.has(startKey)) continue;
    const queue = [startNode];
    visited.add(startKey);
    const cells: { row: number; col: number }[] = [];
    let maxLineLength = 3;
    let hasCross = false;

    while (queue.length > 0) {
      const cur = queue.shift()!;
      cells.push({ row: cur.row, col: cur.col });
      maxLineLength = Math.max(maxLineLength, cur.maxLen);
      if (cur.inH && cur.inV) hasCross = true;

      for (const [dr, dc] of dirs) {
        const nk = `${cur.row + dr},${cur.col + dc}`;
        if (visited.has(nk)) continue;
        const neighbor = matchedMap.get(nk);
        if (neighbor && neighbor.color === startNode.color) {
          visited.add(nk);
          queue.push(neighbor);
        }
      }
    }

    let anchor = cells[Math.floor(cells.length / 2)];
    for (const pref of preferredCells) {
      const found = cells.find((c) => c.row === pref.row && c.col === pref.col);
      if (found) {
        anchor = found;
        break;
      }
    }

    groups.push({
      color: startNode.color,
      cells,
      maxLineLength,
      isFourPlus: cells.length >= 4,
      isFiveOrShape: cells.length >= 5 || hasCross,
      anchor
    });
  }

  return groups;
}

export function canSwapCells(
  board: Tile[][],
  r1: number,
  c1: number,
  r2: number,
  c2: number,
  ignoreMatchCheck = false
): boolean {
  if (
    r1 < 0 ||
    r1 >= BOARD_SIZE ||
    c1 < 0 ||
    c1 >= BOARD_SIZE ||
    r2 < 0 ||
    r2 >= BOARD_SIZE ||
    c2 < 0 ||
    c2 >= BOARD_SIZE
  ) {
    return false;
  }
  const dist = Math.abs(r1 - r2) + Math.abs(c1 - c2);
  if (dist !== 1) return false;

  const t1 = board[r1][c1];
  const t2 = board[r2][c2];
  if (t1.isMonolith || t2.isMonolith || t1.isFrozen || t2.isFrozen) {
    return false;
  }

  if (ignoreMatchCheck) return true;
  if (t1.special === 'bomb' || t2.special === 'bomb') return true;

  const test = cloneBoard(board);
  test[r1][c1] = { ...t2, row: r1, col: c1 };
  test[r2][c2] = { ...t1, row: r2, col: c2 };
  return findMatchGroups(test).length > 0;
}

export function findBestHintMove(
  board: Tile[][]
): { r1: number; c1: number; r2: number; c2: number } | null {
  let bestMove: { r1: number; c1: number; r2: number; c2: number } | null = null;
  let bestScore = -1;

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (board[r][c].special === 'bomb' && !board[r][c].isFrozen) {
        if (100 > bestScore) {
          bestScore = 100;
          bestMove = { r1: r, c1: c, r2: r, c2: c };
        }
      }

      const pairs: [number, number][] = [];
      if (c + 1 < BOARD_SIZE) pairs.push([r, c + 1]);
      if (r + 1 < BOARD_SIZE) pairs.push([r + 1, c]);

      for (const [nr, nc] of pairs) {
        if (!canSwapCells(board, r, c, nr, nc)) continue;
        const test = cloneBoard(board);
        const t1 = test[r][c];
        const t2 = test[nr][nc];
        test[r][c] = { ...t2, row: r, col: c };
        test[nr][nc] = { ...t1, row: nr, col: nc };
        const groups = findMatchGroups(test);
        const score = groups.reduce(
          (sum, g) => sum + g.cells.length * (g.isFiveOrShape ? 8 : g.isFourPlus ? 4 : 1),
          0
        );
        if (score > bestScore) {
          bestScore = score;
          bestMove = { r1: r, c1: c, r2: nr, c2: nc };
        }
      }
    }
  }
  return bestMove;
}

export function findAnyValidMove(
  board: Tile[][]
): { r1: number; c1: number; r2: number; c2: number } | null {
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (board[r][c].special === 'bomb' && !board[r][c].isFrozen) {
        return { r1: r, c1: c, r2: r, c2: c };
      }
      if (c + 1 < BOARD_SIZE && canSwapCells(board, r, c, r, c + 1)) {
        return { r1: r, c1: c, r2: r, c2: c + 1 };
      }
      if (r + 1 < BOARD_SIZE && canSwapCells(board, r, c, r + 1, c)) {
        return { r1: r, c1: c, r2: r + 1, c2: c };
      }
    }
  }
  return null;
}

export function shuffleBoardSafely(board: Tile[][], pool: ColorPoolState): Tile[][] {
  const next = cloneBoard(board);
  const movableCoords: { row: number; col: number }[] = [];
  const colors: GemColor[] = [];

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const t = next[r][c];
      if (!t.isMonolith && !t.isFrozen && t.color) {
        movableCoords.push({ row: r, col: c });
        colors.push(t.color);
      }
    }
  }

  for (let attempt = 0; attempt < 20; attempt++) {
    for (let i = colors.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [colors[i], colors[j]] = [colors[j], colors[i]];
    }
    for (let i = 0; i < movableCoords.length; i++) {
      const { row, col } = movableCoords[i];
      next[row][col].color = colors[i];
      next[row][col].justTransformed = true;
    }
    if (findMatchGroups(next).length === 0 && findAnyValidMove(next)) {
      return next;
    }
  }

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const t = next[r][c];
      if (t.isMonolith || t.isFrozen) continue;
      const forbidden: GemColor[] = [];
      if (
        c >= 2 &&
        next[r][c - 1].color &&
        next[r][c - 1].color === next[r][c - 2].color
      ) {
        forbidden.push(next[r][c - 1].color!);
      }
      if (
        r >= 2 &&
        next[r - 1][c].color &&
        next[r - 1][c].color === next[r - 2][c].color
      ) {
        forbidden.push(next[r - 1][c].color!);
      }
      t.color = pickWeightedColor(pool, forbidden);
      t.justTransformed = true;
    }
  }
  return next;
}

export function stabilizeBoardNoMatches(board: Tile[][], pool: ColorPoolState): Tile[][] {
  const next = cloneBoard(board);
  let safety = 0;
  while (findMatchGroups(next).length > 0 && safety < 15) {
    safety++;
    const groups = findMatchGroups(next);
    for (const g of groups) {
      const target = g.cells[Math.floor(g.cells.length / 2)];
      const tile = next[target.row][target.col];
      if (!tile.isMonolith && !tile.isFrozen) {
        tile.color = pickWeightedColor(pool, [g.color]);
      }
    }
  }
  if (!findAnyValidMove(next)) {
    return shuffleBoardSafely(next, pool);
  }
  return next;
}

export function createStageBoard(
  pool: ColorPoolState,
  options: {
    isBoss: boolean;
    bossId: BossId;
    hasChromaticPurity: boolean;
    hasVolatileStock?: boolean;
  }
): Tile[][] {
  const board: Tile[][] = [];
  for (let r = 0; r < BOARD_SIZE; r++) {
    const row: Tile[] = [];
    for (let c = 0; c < BOARD_SIZE; c++) {
      const forbidden: GemColor[] = [];
      if (c >= 2 && row[c - 1].color && row[c - 1].color === row[c - 2].color) {
        forbidden.push(row[c - 1].color!);
      }
      if (
        r >= 2 &&
        board[r - 1][c].color &&
        board[r - 1][c].color === board[r - 2][c].color
      ) {
        forbidden.push(board[r - 1][c].color!);
      }
      const color = pickWeightedColor(pool, forbidden);
      row.push({
        id: nextTileId(),
        row: r,
        col: c,
        color,
        special: 'none',
        isGold: false,
        isFrozen: false,
        isMonolith: false,
        dropRows: r + 2
      });
    }
    board.push(row);
  }

  if (options.isBoss) {
    const monolithPositions =
      options.bossId === 'obsidian_monolith'
        ? [
            { row: 2, col: 2 },
            { row: 2, col: 5 },
            { row: 5, col: 3 }
          ]
        : options.bossId === 'prism_tyrant'
        ? [
            { row: 2, col: 2 },
            { row: 5, col: 5 }
          ]
        : [];

    for (const pos of monolithPositions) {
      board[pos.row][pos.col] = {
        id: nextTileId(),
        row: pos.row,
        col: pos.col,
        color: null,
        special: 'none',
        isGold: false,
        isFrozen: false,
        isMonolith: true,
        dropRows: 0
      };
    }
  }

  if (options.hasChromaticPurity) {
    const mainColor = getDominantColor(pool);
    const candidates: { row: number; col: number }[] = [];
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        const t = board[r][c];
        if (!t.isMonolith && t.color && t.color !== mainColor) {
          candidates.push({ row: r, col: c });
        }
      }
    }
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    let converted = 0;
    for (const pos of candidates) {
      if (converted >= 3) break;
      const oldColor = board[pos.row][pos.col].color;
      board[pos.row][pos.col].color = mainColor;
      if (findMatchGroups(board).length === 0) {
        board[pos.row][pos.col].justTransformed = true;
        converted++;
      } else {
        board[pos.row][pos.col].color = oldColor;
      }
    }
  }

  if (options.hasVolatileStock) {
    const cells: { row: number; col: number }[] = [];
    for (let r = 1; r < BOARD_SIZE - 1; r++) {
      for (let c = 1; c < BOARD_SIZE - 1; c++) {
        if (!board[r][c].isMonolith) cells.push({ row: r, col: c });
      }
    }
    if (cells.length > 0) {
      const pick = cells[Math.floor(Math.random() * cells.length)];
      board[pick.row][pick.col].special = 'bomb';
    }
  }

  if (!findAnyValidMove(board)) {
    return shuffleBoardSafely(board, pool);
  }
  return board;
}

export function applyGravityAndRefill(
  board: Tile[][],
  clearedKeys: Set<string>,
  pool: ColorPoolState,
  spawnedBombs: Map<string, GemColor>
): Tile[][] {
  const next: (Tile | null)[][] = Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE }, () => null)
  );

  for (let c = 0; c < BOARD_SIZE; c++) {
    const survivors: { tile: Tile; origRow: number }[] = [];
    for (let r = BOARD_SIZE - 1; r >= 0; r--) {
      const key = `${r},${c}`;
      if (spawnedBombs.has(key)) {
        const bombColor = spawnedBombs.get(key)!;
        survivors.push({
          origRow: r,
          tile: {
            id: nextTileId(),
            row: r,
            col: c,
            color: bombColor,
            special: 'bomb',
            isGold: board[r][c].isGold,
            isFrozen: false,
            isMonolith: false,
            justTransformed: true
          }
        });
      } else if (!clearedKeys.has(key)) {
        survivors.push({
          origRow: r,
          tile: {
            ...board[r][c],
            justSpawned: false,
            justTransformed: false,
            isClearing: false,
            clearKind: undefined
          }
        });
      }
    }

    let writeRow = BOARD_SIZE - 1;
    for (const item of survivors) {
      const drop = Math.max(0, writeRow - item.origRow);
      next[writeRow][c] = {
        ...item.tile,
        row: writeRow,
        col: c,
        dropRows: drop
      };
      writeRow--;
    }

    const numNew = writeRow + 1;
    while (writeRow >= 0) {
      next[writeRow][c] = {
        id: nextTileId(),
        row: writeRow,
        col: c,
        color: pickWeightedColor(pool),
        special: 'none',
        isGold: false,
        isFrozen: false,
        isMonolith: false,
        justSpawned: true,
        dropRows: numNew + 1
      };
      writeRow--;
    }
  }

  return next as Tile[][];
}

export function countMonoliths(board: Tile[][]): number {
  let count = 0;
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (board[r][c].isMonolith) count++;
    }
  }
  return count;
}

export function countBoardColors(board: Tile[][]): Record<GemColor, number> {
  const counts: Record<GemColor, number> = {
    red: 0,
    blue: 0,
    green: 0,
    yellow: 0,
    purple: 0
  };
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const color = board[r][c].color;
      if (color) counts[color]++;
    }
  }
  return counts;
}
