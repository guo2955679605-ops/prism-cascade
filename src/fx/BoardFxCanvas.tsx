import React, { useEffect, useImperativeHandle, useRef } from 'react';
import { BOARD_SIZE, FxEvent } from '../engine/types';

export interface BoardFxHandle {
  emit: (events: FxEvent[]) => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  shape: 'shard' | 'streak' | 'star';
  rotation: number;
  vRot: number;
  gravity: number;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
  delay: number;
  lineWidth: number;
  fillCore?: boolean;
}

interface MatchBeam {
  points: { x: number; y: number }[];
  color: string;
  life: number;
  maxLife: number;
}

interface LightningPillar {
  x: number;
  colWidth: number;
  color: string;
  life: number;
  maxLife: number;
  arcs: { x: number; y: number }[][];
}

interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  subtext?: string;
  color: string;
  life: number;
  maxLife: number;
  large?: boolean;
}

interface KineticBanner {
  text: string;
  subtext?: string;
  color: string;
  life: number;
  maxLife: number;
  isSlam?: boolean;
}

export const BoardFxCanvas = React.forwardRef<BoardFxHandle>((_, ref) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const wavesRef = useRef<Shockwave[]>([]);
  const beamsRef = useRef<MatchBeam[]>([]);
  const boltsRef = useRef<LightningPillar[]>([]);
  const popupsRef = useRef<FloatingPopup[]>([]);
  const bannersRef = useRef<KineticBanner[]>([]);
  const flashRef = useRef<{ alpha: number; color: string }>({
    alpha: 0,
    color: '#ffffff'
  });

  useImperativeHandle(ref, () => ({
    emit(events: FxEvent[]) {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      if (w === 0 || h === 0) return;

      const cellW = w / BOARD_SIZE;
      const cellH = h / BOARD_SIZE;

      for (const ev of events) {
        const cx = ((ev.col ?? 3.5) + 0.5) * cellW;
        const cy = ((ev.row ?? 3.5) + 0.5) * cellH;
        const color = ev.color ?? '#38bdf8';

        if (ev.type === 'match_beam' && ev.cells && ev.cells.length >= 2) {
          const sorted = [...ev.cells].sort((a, b) =>
            a.row === b.row ? a.col - b.col : a.row - b.row
          );
          const points = sorted.map((cell) => ({
            x: (cell.col + 0.5) * cellW,
            y: (cell.row + 0.5) * cellH
          }));
          beamsRef.current.push({
            points,
            color,
            life: 0,
            maxLife: 0.42
          });
        } else if (
          ev.type === 'burst' ||
          ev.type === 'ice_shatter' ||
          ev.type === 'monolith_break'
        ) {
          const isMonolith = ev.type === 'monolith_break';
          const isIce = ev.type === 'ice_shatter';
          const count = isMonolith ? 26 : isIce ? 18 : 14;

          // Local radial flare ring on every cleared tile
          wavesRef.current.push({
            x: cx,
            y: cy,
            radius: cellW * 0.14,
            maxRadius: cellW * (isMonolith ? 1.5 : 0.95),
            color,
            life: 0,
            maxLife: isMonolith ? 0.52 : 0.34,
            delay: 0,
            lineWidth: isMonolith ? 6 : 3.5,
            fillCore: true
          });

          for (let i = 0; i < count; i++) {
            const angle =
              (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
            const speed = (isMonolith ? 130 : 95) + Math.random() * 240;
            particlesRef.current.push({
              x: cx,
              y: cy,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed - 55,
              size: isMonolith
                ? 6 + Math.random() * 6
                : 4.5 + Math.random() * 5.5,
              color: i % 4 === 0 ? '#ffffff' : color,
              life: 0,
              maxLife: 0.52 + Math.random() * 0.32,
              shape: i % 3 === 0 ? 'streak' : 'shard',
              rotation: Math.random() * Math.PI * 2,
              vRot: (Math.random() - 0.5) * 16,
              gravity: 420
            });
          }
        } else if (ev.type === 'bomb_wave') {
          const rCells = (ev.radius ?? 1) + 0.95;
          // 3 staggered blazing plasma shockwaves + fireball core!
          wavesRef.current.push({
            x: cx,
            y: cy,
            radius: cellW * 0.25,
            maxRadius: cellW * rCells * 1.12,
            color: '#ff3d6e',
            life: 0,
            maxLife: 0.52,
            delay: 0,
            lineWidth: 10,
            fillCore: true
          });
          wavesRef.current.push({
            x: cx,
            y: cy,
            radius: cellW * 0.15,
            maxRadius: cellW * rCells * 0.95,
            color: '#fb923c',
            life: 0,
            maxLife: 0.45,
            delay: 0.04,
            lineWidth: 7
          });
          wavesRef.current.push({
            x: cx,
            y: cy,
            radius: cellW * 0.1,
            maxRadius: cellW * rCells * 0.78,
            color: '#fef08a',
            life: 0,
            maxLife: 0.36,
            delay: 0.08,
            lineWidth: 4
          });

          for (let i = 0; i < 46; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 150 + Math.random() * 340;
            const colors = ['#ffffff', '#fef08a', '#fb923c', '#ff3d6e'];
            particlesRef.current.push({
              x: cx,
              y: cy,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              size: 4 + Math.random() * 5.5,
              color: colors[i % colors.length],
              life: 0,
              maxLife: 0.55 + Math.random() * 0.35,
              shape: i % 2 === 0 ? 'streak' : 'star',
              rotation: Math.random() * Math.PI * 2,
              vRot: (Math.random() - 0.5) * 14,
              gravity: 220
            });
          }
          flashRef.current = { alpha: 0.38, color: '#ff6b4a' };
        } else if (ev.type === 'lightning') {
          const colX = ((ev.col ?? 3) + 0.5) * cellW;
          const arcs: { x: number; y: number }[][] = [];
          for (let a = 0; a < 3; a++) {
            const segments: { x: number; y: number }[] = [];
            const steps = 16;
            for (let i = 0; i <= steps; i++) {
              const y = (h * i) / steps;
              const jitter =
                i === 0 || i === steps
                  ? 0
                  : (Math.random() - 0.5) * cellW * (a === 0 ? 0.85 : 1.25);
              segments.push({ x: colX + jitter, y });
            }
            arcs.push(segments);
          }
          boltsRef.current.push({
            x: colX,
            colWidth: cellW,
            color: '#38bdf8',
            life: 0,
            maxLife: 0.52,
            arcs
          });
          // Sparks bursting horizontally from every row of the struck column
          for (let row = 0; row < BOARD_SIZE; row++) {
            const ry = (row + 0.5) * cellH;
            for (let k = 0; k < 5; k++) {
              const dir = k % 2 === 0 ? 1 : -1;
              particlesRef.current.push({
                x: colX + (Math.random() - 0.5) * cellW * 0.4,
                y: ry,
                vx: dir * (120 + Math.random() * 220),
                vy: (Math.random() - 0.5) * 160,
                size: 4 + Math.random() * 4,
                color: k % 2 === 0 ? '#ffffff' : '#38bdf8',
                life: 0,
                maxLife: 0.42 + Math.random() * 0.25,
                shape: 'streak',
                rotation: 0,
                vRot: 0,
                gravity: 160
              });
            }
          }
          flashRef.current = { alpha: 0.42, color: '#38bdf8' };
        } else if (ev.type === 'gold_spark') {
          wavesRef.current.push({
            x: cx,
            y: cy,
            radius: 4,
            maxRadius: cellW * 1.15,
            color: '#facc15',
            life: 0,
            maxLife: 0.48,
            delay: 0,
            lineWidth: 4.5,
            fillCore: true
          });
          for (let i = 0; i < 14; i++) {
            const angle = (Math.PI * 2 * i) / 14;
            particlesRef.current.push({
              x: cx,
              y: cy,
              vx: Math.cos(angle) * (80 + Math.random() * 120),
              vy: Math.sin(angle) * (80 + Math.random() * 120) - 40,
              size: 5 + Math.random() * 4,
              color: i % 2 === 0 ? '#fef08a' : '#facc15',
              life: 0,
              maxLife: 0.55,
              shape: 'star',
              rotation: 0,
              vRot: 8,
              gravity: 120
            });
          }
        } else if (ev.type === 'overload') {
          flashRef.current = { alpha: 0.55, color: '#f472b6' };
          ['#38bdf8', '#f472b6', '#facc15'].forEach((colHex, idx) => {
            wavesRef.current.push({
              x: w / 2,
              y: h / 2,
              radius: 10,
              maxRadius: w * (0.95 - idx * 0.12),
              color: colHex,
              life: 0,
              maxLife: 0.72,
              delay: idx * 0.06,
              lineWidth: 11 - idx * 2,
              fillCore: idx === 0
            });
          });
          for (let i = 0; i < 54; i++) {
            const angle = (Math.PI * 2 * i) / 54;
            const palette = ['#ff3d6e', '#38bdf8', '#22e58b', '#facc15', '#c084fc'];
            particlesRef.current.push({
              x: w / 2,
              y: h / 2,
              vx: Math.cos(angle) * (180 + Math.random() * 260),
              vy: Math.sin(angle) * (180 + Math.random() * 260),
              size: 6 + Math.random() * 5,
              color: palette[i % palette.length],
              life: 0,
              maxLife: 0.78,
              shape: 'star',
              rotation: 0,
              vRot: 12,
              gravity: 140
            });
          }
        } else if (ev.type === 'banner' && ev.text) {
          bannersRef.current.push({
            text: ev.text,
            subtext: ev.subtext,
            color,
            life: 0,
            maxLife: 0.95,
            isSlam: false
          });
        } else if (ev.type === 'score_slam' && ev.text) {
          bannersRef.current.push({
            text: ev.text,
            subtext: ev.subtext,
            color,
            life: 0,
            maxLife: 1.05,
            isSlam: true
          });
          wavesRef.current.push({
            x: w / 2,
            y: h / 2,
            radius: 16,
            maxRadius: w * 0.72,
            color,
            life: 0,
            maxLife: 0.52,
            delay: 0,
            lineWidth: 7
          });
          flashRef.current = { alpha: 0.26, color };
        } else if (ev.type === 'popup' && ev.text) {
          const clampedX = Math.max(62, Math.min(w - 62, cx));
          const clampedY = Math.max(40, Math.min(h - 28, cy));
          popupsRef.current.push({
            x: clampedX,
            y: clampedY,
            text: ev.text,
            subtext: ev.subtext,
            color,
            life: 0,
            maxLife: 1.02
          });
        }
      }
    }
  }));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const drawFourStar = (
      c: CanvasRenderingContext2D,
      size: number
    ) => {
      c.beginPath();
      c.moveTo(0, -size);
      c.lineTo(size * 0.28, -size * 0.28);
      c.lineTo(size, 0);
      c.lineTo(size * 0.28, size * 0.28);
      c.lineTo(0, size);
      c.lineTo(-size * 0.28, size * 0.28);
      c.lineTo(-size, 0);
      c.lineTo(-size * 0.28, -size * 0.28);
      c.closePath();
      c.fill();
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;

      ctx.clearRect(0, 0, w, h);

      // ===== Additive Neon Glow Layer =====
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Board radial tint flash
      if (flashRef.current.alpha > 0.008) {
        const grad = ctx.createRadialGradient(
          w / 2,
          h / 2,
          w * 0.05,
          w / 2,
          h / 2,
          w * 0.72
        );
        grad.addColorStop(0, flashRef.current.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = flashRef.current.alpha;
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
        flashRef.current.alpha *= Math.pow(0.025, dt);
      }

      // Match Energy Beams
      const beams = beamsRef.current;
      for (let i = beams.length - 1; i >= 0; i--) {
        const b = beams[i];
        b.life += dt;
        if (b.life >= b.maxLife) {
          beams.splice(i, 1);
          continue;
        }
        const t = b.life / b.maxLife;
        const alpha = 1 - t;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Outer neon laser glow
        ctx.strokeStyle = b.color;
        ctx.lineWidth = (1 - t * 0.5) * 18;
        ctx.shadowBlur = 24;
        ctx.shadowColor = b.color;
        ctx.beginPath();
        b.points.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();

        // White-hot inner core
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = (1 - t * 0.5) * 6;
        ctx.stroke();

        // Node flares on each matched tile
        for (const pt of b.points) {
          const r = (1 - t) * 20;
          const rg = ctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, Math.max(2, r));
          rg.addColorStop(0, '#ffffff');
          rg.addColorStop(0.5, b.color);
          rg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, Math.max(2, r), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Shockwaves + Fireball Cores
      const waves = wavesRef.current;
      for (let i = waves.length - 1; i >= 0; i--) {
        const sw = waves[i];
        if (sw.delay > 0) {
          sw.delay -= dt;
          continue;
        }
        sw.life += dt;
        if (sw.life >= sw.maxLife) {
          waves.splice(i, 1);
          continue;
        }
        const t = sw.life / sw.maxLife;
        const ease = 1 - Math.pow(1 - t, 3);
        const r = sw.radius + (sw.maxRadius - sw.radius) * ease;

        ctx.save();
        if (sw.fillCore && t < 0.7) {
          const coreAlpha = (1 - t / 0.7) * 0.65;
          const rg = ctx.createRadialGradient(sw.x, sw.y, 2, sw.x, sw.y, r);
          rg.addColorStop(0, '#ffffff');
          rg.addColorStop(0.35, sw.color);
          rg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = coreAlpha;
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1 - t;
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = Math.max(1.5, sw.lineWidth * (1 - t * 0.65));
        ctx.shadowBlur = 22;
        ctx.shadowColor = sw.color;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Column Plasma Lightning Pillars
      const bolts = boltsRef.current;
      for (let i = bolts.length - 1; i >= 0; i--) {
        const bolt = bolts[i];
        bolt.life += dt;
        if (bolt.life >= bolt.maxLife) {
          bolts.splice(i, 1);
          continue;
        }
        const t = bolt.life / bolt.maxLife;
        const alpha = 1 - t;
        ctx.save();
        // Full-column plasma sheath
        const pillarW = bolt.colWidth * (1.15 - t * 0.5);
        const pg = ctx.createLinearGradient(
          bolt.x - pillarW / 2,
          0,
          bolt.x + pillarW / 2,
          0
        );
        pg.addColorStop(0, 'rgba(56,189,248,0)');
        pg.addColorStop(0.3, 'rgba(56,189,248,0.65)');
        pg.addColorStop(0.5, 'rgba(255,255,255,0.92)');
        pg.addColorStop(0.7, 'rgba(56,189,248,0.65)');
        pg.addColorStop(1, 'rgba(56,189,248,0)');
        ctx.globalAlpha = alpha * 0.85;
        ctx.fillStyle = pg;
        ctx.fillRect(bolt.x - pillarW / 2, 0, pillarW, h);

        // 3 Jagged electric arcs
        ctx.globalAlpha = alpha;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        bolt.arcs.forEach((arc, aIdx) => {
          ctx.strokeStyle = aIdx === 0 ? '#38bdf8' : '#a855f7';
          ctx.lineWidth = aIdx === 0 ? 11 : 5;
          ctx.shadowBlur = 24;
          ctx.shadowColor = '#38bdf8';
          ctx.beginPath();
          arc.forEach((pt, idx) => {
            const jx = pt.x + (Math.random() - 0.5) * 4;
            if (idx === 0) ctx.moveTo(jx, pt.y);
            else ctx.lineTo(jx, pt.y);
          });
          ctx.stroke();

          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = aIdx === 0 ? 3.5 : 1.8;
          ctx.stroke();
        });
        ctx.restore();
      }

      // Particles (shards, velocity streaks, stars)
      const particles = particlesRef.current;
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        p.vx *= Math.pow(0.45, dt);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rotation += p.vRot * dt;
        const alpha = 1 - Math.pow(p.life / p.maxLife, 1.4);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.strokeStyle = p.color;
        ctx.shadowBlur = 14;
        ctx.shadowColor = p.color;

        if (p.shape === 'streak') {
          const speed = Math.hypot(p.vx, p.vy);
          const len = Math.min(28, Math.max(8, speed * 0.065));
          const angle = Math.atan2(p.vy, p.vx);
          ctx.lineWidth = p.size * 0.55;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - Math.cos(angle) * len, p.y - Math.sin(angle) * len);
          ctx.stroke();
        } else if (p.shape === 'star') {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          drawFourStar(ctx, p.size * 1.15);
        } else {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.beginPath();
          ctx.moveTo(0, -p.size);
          ctx.lineTo(p.size * 0.72, 0);
          ctx.lineTo(0, p.size);
          ctx.lineTo(-p.size * 0.72, 0);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.restore(); // exit 'lighter'

      // ===== Crisp Readable Typography Layer =====
      // Floating Popups
      const popups = popupsRef.current;
      for (let i = popups.length - 1; i >= 0; i--) {
        const pop = popups[i];
        pop.life += dt;
        if (pop.life >= pop.maxLife) {
          popups.splice(i, 1);
          continue;
        }
        const t = pop.life / pop.maxLife;
        const yOff = -54 * Math.pow(t, 0.65);
        const scale =
          t < 0.14
            ? 0.5 + (t / 0.14) * 0.78
            : t < 0.28
            ? 1.28 - ((t - 0.14) / 0.14) * 0.2
            : 1.08 - t * 0.1;
        const alpha = t > 0.74 ? 1 - (t - 0.74) / 0.26 : 1;

        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.translate(pop.x, pop.y + yOff);
        ctx.scale(scale, scale);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '900 21px system-ui, -apple-system, sans-serif';
        ctx.lineWidth = 5.5;
        ctx.strokeStyle = 'rgba(5, 8, 18, 0.95)';
        ctx.strokeText(pop.text, 0, 0);
        ctx.fillStyle = pop.color;
        ctx.shadowBlur = 14;
        ctx.shadowColor = pop.color;
        ctx.fillText(pop.text, 0, 0);

        if (pop.subtext) {
          ctx.font = '800 12px system-ui, -apple-system, sans-serif';
          ctx.lineWidth = 3.5;
          ctx.strokeText(pop.subtext, 0, 19);
          ctx.fillStyle = '#ffffff';
          ctx.fillText(pop.subtext, 0, 19);
        }
        ctx.restore();
      }

      // Kinetic Center Banners & Giant Score Slams
      const banners = bannersRef.current;
      for (let i = banners.length - 1; i >= 0; i--) {
        const bn = banners[i];
        bn.life += dt;
        if (bn.life >= bn.maxLife) {
          banners.splice(i, 1);
          continue;
        }
        const t = bn.life / bn.maxLife;
        const enterScale =
          t < 0.14
            ? 1.85 - (t / 0.14) * 0.85
            : t < 0.26
            ? 1.0 + Math.sin(((t - 0.14) / 0.12) * Math.PI) * 0.1
            : 1.0;
        const alpha = t > 0.72 ? 1 - (t - 0.72) / 0.28 : 1;
        const by = bn.isSlam ? h * 0.46 - t * 24 : h * 0.26 - t * 14;

        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.translate(w / 2, by);
        ctx.scale(enterScale, enterScale);

        // Glowing neon backdrop ribbon
        const ribbonW = Math.min(w * 0.88, bn.isSlam ? 280 : 250);
        const ribbonH = bn.isSlam ? 66 : 44;
        const bgGrad = ctx.createLinearGradient(-ribbonW / 2, 0, ribbonW / 2, 0);
        bgGrad.addColorStop(0, 'rgba(6, 10, 24, 0)');
        bgGrad.addColorStop(0.2, 'rgba(6, 10, 24, 0.86)');
        bgGrad.addColorStop(0.8, 'rgba(6, 10, 24, 0.86)');
        bgGrad.addColorStop(1, 'rgba(6, 10, 24, 0)');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(-ribbonW / 2, -ribbonH / 2, ribbonW, ribbonH);

        // Top & bottom neon accent rules
        ctx.strokeStyle = bn.color;
        ctx.lineWidth = 2;
        ctx.shadowBlur = 16;
        ctx.shadowColor = bn.color;
        ctx.beginPath();
        ctx.moveTo(-ribbonW * 0.42, -ribbonH / 2);
        ctx.lineTo(ribbonW * 0.42, -ribbonH / 2);
        ctx.moveTo(-ribbonW * 0.42, ribbonH / 2);
        ctx.lineTo(ribbonW * 0.42, ribbonH / 2);
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = bn.isSlam
          ? '900 32px system-ui, -apple-system, sans-serif'
          : '900 22px system-ui, -apple-system, sans-serif';
        ctx.lineWidth = 6;
        ctx.strokeStyle = 'rgba(5, 8, 18, 0.96)';
        ctx.strokeText(bn.text, 0, bn.subtext ? -6 : 0);
        ctx.fillStyle = bn.isSlam ? '#ffffff' : bn.color;
        ctx.shadowBlur = 20;
        ctx.shadowColor = bn.color;
        ctx.fillText(bn.text, 0, bn.subtext ? -6 : 0);

        if (bn.subtext) {
          ctx.font = '800 13px system-ui, -apple-system, sans-serif';
          ctx.lineWidth = 3.5;
          ctx.strokeText(bn.subtext, 0, 19);
          ctx.fillStyle = bn.color;
          ctx.fillText(bn.subtext, 0, 19);
        }

        ctx.restore();
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} className="board-fx-canvas" />;
});
