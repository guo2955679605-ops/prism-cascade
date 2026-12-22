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
  alpha: number;
  life: number;
  maxLife: number;
  shape: 'shard' | 'spark' | 'ring';
  rotation: number;
  vRot: number;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
  lineWidth: number;
}

interface LightningBolt {
  x: number;
  color: string;
  life: number;
  maxLife: number;
  segments: { x: number; y: number }[];
}

interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  subtext?: string;
  color: string;
  life: number;
  maxLife: number;
}

export const BoardFxCanvas = React.forwardRef<BoardFxHandle>((_, ref) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const wavesRef = useRef<Shockwave[]>([]);
  const boltsRef = useRef<LightningBolt[]>([]);
  const popupsRef = useRef<FloatingPopup[]>([]);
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

        if (ev.type === 'burst' || ev.type === 'ice_shatter' || ev.type === 'monolith_break') {
          const count = ev.type === 'monolith_break' ? 18 : 10;
          for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
            const speed = 70 + Math.random() * 190;
            particlesRef.current.push({
              x: cx,
              y: cy,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed - 40,
              size: ev.type === 'monolith_break' ? 4 + Math.random() * 5 : 3 + Math.random() * 4,
              color,
              alpha: 1,
              life: 0,
              maxLife: 0.42 + Math.random() * 0.25,
              shape: 'shard',
              rotation: Math.random() * Math.PI * 2,
              vRot: (Math.random() - 0.5) * 14
            });
          }
        } else if (ev.type === 'bomb_wave') {
          const rCells = (ev.radius ?? 1) + 0.7;
          wavesRef.current.push({
            x: cx,
            y: cy,
            radius: cellW * 0.3,
            maxRadius: cellW * rCells,
            color: '#ff6b4a',
            life: 0,
            maxLife: 0.38,
            lineWidth: 6
          });
          wavesRef.current.push({
            x: cx,
            y: cy,
            radius: cellW * 0.15,
            maxRadius: cellW * rCells * 0.85,
            color: '#fde047',
            life: 0,
            maxLife: 0.3,
            lineWidth: 3
          });
          for (let i = 0; i < 24; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 110 + Math.random() * 240;
            particlesRef.current.push({
              x: cx,
              y: cy,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              size: 2.5 + Math.random() * 3.5,
              color: i % 2 === 0 ? '#fb923c' : '#fde047',
              alpha: 1,
              life: 0,
              maxLife: 0.45 + Math.random() * 0.25,
              shape: 'spark',
              rotation: 0,
              vRot: 0
            });
          }
          flashRef.current = { alpha: 0.18, color: '#ff6b4a' };
        } else if (ev.type === 'lightning') {
          const colX = ((ev.col ?? 3) + 0.5) * cellW;
          const segments: { x: number; y: number }[] = [];
          const steps = 14;
          for (let i = 0; i <= steps; i++) {
            const y = (h * i) / steps;
            const jitter =
              i === 0 || i === steps ? 0 : (Math.random() - 0.5) * cellW * 0.65;
            segments.push({ x: colX + jitter, y });
          }
          boltsRef.current.push({
            x: colX,
            color: '#38bdf8',
            life: 0,
            maxLife: 0.34,
            segments
          });
          flashRef.current = { alpha: 0.22, color: '#38bdf8' };
        } else if (ev.type === 'gold_spark') {
          wavesRef.current.push({
            x: cx,
            y: cy,
            radius: 4,
            maxRadius: cellW * 0.75,
            color: '#facc15',
            life: 0,
            maxLife: 0.35,
            lineWidth: 3
          });
        } else if (ev.type === 'overload') {
          flashRef.current = { alpha: 0.4, color: '#f472b6' };
          wavesRef.current.push({
            x: w / 2,
            y: h / 2,
            radius: 10,
            maxRadius: w * 0.85,
            color: '#f472b6',
            life: 0,
            maxLife: 0.55,
            lineWidth: 10
          });
        } else if (ev.type === 'popup' && ev.text) {
          const clampedX = Math.max(58, Math.min(w - 58, cx));
          const clampedY = Math.max(36, Math.min(h - 24, cy));
          popupsRef.current.push({
            x: clampedX,
            y: clampedY,
            text: ev.text,
            subtext: ev.subtext,
            color,
            life: 0,
            maxLife: 0.92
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

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;

      ctx.clearRect(0, 0, w, h);

      // Screen flash
      if (flashRef.current.alpha > 0.005) {
        ctx.save();
        ctx.globalAlpha = flashRef.current.alpha;
        ctx.fillStyle = flashRef.current.color;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
        flashRef.current.alpha *= Math.pow(0.03, dt);
      }

      // Shockwaves
      const waves = wavesRef.current;
      for (let i = waves.length - 1; i >= 0; i--) {
        const sw = waves[i];
        sw.life += dt;
        if (sw.life >= sw.maxLife) {
          waves.splice(i, 1);
          continue;
        }
        const t = sw.life / sw.maxLife;
        const ease = 1 - Math.pow(1 - t, 3);
        const r = sw.radius + (sw.maxRadius - sw.radius) * ease;
        ctx.save();
        ctx.globalAlpha = 1 - t;
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = sw.lineWidth * (1 - t * 0.6);
        ctx.shadowBlur = 16;
        ctx.shadowColor = sw.color;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Lightning Bolts
      const bolts = boltsRef.current;
      for (let i = bolts.length - 1; i >= 0; i--) {
        const bolt = bolts[i];
        bolt.life += dt;
        if (bolt.life >= bolt.maxLife) {
          bolts.splice(i, 1);
          continue;
        }
        const alpha = 1 - bolt.life / bolt.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        // Outer glow
        ctx.strokeStyle = bolt.color;
        ctx.lineWidth = 10;
        ctx.shadowBlur = 22;
        ctx.shadowColor = bolt.color;
        ctx.beginPath();
        bolt.segments.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();
        // White hot core
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }

      // Particles
      const particles = particlesRef.current;
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        p.vy += 380 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rotation += p.vRot * dt;
        const alpha = 1 - p.life / p.maxLife;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.shadowBlur = 8;
        ctx.shadowColor = p.color;
        if (p.shape === 'shard') {
          ctx.beginPath();
          ctx.moveTo(0, -p.size);
          ctx.lineTo(p.size * 0.8, 0);
          ctx.lineTo(0, p.size);
          ctx.lineTo(-p.size * 0.8, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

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
        const yOff = -46 * Math.pow(t, 0.7);
        const scale = t < 0.15 ? 0.6 + (t / 0.15) * 0.55 : 1.15 - t * 0.15;
        const alpha = t > 0.72 ? 1 - (t - 0.72) / 0.28 : 1;

        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.translate(pop.x, pop.y + yOff);
        ctx.scale(scale, scale);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '800 18px system-ui, -apple-system, sans-serif';
        ctx.lineWidth = 4.5;
        ctx.strokeStyle = 'rgba(6, 9, 20, 0.92)';
        ctx.strokeText(pop.text, 0, 0);
        ctx.fillStyle = pop.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = pop.color;
        ctx.fillText(pop.text, 0, 0);

        if (pop.subtext) {
          ctx.font = '700 11px system-ui, -apple-system, sans-serif';
          ctx.lineWidth = 3;
          ctx.strokeText(pop.subtext, 0, 17);
          ctx.fillStyle = '#f8fafc';
          ctx.fillText(pop.subtext, 0, 17);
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
