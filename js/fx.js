/* Canvas particle + floating-text system. One instance per game scene. */

export class FX {
  constructor() {
    this.parts = [];
    this.floaters = [];
    this.shake = 0;
  }

  burst(x, y, color, n = 10, speed = 260, life = 0.55, size = 7) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.8);
      this.parts.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
        g: 700, life: life * (0.6 + Math.random() * 0.7), t: 0,
        size: size * (0.5 + Math.random()), color, kind: Math.random() < 0.3 ? 'star' : 'dot',
      });
    }
  }

  sparkleTrail(x0, y0, x1, y1, color, n = 14) {
    for (let i = 0; i < n; i++) {
      const t = i / n;
      this.parts.push({
        x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t,
        vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60,
        g: 0, life: 0.35 + Math.random() * 0.3, t: 0,
        size: 4 + Math.random() * 5, color, kind: 'star',
      });
    }
  }

  confetti(w, h, n = 80) {
    const colors = ['#FFE81C', '#2F55D4', '#E8302A', '#37B34A', '#8E44AD', '#F5820B', '#FFF6DC'];
    for (let i = 0; i < n; i++) {
      this.parts.push({
        x: Math.random() * w, y: -20 - Math.random() * h * 0.4,
        vx: (Math.random() - 0.5) * 120, vy: 120 + Math.random() * 160,
        g: 60, life: 2.2 + Math.random() * 1.4, t: 0,
        size: 6 + Math.random() * 6, color: colors[i % colors.length],
        kind: 'confetti', rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 8,
      });
    }
  }

  floatText(x, y, text, opts = {}) {
    this.floaters.push({
      x, y, text, t: 0, life: opts.life ?? 0.9,
      size: opts.size ?? 26, color: opts.color ?? '#FFF6DC',
      stroke: opts.stroke ?? 'rgba(22,34,74,.85)', vy: opts.vy ?? -70,
    });
  }

  kick(amount = 6) { this.shake = Math.min(14, this.shake + amount); }

  update(dt) {
    this.shake = Math.max(0, this.shake - dt * 30);
    this.parts = this.parts.filter(p => (p.t += dt) < p.life);
    for (const p of this.parts) {
      p.vy += (p.g || 0) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.vr) p.rot += p.vr * dt;
    }
    this.floaters = this.floaters.filter(f => (f.t += dt) < f.life);
    for (const f of this.floaters) f.y += f.vy * dt;
  }

  draw(g) {
    for (const p of this.parts) {
      const a = Math.max(0, 1 - p.t / p.life);
      g.globalAlpha = a;
      g.fillStyle = p.color;
      if (p.kind === 'confetti') {
        g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
        g.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        g.restore();
      } else if (p.kind === 'star') {
        drawStar(g, p.x, p.y, p.size * a);
      } else {
        g.beginPath(); g.arc(p.x, p.y, p.size * a, 0, Math.PI * 2); g.fill();
      }
    }
    g.globalAlpha = 1;
    for (const f of this.floaters) {
      const a = f.t < f.life * 0.7 ? 1 : 1 - (f.t - f.life * 0.7) / (f.life * 0.3);
      const scale = f.t < 0.12 ? 0.5 + (f.t / 0.12) * 0.5 : 1;
      g.save();
      g.globalAlpha = a;
      g.translate(f.x, f.y); g.scale(scale, scale);
      g.font = `800 ${f.size}px "Baloo 2", "Lilita One", sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = f.size / 5; g.strokeStyle = f.stroke; g.lineJoin = 'round';
      g.strokeText(f.text, 0, 0);
      g.fillStyle = f.color; g.fillText(f.text, 0, 0);
      g.restore();
    }
    g.globalAlpha = 1;
  }
}

function drawStar(g, x, y, r) {
  g.save(); g.translate(x, y);
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : r * 0.4;
    const a = (i / 8) * Math.PI * 2;
    g[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(a) * rad, Math.sin(a) * rad);
  }
  g.closePath(); g.fill();
  g.restore();
}
