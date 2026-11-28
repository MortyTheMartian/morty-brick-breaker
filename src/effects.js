// Cosmetic effects: brick bursts, confetti, fireworks, floating labels, screen shake.
// Everything here is purely visual and runs on real frame time.

const MAX_PARTICLES = 2500;
const CONFETTI_COLORS = ['#ff3b3b', '#ffd60a', '#34c759', '#3a86ff', '#c77dff', '#ff8c1a', '#2ec4b6', '#ffffff'];

const rand = (a, b) => a + Math.random() * (b - a);

export class Effects {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.reduced = false;
    this.particles = []; // brick debris and firework sparks
    this.confetti = [];
    this.rockets = [];
    this.texts = [];
    this.shakeTime = 0;
    this.shakeDuration = 0;
    this.shakeMagnitude = 0;
  }

  get scale() {
    return this.reduced ? 0.3 : 1;
  }

  clear() {
    this.particles.length = 0;
    this.confetti.length = 0;
    this.rockets.length = 0;
    this.texts.length = 0;
    this.shakeTime = 0;
  }

  burst(x, y, color, count = 14, speed = 200) {
    const n = Math.max(2, Math.round(count * this.scale));
    for (let i = 0; i < n && this.particles.length < MAX_PARTICLES; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = rand(0.3, 1) * speed;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - speed * 0.3,
        size: rand(2, 5),
        life: rand(0.4, 0.8),
        age: 0,
        color,
        gravity: 500,
        drag: 0.6,
        glow: false,
      });
    }
  }

  shake(magnitude, duration = 0.25) {
    if (this.reduced) return;
    this.shakeMagnitude = Math.max(this.shakeMagnitude * (this.shakeTime > 0 ? 1 : 0), magnitude);
    this.shakeDuration = duration;
    this.shakeTime = duration;
  }

  shakeOffset() {
    if (this.shakeTime <= 0) return { x: 0, y: 0 };
    const k = (this.shakeTime / this.shakeDuration) * this.shakeMagnitude;
    return { x: Math.round(rand(-k, k)), y: Math.round(rand(-k, k)) };
  }

  confettiCorners(amount = 90) {
    const n = Math.round(amount * this.scale);
    for (const side of [-1, 1]) {
      const x0 = side < 0 ? 0 : this.width;
      for (let i = 0; i < n; i++) {
        this.confetti.push({
          x: x0,
          y: this.height + 5,
          vx: -side * rand(150, 750),
          vy: -rand(650, 1150),
          w: rand(5, 9),
          h: rand(8, 14),
          rot: rand(0, Math.PI),
          spin: rand(-10, 10),
          phase: rand(0, Math.PI * 2),
          color: CONFETTI_COLORS[(Math.random() * CONFETTI_COLORS.length) | 0],
          age: 0,
          life: rand(2.4, 3.4),
        });
      }
    }
  }

  // Launches a rocket from the bottom that explodes near (tx, ty).
  firework(tx, ty) {
    const hue = Math.floor(rand(0, 360));
    const x0 = tx + rand(-80, 80);
    this.rockets.push({ x: x0, y: this.height + 4, tx, ty, hue, vy: -rand(620, 760), vx: (tx - x0) * 0.9, trail: [] });
  }

  explode(x, y, hue) {
    const n = Math.round(90 * this.scale);
    const twoTone = Math.random() < 0.5;
    for (let i = 0; i < n && this.particles.length < MAX_PARTICLES; i++) {
      const a = (i / n) * Math.PI * 2 + rand(-0.05, 0.05);
      const v = rand(140, 340);
      const h = twoTone && i % 2 ? (hue + 150) % 360 : hue;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        size: rand(3, 6),
        life: rand(1.2, 1.9),
        age: 0,
        color: `hsl(${h}, 100%, ${Math.floor(rand(55, 75))}%)`,
        gravity: 140,
        drag: 1.4,
        glow: true,
      });
    }
  }

  text(x, y, str, color, size = 26) {
    this.texts.push({ x, y, str, color, size, age: 0, life: 1.4 });
  }

  update(dt, onExplode) {
    if (this.shakeTime > 0) this.shakeTime -= dt;

    for (const p of this.particles) {
      p.age += dt;
      p.vx *= 1 - Math.min(1, p.drag * dt);
      p.vy *= 1 - Math.min(1, p.drag * dt);
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.age < p.life && p.y < this.height + 20);

    for (const c of this.confetti) {
      c.age += dt;
      c.vx *= 1 - Math.min(1, 1.6 * dt);
      c.vy += 520 * dt;
      c.vy *= 1 - Math.min(1, 1.2 * dt);
      c.x += (c.vx + Math.sin(c.age * 6 + c.phase) * 40) * dt;
      c.y += c.vy * dt;
      c.rot += c.spin * dt;
    }
    this.confetti = this.confetti.filter((c) => c.age < c.life && c.y < this.height + 30);

    for (const r of this.rockets) {
      r.trail.push({ x: r.x, y: r.y });
      if (r.trail.length > 8) r.trail.shift();
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      if (r.y <= r.ty) {
        r.done = true;
        this.explode(r.x, r.y, r.hue);
        if (onExplode) onExplode();
      }
    }
    this.rockets = this.rockets.filter((r) => !r.done);

    for (const t of this.texts) {
      t.age += dt;
      t.y -= 40 * dt;
    }
    this.texts = this.texts.filter((t) => t.age < t.life);
  }

  draw(ctx) {
    ctx.save();
    for (const r of this.rockets) {
      r.trail.forEach((p, i) => {
        ctx.globalAlpha = (i + 1) / r.trail.length * 0.8;
        ctx.fillStyle = `hsl(${r.hue}, 100%, 70%)`;
        ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 3, 3);
      });
    }
    ctx.globalAlpha = 1;
    for (const p of this.particles) {
      const a = 1 - p.age / p.life;
      ctx.globalAlpha = Math.max(0, a);
      ctx.globalCompositeOperation = p.glow ? 'lighter' : 'source-over';
      ctx.fillStyle = p.color;
      const s = p.size;
      ctx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), Math.ceil(s), Math.ceil(s));
    }
    ctx.globalCompositeOperation = 'source-over';
    for (const c of this.confetti) {
      ctx.globalAlpha = Math.min(1, (c.life - c.age) * 2);
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.scale(1, Math.cos(c.age * 8 + c.phase));
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      ctx.restore();
    }
    ctx.restore();
  }

  drawTexts(ctx) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of this.texts) {
      const k = t.age / t.life;
      const pop = t.age < 0.15 ? 0.6 + (t.age / 0.15) * 0.4 : 1;
      ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
      ctx.font = `bold ${Math.round(t.size * pop)}px "Trebuchet MS", Verdana, system-ui, sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.strokeText(t.str, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.str, t.x, t.y);
    }
    ctx.restore();
  }
}
