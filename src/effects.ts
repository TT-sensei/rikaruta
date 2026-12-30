export interface CorrectBurstOptions {
  x: number;
  y: number;
  width: number;
  height: number;
  player: 'p1' | 'p2';
  streak: number;
  is2P: boolean;
  domainColor?: string;
}

interface BurstParticle {
  kind: 'star' | 'sparkle' | 'confetti' | 'dot';
  x: number;
  y: number;
  vx: number;
  vy: number;
  gx: number;
  gy: number;
  drag: number;
  size: number;
  color: string;
  rotation: number;
  vRot: number;
  flipPhase: number;
  vFlip: number;
  life: number;
  maxLife: number;
}

interface ShockRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  lineWidth: number;
  color: string;
  life: number;
  maxLife: number;
}

interface LightBurst {
  x: number;
  y: number;
  rays: number;
  maxLen: number;
  rotation: number;
  color: string;
  life: number;
  maxLife: number;
}

const BRIGHT_PALETTE = [
  '#FACC15', // sunny yellow
  '#38BDF8', // sky blue
  '#34D399', // fresh mint
  '#FB7185', // coral pink
  '#A78BFA', // soft violet
  '#FB923C', // bright orange
];

const P1_PALETTE = ['#3B82F6', '#38BDF8', '#FACC15', '#34D399', '#60A5FA', '#FFFFFF'];
const P2_PALETTE = ['#F43F5E', '#FB923C', '#FACC15', '#FB7185', '#FDE047', '#FFFFFF'];

const MAX_PARTICLES = 150;

export class CelebrationEffects {
  private canvas: HTMLCanvasElement | null;
  private ctx: CanvasRenderingContext2D | null = null;
  private width = 1280;
  private height = 720;
  private particles: BurstParticle[] = [];
  private rings: ShockRing[] = [];
  private bursts: LightBurst[] = [];
  private needsClear = false;

  constructor(canvas: HTMLCanvasElement | null) {
    this.canvas = canvas;
    if (this.canvas) {
      this.ctx = this.canvas.getContext('2d');
      this.resize();
      window.addEventListener('resize', () => this.resize());
    }
  }

