import React, { useEffect, useRef } from 'react';

interface BloodDropAnimationProps {
  className?: string;
}

export const BloodDropAnimation: React.FC<BloodDropAnimationProps> = ({
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const g = canvas.getContext('2d');
    if (!g) return;

    // إعادة ضبط أبعاد الـ Canvas للرسم بدقة عالية (Retina)
    canvas.width = 2140;
    canvas.height = 1960;

    g.save();
    g.scale(2, 2);

    let seed = 310;
    const rand = () =>
      ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
    const { sin, cos, PI } = Math;
    const cx = 506;
    const cy = 553;

    function glow(x: number, y: number, r: number, col: string) {
      if (!g) return;
      const a = g.createRadialGradient(x, y, 0, x, y, r);
      a.addColorStop(0, col);
      a.addColorStop(1, 'rgba(176,0,27,0)');
      g.fillStyle = a;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }

    function speck(x: number, y: number, r: number, c: string) {
      if (!g) return;
      g.beginPath();
      g.arc(x, y, r, 0, 2 * PI);
      g.fillStyle = c;
      g.fill();
    }

    const profile = (
      a: number,
      b: number,
      c: number,
      d: number,
      t: number
    ) =>
      a * (1 - t) ** 3 +
      3 * b * t * (1 - t) ** 2 +
      3 * c * t * t * (1 - t) +
      d * t * t * t;

    function ring(t: number): [number, number] {
      if (t < 0.64) {
        const k = t / 0.64;
        return [profile(0, 78, 279, 279, k), profile(108, 254, 391, 577, k)];
      }
      const k = (t - 0.64) / 0.36;
      return [profile(279, 279, 160, 0, k), profile(577, 738, 852, 852, k)];
    }

    // 1. الهالة الخلفية
    glow(cx, cy, 480, 'rgba(157,9,35,.27)');

    // 2. الرذاذ المحيط بالقطرة
    for (let i = 0; i < 4700; i++) {
      const t = rand();
      const [r, y] = ring(t);
      const s = rand() > 0.5 ? 1 : -1;
      const v = rand() ** 2;
      const x = cx + s * (r + v * 235 * rand());
      const dy = y + v * (rand() - 0.5) * 253;
      speck(
        x,
        dy,
        0.3 + rand() ** 4 * 1.65,
        `rgba(255,${40 + rand() * 53},68,${(0.15 + 0.66 * rand()) * (1 - v)})`
      );
    }

    // 3. الشكل الأساسي للقطرة والتدرج اللوني
    g.beginPath();
    g.moveTo(cx, 108);
    g.bezierCurveTo(cx + 78, 254, cx + 279, 391, cx + 279, 577);
    g.bezierCurveTo(cx + 279, 738, cx + 160, 852, cx, 852);
    g.bezierCurveTo(cx - 160, 852, cx - 279, 738, cx - 279, 577);
    g.bezierCurveTo(cx - 279, 391, cx - 78, 254, cx, 108);

    const base = g.createLinearGradient(200, 330, 810, 680);
    const stops: [number, string][] = [
      [0, '#b50a26'],
      [0.29, '#710619'],
      [0.61, '#300512'],
      [1, '#aa0826'],
    ];
    for (const [t, c] of stops) {
      base.addColorStop(t, c);
    }
    g.fillStyle = base;
    g.globalAlpha = 0.75;
    g.fill();
    g.globalAlpha = 1;

    // 4. الخطوط الكنتورية والنقاط المضيئة التي تعطي تأثير العمق 3D
    g.globalCompositeOperation = 'lighter';
    for (let n = 0; n <= 221; n++) {
      const t = n / 221;
      const [r, y] = ring(t);
      const count = Math.ceil(r * 0.62) + 5;
      const path = new Path2D();

      for (let j = 0; j <= count; j++) {
        const a = (PI * j) / count;
        const u = -cos(a);
        const d = sin(a);
        const x = cx + u * r;
        const py =
          y +
          d *
            r *
            (0.4 * cos(t * 6.8 + 0.2) +
              0.36 * sin(u * 3.25 + t * 6.85) +
              0.1 * sin(u * 5 - t * 11));

        if (!j) path.moveTo(x, py);
        else path.lineTo(x, py);

        const fold =
          0.5 + 0.5 * cos(t * 12.8 + u * 2.85 + 0.8 * sin(t * 7 + u * 4));
        const lint = 0.08 + 0.35 * (1 - d) ** 2 + 0.53 * fold ** 2;
        const hot = 0.5 + 0.5 * cos(t * 8.8 + u * 3.1 - 2.9);
        const shimmer = 0.42 + 0.58 * rand();
        const k = shimmer * lint;
        const jitter = 0.6 + rand() ** 6 * 3.2;
        const radius =
          (0.55 + rand() * 1.07) *
          (0.74 + 0.45 * fold + 0.35 * hot) *
          Math.min(1, 0.3 + r / 86);

        speck(
          x + (rand() - 0.5) * jitter,
          py + (rand() - 0.5) * jitter,
          radius,
          `rgba(255,${29 + hot * 57 + 35 * fold},${38 + hot * 40},${Math.min(
            1,
            0.085 + k * 1.36
          )})`
        );

        if (rand() > 0.72) {
          speck(
            x + rand() * 6 - 3,
            py + rand() * 5 - 2,
            0.32 + rand() * 0.86,
            `rgba(255,59,70,${0.2 + k * 0.67})`
          );
        }
      }

      g.lineWidth = n % 5 === 0 ? 0.96 : 0.55;
      g.strokeStyle = `rgba(248,27,50,${
        0.09 + 0.14 * (0.5 + 0.5 * sin(t * 22))
      })`;
      g.stroke(path);
    }

    // 5. جزيئات الإضاءة الداخلية
    for (let i = 0; i < 15000; i++) {
      const t = rand();
      const [r, y] = ring(t);
      const u = 2 * rand() - 1;
      const x = cx + u * r;
      const glowVal = 0.5 + 0.5 * sin(u * 4 + 7 * t);
      const z = rand() ** 5;
      speck(
        x,
        y,
        0.33 + rand() * 0.72 + z * 0.5,
        `rgba(255,${34 + glowVal * 67},${47 + glowVal * 26},${
          0.08 + z * 0.24 + 0.28 * glowVal
        })`
      );
    }

    // 6. خط تخطيط القلب الثابت المتوهج (ECG Trace)
    const trace = g.createLinearGradient(38, 0, 983, 0);
    const traceStops: [number, string][] = [
      [0, '#fd1b3700'],
      [0.18, '#f32749'],
      [0.41, '#ff8883'],
      [0.54, '#ffccc3'],
      [0.68, '#ff524c'],
      [0.82, '#ee1e3b'],
      [1, '#f4223d00'],
    ];
    for (const [k, c] of traceStops) {
      trace.addColorStop(k, c);
    }

    g.beginPath();
    g.moveTo(38, 549);
    g.lineTo(320, 549);
    g.bezierCurveTo(349, 549, 347, 518, 368, 518);
    g.bezierCurveTo(389, 518, 383, 549, 405, 549);
    g.lineTo(431, 549);
    g.lineTo(455, 580);
    g.lineTo(491, 384);
    g.lineTo(530, 657);
    g.lineTo(559, 508);
    g.lineTo(578, 549);
    g.lineTo(615, 549);
    g.bezierCurveTo(642, 549, 635, 511, 662, 511);
    g.bezierCurveTo(689, 511, 687, 549, 710, 549);
    g.lineTo(983, 549);

    g.strokeStyle = trace;
    g.lineJoin = 'round';
    for (const [w, o] of [
      [22, 0.045],
      [11, 0.12],
      [5, 0.32],
      [2.2, 1],
    ]) {
      g.globalAlpha = o;
      g.lineWidth = w;
      g.stroke();
    }

    // 7. النقطتان المضيئتان على جانبي الخط
    g.globalAlpha = 1;
    for (const x of [174, 839]) {
      glow(x, 549, 19, 'rgba(255,29,32,.82)');
      speck(x, 549, 4.1, '#ff7775');
    }

    g.restore();
  }, []);

  return (
    <div className={`blood-art-container ${className}`}>
      <style>{`
        .blood-art-container {
          position: relative;
          width: 100%;
          max-width: 855px;
          aspect-ratio: 1070 / 980;
          pointer-events: none;
          transform-origin: center;
        }
        .blood-art-container > * {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
        }
        .blood-signal {
          stroke-dasharray: 7 93;
          filter: drop-shadow(0 0 7px #fff);
        }
        @media screen and (prefers-reduced-motion: no-preference) {
          .blood-art-container {
            animation: bloodBeat 1.65s ease-in-out infinite;
          }
          .blood-signal {
            animation: bloodSweep 1.65s linear infinite;
          }
        }
        @keyframes bloodBeat {
          0%, 35%, 49%, 65%, 100% { transform: scale(1); }
          43% { transform: scale(1.065); }
          55% { transform: scale(1.035); }
        }
        @keyframes bloodSweep {
          from { stroke-dashoffset: 7; }
          to { stroke-dashoffset: -93; }
        }
      `}</style>

      {/* طبقة القطرة المرسومة بالـ Canvas */}
      <canvas ref={canvasRef} aria-hidden="true" />

      {/* طبقة الومضة المتحركة على مسار نبض القلب */}
      <svg viewBox="0 0 1070 980" aria-hidden="true">
        <path
          className="blood-signal"
          pathLength={100}
          fill="none"
          stroke="#fff4dc"
          strokeWidth={4}
          strokeLinejoin="round"
          d="M38 549H320C349 549 347 518 368 518S383 549 405 549H431L455 580 491 384 530 657 559 508 578 549H615C642 549 635 511 662 511S687 549 710 549H983"
        />
      </svg>
    </div>
  );
};

export default BloodDropAnimation;