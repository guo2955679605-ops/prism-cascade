import React, { useRef, useState } from 'react';
import { BOARD_SIZE, ConsumableId, GemColor, Tile } from '../engine/types';
import { GemTile } from './GemTile';
import { BoardFxCanvas, BoardFxHandle } from '../fx/BoardFxCanvas';
import { sfx } from '../audio/sfx';

export interface ActiveConsumableMode {
  instanceId: string;
  defId: ConsumableId;
  paintColor?: GemColor;
}

interface GameBoardProps {
  board: Tile[][];
  disabled: boolean;
  isColorBanBoss: boolean;
  bannedColor: GemColor;
  shakeLevel: number;
  activeConsumable: ActiveConsumableMode | null;
  fxRef: React.RefObject<BoardFxHandle>;
  onSwap: (r1: number, c1: number, r2: number, c2: number) => void;
  onDetonateBomb: (row: number, col: number) => void;
  onConsumableCellClick: (row: number, col: number) => void;
  onPolarGloveSwap: (r1: number, c1: number, r2: number, c2: number) => void;
}

export const GameBoard: React.FC<GameBoardProps> = ({
  board,
  disabled,
  isColorBanBoss,
  bannedColor,
  shakeLevel,
  activeConsumable,
  fxRef,
  onSwap,
  onDetonateBomb,
  onConsumableCellClick,
  onPolarGloveSwap
}) => {
  const [selected, setSelected] = useState<{ row: number; col: number } | null>(
    null
  );
  const [hovered, setHovered] = useState<{ row: number; col: number } | null>(
    null
  );
  const pointerStartRef = useRef<{
    row: number;
    col: number;
    x: number;
    y: number;
    swiped: boolean;
  } | null>(null);

  const isCellPreviewed = (r: number, c: number): boolean => {
    if (!activeConsumable || !hovered) return false;
    if (
      activeConsumable.defId === 'mini_bomb' ||
      activeConsumable.defId === 'paint_brush'
    ) {
      return Math.abs(r - hovered.row) <= 1 && Math.abs(c - hovered.col) <= 1;
    }
    if (activeConsumable.defId === 'break_laser') {
      return r === hovered.row && c === hovered.col;
    }
    return false;
  };

  const handleCellAction = (row: number, col: number) => {
    if (disabled) return;
    sfx.unlock();

    // Consumable targeting modes
    if (activeConsumable) {
      if (
        activeConsumable.defId === 'mini_bomb' ||
        activeConsumable.defId === 'paint_brush' ||
        activeConsumable.defId === 'break_laser'
      ) {
        setSelected(null);
        onConsumableCellClick(row, col);
        return;
      }

      if (activeConsumable.defId === 'polar_glove') {
        const tile = board[row][col];
        if (tile.isMonolith || tile.isFrozen) {
          sfx.playInvalid();
          return;
        }
        if (!selected) {
          sfx.playSelect();
          setSelected({ row, col });
        } else if (selected.row === row && selected.col === col) {
          setSelected(null);
        } else if (
          Math.abs(selected.row - row) + Math.abs(selected.col - col) ===
          1
        ) {
          const prev = selected;
          setSelected(null);
          onPolarGloveSwap(prev.row, prev.col, row, col);
        } else {
          sfx.playSelect();
          setSelected({ row, col });
        }
        return;
      }
    }

    const tile = board[row][col];
    if (tile.isMonolith || tile.isFrozen) {
      sfx.playInvalid();
      setSelected(null);
      return;
    }

    if (!selected) {
      sfx.playSelect();
      setSelected({ row, col });
      return;
    }

    // Second tap on same cell -> if Bomb, detonate immediately!
    if (selected.row === row && selected.col === col) {
      if (tile.special === 'bomb') {
        setSelected(null);
        onDetonateBomb(row, col);
      } else {
        setSelected(null);
      }
      return;
    }

    // Adjacent tap -> swap!
    if (Math.abs(selected.row - row) + Math.abs(selected.col - col) === 1) {
      const prev = selected;
      setSelected(null);
      onSwap(prev.row, prev.col, row, col);
    } else {
      sfx.playSelect();
      setSelected({ row, col });
    }
  };

  const handlePointerDown = (
    e: React.PointerEvent,
    row: number,
    col: number
  ) => {
    if (disabled) return;
    sfx.unlock();
    pointerStartRef.current = {
      row,
      col,
      x: e.clientX,
      y: e.clientY,
      swiped: false
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const start = pointerStartRef.current;
    if (!start || start.swiped || disabled) return;

    // Only allow swipe for normal play or polar glove
    if (
      activeConsumable &&
      activeConsumable.defId !== 'polar_glove'
    ) {
      return;
    }

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    const threshold = 20;

    if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

    start.swiped = true;
    let nr = start.row;
    let nc = start.col;
    if (Math.abs(dx) > Math.abs(dy)) {
      nc += dx > 0 ? 1 : -1;
    } else {
      nr += dy > 0 ? 1 : -1;
    }

    if (nr < 0 || nr >= BOARD_SIZE || nc < 0 || nc >= BOARD_SIZE) return;

    setSelected(null);
    if (activeConsumable?.defId === 'polar_glove') {
      onPolarGloveSwap(start.row, start.col, nr, nc);
    } else {
      onSwap(start.row, start.col, nr, nc);
    }
  };

  const handlePointerUp = (row: number, col: number) => {
    const start = pointerStartRef.current;
    pointerStartRef.current = null;
    if (start && start.swiped) return;
    handleCellAction(row, col);
  };

  const shakeStyle =
    shakeLevel > 0
      ? ({ '--shake-amp': `${Math.min(12, shakeLevel)}px` } as React.CSSProperties)
      : undefined;

  return (
    <div
      className={[
        'board-shell',
        shakeLevel > 0 ? 'board-shaking' : '',
        activeConsumable ? 'board-targeting' : ''
      ]
        .filter(Boolean)
        .join(' ')}
      style={shakeStyle}
      onPointerMove={handlePointerMove}
      onPointerCancel={() => {
        pointerStartRef.current = null;
      }}
      onPointerLeave={() => setHovered(null)}
    >
      <div className="board-grid" role="grid" aria-label="8×8 棱镜三消棋盘">
        {board.map((rowArr, r) =>
          rowArr.map((tile, c) => {
            const isSelected =
              selected !== null && selected.row === r && selected.col === c;
            const isBanned =
              isColorBanBoss && tile.color === bannedColor && !tile.isMonolith;
            return (
              <button
                key={tile.id}
                type="button"
                className="board-cell"
                onPointerDown={(e) => handlePointerDown(e, r, c)}
                onPointerUp={() => handlePointerUp(r, c)}
                onPointerEnter={() => setHovered({ row: r, col: c })}
                aria-label={`第${r + 1}行第${c + 1}列`}
              >
                <GemTile
                  tile={tile}
                  isSelected={isSelected}
                  isBannedColor={isBanned}
                  isPreviewHighlighted={isCellPreviewed(r, c)}
                />
              </button>
            );
          })
        )}
      </div>

      <BoardFxCanvas ref={fxRef} />
    </div>
  );
};