  public resize(): void {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.max(1, Math.floor(this.width * dpr));
    this.canvas.height = Math.max(1, Math.floor(this.height * dpr));
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    if (this.ctx) {
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  public clear(): void {
    this.particles = [];
    this.rings = [];
    this.bursts = [];
    if (this.ctx) {
      this.ctx.clearRect(0, 0, this.width, this.height);
    }
    this.needsClear = false;
  }

  public burstCardCorrect(opts: CorrectBurstOptions): void {
    if (!this.ctx) return;

    const { x, y, width, height, player, streak, is2P, domainColor } = opts;
    const tier = Math.min(3, Math.max(1, streak));
    const scale = tier === 1 ? 1 : tier === 2 ? 1.25 : 1.55;
    const baseRadius = Math.max(54, Math.min(130, Math.hypot(width, height) * 0.56));

    // Gravity direction matches player orientation in 2P tabletop mode (P1 rotated +90deg -> down is -X, P2 rotated -90deg -> down is +X)
    const gx = is2P ? (player === 'p1' ? -360 : 360) : 0;
    const gy = is2P ? 0 : 420;

    const palette = is2P
      ? player === 'p1'
        ? P1_PALETTE
        : P2_PALETTE
      : domainColor
        ? [domainColor, ...BRIGHT_PALETTE]
        : BRIGHT_PALETTE;

    const accentColor = is2P
      ? player === 'p1'
        ? '#3B82F6'
        : '#F43F5E'
      : domainColor || '#22C55E';

    // 1. Expanding shockwave rings
    this.rings.push({
      x,
      y,
      radius: baseRadius * 0.28,
      maxRadius: baseRadius * (1.35 + tier * 0.2),
      lineWidth: 6,
      color: '#FACC15',
      life: 0,
      maxLife: 0.44,
    });
    this.rings.push({
      x,
      y,
      radius: baseRadius * 0.16,
      maxRadius: baseRadius * (1.65 + tier * 0.25),
      lineWidth: 4,
      color: accentColor,
      life: 0,
      maxLife: 0.56,
    });
    if (tier >= 2) {
      this.rings.push({
        x,
        y,
        radius: baseRadius * 0.1,
        maxRadius: baseRadius * 2.1,
        lineWidth: 3,
        color: '#38BDF8',
        life: 0,
        maxLife: 0.66,
      });
    }

    // 2. Radiant starburst rays
    this.bursts.push({
      x,
      y,
      rays: tier >= 3 ? 14 : tier === 2 ? 12 : 10,
      maxLen: baseRadius * (1.15 + tier * 0.18),
      rotation: Math.random() * Math.PI,
      color: tier >= 2 ? '#FDE047' : '#FEF08A',
      life: 0,
      maxLife: 0.36,
    });

    // 3. Stars & sparkles
    const starCount = Math.round(14 * scale);
    for (let i = 0; i < starCount; i++) {
      const angle = (Math.PI * 2 * i) / starCount + (Math.random() - 0.5) * 0.38;
      const speed = (150 + Math.random() * 230) * (0.9 + tier * 0.12);
      const startOffset = 10 + Math.random() * 18;
      this.pushParticle({
        kind: i % 2 === 0 ? 'star' : 'sparkle',
        x: x + Math.cos(angle) * startOffset,
        y: y + Math.sin(angle) * startOffset,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (is2P ? 0 : 75),
        gx: gx * 0.45,
        gy: gy * 0.45,
        drag: 2.3,
        size: (8 + Math.random() * 7) * (tier >= 3 ? 1.15 : 1),
        color: i % 4 === 0 ? '#FFFFFF' : palette[i % palette.length],
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 8,
        flipPhase: 0,
        vFlip: 0,
        life: 0,
        maxLife: 0.58 + Math.random() * 0.34,
      });
    }

    // 4. Festive confetti ribbons
    const confettiCount = Math.round(18 * scale);
    for (let i = 0; i < confettiCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (120 + Math.random() * 280) * (0.92 + tier * 0.12);
      const ox = (Math.random() - 0.5) * width * 0.55;
      const oy = (Math.random() - 0.5) * height * 0.55;
      this.pushParticle({
        kind: 'confetti',
        x: x + ox,
        y: y + oy,
        vx: Math.cos(angle) * speed + (is2P ? (player === 'p1' ? 110 : -110) : 0),
        vy: Math.sin(angle) * speed - (is2P ? 0 : 140),
        gx,
        gy,
        drag: 1.9,
        size: 7 + Math.random() * 6,
        color: palette[Math.floor(Math.random() * palette.length)],
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 10,
        flipPhase: Math.random() * Math.PI * 2,
        vFlip: 7 + Math.random() * 8,
        life: 0,
        maxLife: 0.78 + Math.random() * 0.45,
      });
    }

    // 5. Crisp glowing dots around card perimeter
    const dotCount = Math.round(10 * scale);
    for (let i = 0; i < dotCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 70 + Math.random() * 140;
      this.pushParticle({
        kind: 'dot',
        x: x + (Math.random() - 0.5) * width * 0.65,
        y: y + (Math.random() - 0.5) * height * 0.65,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (is2P ? 0 : 40),
        gx: gx * 0.25,
        gy: gy * 0.25,
        drag: 2.6,
        size: 3 + Math.random() * 3.5,
        color: i % 2 === 0 ? '#FEF08A' : '#FFFFFF',
        rotation: 0,
        vRot: 0,
        flipPhase: 0,
        vFlip: 0,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.3,
      });
    }

    this.needsClear = true;
  }

  private pushParticle(p: BurstParticle): void {
    if (this.particles.length >= MAX_PARTICLES) {
      this.particles.shift();
    }
    this.particles.push(p);
  }

  public step(dtSec: number): void {
    if (!this.ctx) return;
    if (this.particles.length === 0 && this.rings.length === 0 && this.bursts.length === 0) {
      if (this.needsClear) {
        this.ctx.clearRect(0, 0, this.width, this.height);
        this.needsClear = false;
      }
      return;
    }

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    this.needsClear = true;

    // Update & render light rays
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.life += dtSec;
      if (b.life >= b.maxLife) {
        this.bursts.splice(i, 1);
        continue;
      }
      const t = b.life / b.maxLife;
      const easeOut = 1 - (1 - t) * (1 - t);
      const alpha = (1 - t) * 0.72;
      const innerR = b.maxLen * 0.16 * easeOut;
      const outerR = b.maxLen * (0.35 + 0.65 * easeOut);

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.rotation + t * 0.32);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = b.color;
      for (let r = 0; r < b.rays; r++) {
        const a = (Math.PI * 2 * r) / b.rays;
        const spread = 0.085 * (1 - t * 0.45);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - spread) * innerR, Math.sin(a - spread) * innerR);
        ctx.lineTo(Math.cos(a) * outerR, Math.sin(a) * outerR);
        ctx.lineTo(Math.cos(a + spread) * innerR, Math.sin(a + spread) * innerR);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Update & render expanding shockwave rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life += dtSec;
      if (r.life >= r.maxLife) {
        this.rings.splice(i, 1);
        continue;
      }
      const t = r.life / r.maxLife;
      const easeOut = 1 - Math.pow(1 - t, 3);
      const curR = r.radius + (r.maxRadius - r.radius) * easeOut;
      const alpha = (1 - t) * 0.85;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = Math.max(1, r.lineWidth * (1 - t * 0.65));
      ctx.beginPath();
      ctx.arc(r.x, r.y, curR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Update & render particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dtSec;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      const dragFactor = Math.exp(-p.drag * dtSec);
      p.vx = p.vx * dragFactor + p.gx * dtSec;
      p.vy = p.vy * dragFactor + p.gy * dtSec;
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      p.rotation += p.vRot * dtSec;
      p.flipPhase += p.vFlip * dtSec;

      const t = p.life / p.maxLife;
      const alpha = t < 0.15 ? t / 0.15 : 1 - Math.pow((t - 0.15) / 0.85, 1.8);

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.fillStyle = p.color;

      if (p.kind === 'star') {
        const s = p.size * (0.75 + 0.35 * Math.sin(t * Math.PI));
        this.drawFivePointStar(ctx, s, s * 0.46);
      } else if (p.kind === 'sparkle') {
        const s = p.size * (0.65 + 0.45 * Math.sin(t * Math.PI));
        this.drawFourPointSparkle(ctx, s);
      } else if (p.kind === 'confetti') {
        const flip = Math.cos(p.flipPhase);
        ctx.scale(1, Math.max(0.22, Math.abs(flip)));
        const w = p.size * 1.15;
        const h = p.size * 0.62;
        ctx.fillRect(-w / 2, -h / 2, w, h);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (1 - t * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawFivePointStar(ctx: CanvasRenderingContext2D, outerR: number, innerR: number): void {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const angle = (Math.PI * i) / 5 - Math.PI / 2;
      const px = Math.cos(angle) * r;
      const py = Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  private drawFourPointSparkle(ctx: CanvasRenderingContext2D, r: number): void {
    const inner = r * 0.28;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(inner, -inner, r, 0);
    ctx.quadraticCurveTo(inner, inner, 0, r);
    ctx.quadraticCurveTo(-inner, inner, -r, 0);
    ctx.quadraticCurveTo(-inner, -inner, 0, -r);
    ctx.closePath();
    ctx.fill();
  }
}
