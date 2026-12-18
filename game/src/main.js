// Emberveil Duel's entry point: it sizes the one canvas, owns the screen stack and the
// frame loop, and routes mouse and keyboard input to the screen on top. Each screen is a
// small object with update(dt), draw(ctx, time), onClick, onMove and onKey.
//
// URL parameters stage a screen for screenshots and testing, always through the real game:
//   ?scene=arena&seed=7&turn=8   a duel played by the bots up to that turn
//   ?scene=victory | defeat     the result screen of a real played-out duel
//   ?scene=gallery | howto      those screens
//   &speed=2                    a faster frame clock for animations

import { VIEW } from './config.js';
import { unlockAudio, setMuted, isMuted } from './audio.js';
import { drawDuelist } from './art/characters.js';
import { TitleScreen } from './view/title-screen.js';
import { DuelScreen } from './view/duel-screen.js';
import { ResultScreen } from './view/result-screen.js';
import { HowToScreen } from './view/how-to-screen.js';
import { GalleryScreen } from './view/gallery-screen.js';

const params = new URLSearchParams(window.location.search);
const number = (key, fallback) => {
  const value = Number(params.get(key));
  return Number.isFinite(value) && value > 0 ? value : fallback;
};

class App {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.stack = [];
    this.time = 0;
    this.last = 0;
    this.mouse = { x: -1, y: -1 };
    this.speed = Math.max(0.25, Math.min(8, Number(params.get('speed') ?? 1) || 1));
    this.screens = {
      title: TitleScreen,
      duel: DuelScreen,
      result: ResultScreen,
      howto: HowToScreen,
      gallery: GalleryScreen,
    };
    this.resize();
    window.addEventListener('resize', () => this.resize());
    canvas.addEventListener('pointermove', (event) => this.onMove(event));
    canvas.addEventListener('pointerdown', (event) => {
      if (event.button === 0) this.onClick(event);
    });
    canvas.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      this.top?.onRightClick?.();
    });
    window.addEventListener('keydown', (event) => this.onKey(event));
    unlockAudio();
    this.openScene();
  }

  /** Open the first screen, honouring the screenshot scenes in the URL. */
  openScene() {
    const scene = params.get('scene') ?? 'title';
    const seed = number('seed', 7);
    if (scene === 'arena') {
      const duel = new DuelScreen(this, { difficulty: params.get('difficulty') ?? 'normal', seed, autoplay: true, stopTurn: number('turn', 8) });
      // If the staged turn stopped during the opponent's move, finish their turn with the
      // real bot policy so the hero shot reaches the player's own Battle Phase.
      let guard = 0;
      while (duel.duel.winner === null && duel.duel.activeIndex !== 0 && guard < 600) {
        guard += 1;
        duel.stepActive();
      }
      while (duel.duel.winner === null && (duel.duel.phase === 'draw' || duel.duel.phase === 'standby')) {
        duel.duel.advancePhase();
      }
      // Enter the Battle Phase through the rules, and arm an attacker for the hero shot.
      if (duel.duel.winner === null && duel.duel.activeIndex === 0 && duel.duel.turn > 1) {
        if (duel.duel.phase === 'main') duel.duel.advancePhase();
        const slot = duel.duel.players[0].monsters.findIndex((card, i) => card && duel.duel.canAttack(i));
        if (slot >= 0) duel.sel = { kind: 'attack', slot };
      }
      duel.processEvents();
      this.push(duel);
      return;
    }
    if (scene === 'victory' || scene === 'defeat') {
      const wantWin = scene === 'victory';
      for (let s = 1; s <= 60; s += 1) {
        const duel = new DuelScreen(this, { difficulty: 'normal', seed: s, autoplay: true });
        duel.fastForward(9999);
        const d = duel.duel;
        if (d.winner === null || (d.winner === 0) !== wantWin) continue;
        this.push(new ResultScreen(this, {
          win: wantWin,
          difficulty: 'normal',
          turns: d.turn,
          damageDealt: d.players[0].stats.damageDealt,
          damageTaken: d.players[0].stats.damageTaken,
          lp: d.players[0].lp,
          reason: d.winReason,
        }));
        return;
      }
      this.push(new TitleScreen(this));
      return;
    }
    if (scene === 'gallery') {
      this.push(new GalleryScreen(this));
      return;
    }
    if (scene === 'chars') {
      this.push({
        update() {},
        draw(ctx, time) {
          ctx.fillStyle = '#0a0816';
          ctx.fillRect(0, 0, VIEW.width, VIEW.height);
          drawDuelist(ctx, 'kaelen', 20, 10, 600, 700, { pose: params.get('pose') ?? 'idle', t: time });
          drawDuelist(ctx, 'mirelle', 660, 10, 600, 700, { pose: params.get('pose2') ?? 'idle', t: time + 1 });
        },
      });
      return;
    }
    if (scene === 'howto') {
      this.push(new HowToScreen(this));
      return;
    }
    this.push(new TitleScreen(this));
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
    const cssW = Math.max(320, Math.floor(VIEW.width * scale));
    const cssH = Math.max(180, Math.floor(VIEW.height * scale));
    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;
    this.canvas.width = Math.floor(VIEW.width * dpr);
    this.canvas.height = Math.floor(VIEW.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = true;
  }

  /** The stage coordinates of a pointer event. */
  point(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
      y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
    };
  }

  get top() {
    return this.stack[this.stack.length - 1];
  }

  push(screen) {
    this.stack.push(screen);
    screen.enter?.();
  }

  pop(count = 1) {
    for (let i = 0; i < count; i += 1) {
      const screen = this.stack.pop();
      screen?.exit?.();
    }
  }

  /** Replace the top screen with a named one. */
  go(name, options) {
    this.pop();
    this.open(name, options);
  }

  /** Replace the top screen with a screen instance. */
  replace(screen) {
    this.pop();
    this.push(screen);
  }

  /** A fresh duel or title screen, for the result screen's "again" and "menu" buttons. */
  makeDuel(options) {
    return new DuelScreen(this, options);
  }

  makeTitle() {
    return new TitleScreen(this);
  }

  /** Push a named screen on top. */
  open(name, options) {
    const Screen = this.screens[name];
    if (!Screen) throw new Error(`unknown screen: ${name}`);
    this.push(new Screen(this, options));
  }

  back() {
    this.pop();
    if (this.stack.length === 0) this.open('title');
  }

  onClick(event) {
    unlockAudio();
    const p = this.point(event);
    this.mouse = p;
    this.top?.onClick?.(p.x, p.y, event);
  }

  onMove(event) {
    const p = this.point(event);
    this.mouse = p;
    this.top?.onMove?.(p.x, p.y);
  }

  onKey(event) {
    unlockAudio();
    if (event.key === 'm' || event.key === 'M') {
      setMuted(!isMuted());
      return;
    }
    this.top?.onKey?.(event.key, event);
  }

  frame(now) {
    const dt = this.last === 0 ? 1 / 60 : Math.min(0.05, ((now - this.last) / 1000) * this.speed);
    this.last = now;
    this.time += dt;
    this.top?.update?.(dt);
    if (this.top?.cursor) this.canvas.style.cursor = this.top.cursor;
    this.ctx.save();
    this.ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    this.top?.draw?.(this.ctx, this.time);
    this.ctx.restore();
    requestAnimationFrame((t) => this.frame(t));
  }

  start() {
    requestAnimationFrame((t) => this.frame(t));
  }
}

const app = new App(document.getElementById('game'));
window.__emberveil = app;
app.start();
