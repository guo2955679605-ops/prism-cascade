import React, { useRef, useState } from 'react';
import { BOARD_SIZE, ConsumableId, GemColor, Tile } from '../engine/types';
import { canSwapCells } from '../engine/board';
import { GemTile, SwapVisualOffset } from './GemTile';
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
  liveCombo: number;
  isSlamming: boolean;
  hintMove: { r1: number; c1: number; r2: number; c2: number } | null;
  activeConsumable: ActiveConsumableMode | null;
  fxRef: React.RefObject<BoardFxHandle>;
  onSwap: (r1: number, c1: number, r2: number, c2: number) => void;
  onDetonateBomb: (row: number, col: number) => void;
  onConsumableCellClick: (row: number, col: number) => void;
  onPolarGloveSwap: (r1: number, c1: number, r2: number, c2: number) => void;
  onUserActivity?: () => void;
}

interface SwapVisualState {
  r1: number;
  c1: number;
  r2: number;
  c2: number;
  invalid: boolean;
}

export const GameBoard: React.FC<GameBoardProps> = ({
  board,
  disabled,
  isColorBanBoss,
  bannedColor,
  shakeLevel,
  liveCombo,
  isSlamming,
  hintMove,
  activeConsumable,
  fxRef,
  onSwap,
  onDetonateBomb,
  onConsumableCellClick,
  onPolarGloveSwap,
  onUserActivity
}) => {
  const [selected, setSelected] = useState<{ row: number; col: number } | null>(
    null
  );
  const [hovered, setHovered] = useState<{ row: number; col: number } | null>(
    null
  );
  const [swapAnim, setSwapAnim] = useState<SwapVisualState | null>(null);
  const pointerStartRef = useRef<{
    row: number;
    col: number;
    x: number;
    y: number;
    swiped: boolean;
  } | null>(null);

  const isBusy = disabled || swapAnim !== null;

  const triggerSwapWithSlide = (
    r1: number,
    c1: number,
    r2: number,
    c2: number,
    isPolarGlove: boolean
  ) => {
    const valid = canSwapCells(board, r1, c1, r2, c2, isPolarGlove);
    if (!valid) {
      sfx.playInvalid();
      setSwapAnim({ r1, c1, r2, c2, invalid: true });
      window.setTimeout(() => setSwapAnim(null), 230);
      return;
    }

    sfx.playSwap();
    setSwapAnim({ r1, c1, r2, c2, invalid: false });
    window.setTimeout(() => {
      setSwapAnim(null);
      if (isPolarGlove) {
        onPolarGloveSwap(r1, c1, r2, c2);
      } else {
        onSwap(r1, c1, r2, c2);
      }
    }, 135);
  };

  const getSwapOffset = (r: number, c: number): SwapVisualOffset | undefined => {
    if (!swapAnim) return undefined;
    if (r === swapAnim.r1 && c === swapAnim.c1) {
      return {
        dx: swapAnim.c2 - swapAnim.c1,
        dy: swapAnim.r2 - swapAnim.r1,
        invalid: swapAnim.invalid
      };
    }
    if (r === swapAnim.r2 && c === swapAnim.c2) {
      return {
        dx: swapAnim.c1 - swapAnim.c2,
        dy: swapAnim.r1 - swapAnim.r2,
        invalid: swapAnim.invalid
      };
    }
    return undefined;
  };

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
    if (isBusy) return;
    sfx.unlock();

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
          triggerSwapWithSlide(prev.row, prev.col, row, col, true);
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

    if (selected.row === row && selected.col === col) {
      if (tile.special === 'bomb') {
        setSelected(null);
        onDetonateBomb(row, col);
      } else {
        setSelected(null);
      }
      return;
    }

    if (Math.abs(selected.row - row) + Math.abs(selected.col - col) === 1) {
      const prev = selected;
      setSelected(null);
      triggerSwapWithSlide(prev.row, prev.col, row, col, false);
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
    if (isBusy) return;
    sfx.unlock();
    onUserActivity?.();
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
    if (!start || start.swiped || isBusy) return;

    if (activeConsumable && activeConsumable.defId !== 'polar_glove') {
      return;
    }

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    const threshold = 18;

    if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

    let nr = start.row;
    let nc = start.col;
    if (Math.abs(dx) > Math.abs(dy)) {
      nc += dx > 0 ? 1 : -1;
    } else {
      nr += dy > 0 ? 1 : -1;
    }

    if (nr < 0 || nr >= BOARD_SIZE || nc < 0 || nc >= BOARD_SIZE) return;

    start.swiped = true;
    setSelected(null);
    triggerSwapWithSlide(
      start.row,
      start.col,
      nr,
      nc,
      activeConsumable?.defId === 'polar_glove'
    );
  };

  const handlePointerUp = (row: number, col: number) => {
    const start = pointerStartRef.current;
    pointerStartRef.current = null;
    if (start && start.swiped) return;
    handleCellAction(start ? start.row : row, start ? start.col : col);
  };

  const shakeStyle =
    shakeLevel > 0
      ? ({ '--shake-amp': `${Math.min(14, shakeLevel)}px` } as React.CSSProperties)
      : undefined;

  const hypeClass = isSlamming
    ? 'board-hype-slam'
    : liveCombo >= 4
    ? 'board-hype-3'
    : liveCombo >= 2
    ? 'board-hype-2'
    : '';

  return (
    <div
      className={[
        'board-shell',
        shakeLevel > 0 ? 'board-shaking' : '',
        activeConsumable ? 'board-targeting' : '',
        hypeClass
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
            const isHinted =
              !disabled &&
              !activeConsumable &&
              hintMove !== null &&
              ((hintMove.r1 === r && hintMove.c1 === c) ||
                (hintMove.r2 === r && hintMove.c2 === c));
            return (
              <button
                key={`${r}_${c}`}
                type="button"
                className="board-cell"
                onPointerDown={(e) => handlePointerDown(e, r, c)}
                onPointerUp={() => handlePointerUp(r, c)}
                onPointerEnter={() => setHovered({ row: r, col: c })}
                aria-label={`第${r + 1}行第${c + 1}列`}
              >
                <GemTile
                  key={`${tile.id}_${tile.isClearing ? 'clr' : tile.dropRows ?? 0}`}
                  tile={tile}
                  isSelected={isSelected}
                  isBannedColor={isBanned}
                  isPreviewHighlighted={isCellPreviewed(r, c)}
                  isHinted={isHinted}
                  swapOffset={getSwapOffset(r, c)}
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
