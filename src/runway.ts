import type { StylingBagController } from './bag';
import {
  CLASSIC_PHONE,
  clamp,
  computeClassicPose,
  computeFootOffset,
  computeModelHeight,
  computeRingBodyCount,
  computeRingPose,
  FEEL_BALANCED,
  mod,
  shortestDelta,
  stepSpring,
} from './runway-logic';

interface VariantRecord {
  id: number;
  a: boolean;
  o: string[];
}

interface BodyState {
  el: HTMLElement;
  hit: HTMLButtonElement | null;
  lookIndex: number;
  w: number;
  lastBlur: string;
  // Classic per-body spring state
  x: number;
  g: number;
  v: number;
  goal: number;
  from: number;
  onTrip: boolean;
}

const SHEET_CSS_VARS = [
  '--rw-panel',
  '--rw-text',
  '--rw-muted',
  '--rw-line',
  '--rw-accent',
  '--rw-on-accent',
  '--rw-btn-bg',
  '--rw-btn-fg',
  '--rw-btn-radius',
  '--rw-pill-radius',
  '--rw-bar-r',
  '--rw-thumb-radius',
  '--rw-pt-size',
  '--rw-price',
  '--rw-opt',
  '--rw-ease',
  '--rw-ease-sheet',
  '--rw-ease-spring',
];

const MOBILE_MEDIA = '(max-width: 749px)';
const FINE_POINTER_MEDIA = '(hover: hover) and (pointer: fine)';
const REDUCED_MOTION_MEDIA = '(prefers-reduced-motion: reduce)';

export class RunwaySection extends HTMLElement {
  private bag: StylingBagController | null = null;
  private stage!: HTMLElement;
  private actorsEl!: HTMLElement;
  private heroesEl!: HTMLElement;
  private heroes: HTMLElement[] = [];
  private panels: HTMLElement[] = [];
  private ticks: HTMLElement[] = [];
  private liveEl: HTMLElement | null = null;
  private piecesEl: HTMLElement | null = null;
  private autoBtn: HTMLButtonElement | null = null;
  private panelEl: HTMLElement | null = null;
  private lbEl: HTMLElement | null = null;
  private lbStage: HTMLElement | null = null;
  private lbKicker: HTMLElement | null = null;
  private lbName: HTMLElement | null = null;
  private lbClose: HTMLButtonElement | null = null;
  private lbModel: HTMLElement | null = null;
  private lbTimer: number | null = null;

  private cursorEl: HTMLElement | null = null;
  private cursorRaf: number | null = null;
  private cursorX = 0;
  private cursorY = 0;
  private cursorTX = 0;
  private cursorTY = 0;
  private cursorEntered = false;

  private bodies: BodyState[] = [];
  private lookCount = 0;
  private bodyCount = 0;
  private mode: 'ring' | 'classic' = 'ring';
  private isPhone = false;
  private reduced = false;
  private useBlur = true;
  private speedMs = 5000;
  private msgChoose = 'Pick a size for: [items]';
  private msgError = 'Couldn’t add to bag. Please try again.';
  private msgSoldout = 'Sold out';

  private W = 800;
  private H = 600;
  private unit = 240;
  private fs = 1.08;
  private latchedVH = 0;
  private latchedW = 0;

  private index = 0;
  private target = 0;
  private cur = 0;
  private vel = 0;
  private still = true;

  private rafId: number | null = null;
  private lastTs = 0;
  private visible = true;
  private revealed = false;

  private playing = false;
  private autoTimer: number | null = null;
  private panelHover = false;
  private engaged = false;
  private zoomed = false;

  // Drag / wheel state
  private dragging = false;
  private pointerDown = false;
  private pointerId: number | null = null;
  private startX = 0;
  private startY = 0;
  private dragBaseTarget = 0;
  private dragSamples: Array<{ x: number; time: number }> = [];
  private suppressClickUntil = 0;
  private wheelAcc = 0;
  private wheelLock = false;
  private wheelLockTimer: number | null = null;

  // Mobile sheet portal
  private sheetHost: HTMLDivElement | null = null;
  private openSheetCard: HTMLElement | null = null;
  private pickerHomes = new WeakMap<HTMLElement, HTMLElement>();

  // Observers & timers
  private visObserver: IntersectionObserver | null = null;
  private revealObserver: IntersectionObserver | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private resizeDebounce: number | null = null;
  private measureRaf: number | null = null;
  private reducedQuery: MediaQueryList | null = null;

  // Bound listeners
  private onResize = () => {
    if (this.resizeDebounce !== null) window.clearTimeout(this.resizeDebounce);
    this.resizeDebounce = window.setTimeout(() => {
      this.measure();
    }, 120);
  };
  private onVisibilityChange = () => {
    if (!document.hidden && this.visible) {
      this.kick();
      this.restartAuto();
    }
  };
  private onReducedChange = () => {
    this.reduced = Boolean(this.reducedQuery?.matches);
    if (this.reduced) {
      this.classList.add('is-revealed');
      this.play(false);
    }
  };

  setBagController(bag: StylingBagController): void {
    this.bag = bag;
  }

  connectedCallback(): void {
    this.stage = this.querySelector('[data-rw-stage]') as HTMLElement;
    this.actorsEl = this.querySelector('[data-rw-actors]') as HTMLElement;
    this.heroesEl = this.querySelector('[data-rw-heroes]') as HTMLElement;
    if (!this.stage || !this.actorsEl || !this.heroesEl) return;

    this.heroes = Array.from(this.querySelectorAll('[data-rw-hero]'));
    this.panels = Array.from(this.querySelectorAll('[data-rw-panel]'));
    this.ticks = Array.from(this.querySelectorAll('[data-rw-tick]'));
    this.liveEl = this.querySelector('[data-rw-live]');
    this.piecesEl = this.querySelector('[data-rw-pieces]');
    this.autoBtn = this.querySelector('[data-rw-auto]');
    this.panelEl = this.querySelector('.rw__panel');
    this.lbEl = this.querySelector('[data-rw-lb]');
    this.lbStage = this.querySelector('[data-rw-lb-stage]');
    this.lbKicker = this.querySelector('[data-rw-lb-kicker]');
    this.lbName = this.querySelector('[data-rw-lb-name]');
    this.lbClose = this.querySelector('[data-rw-zoom-close]');
    this.cursorEl = this.querySelector('[data-rw-cursor]');

    this.useBlur = this.dataset.blur !== 'false';
    this.speedMs = Math.max(1000, Number(this.dataset.speed) || 5000);
    this.msgChoose = this.dataset.msgChoose || this.msgChoose;
    this.msgError = this.dataset.msgError || this.msgError;
    this.msgSoldout = this.dataset.msgSoldout || this.msgSoldout;

    this.reducedQuery = window.matchMedia(REDUCED_MOTION_MEDIA);
    this.reduced = this.reducedQuery.matches;
    this.reducedQuery.addEventListener('change', this.onReducedChange);

    this.lookCount = this.heroes.length;
    this.bodyCount = computeRingBodyCount(this.lookCount);

    // Clone original bodies 0..5 -> 6..11
    const origBodies = Array.from(this.actorsEl.querySelectorAll('[data-rw-model]')) as HTMLElement[];
    for (let a = 0; a < origBodies.length; a++) {
      this.registerBody(origBodies[a], a);
    }
    for (let a = origBodies.length; a < this.bodyCount; a++) {
      const src = origBodies[a % this.lookCount];
      const clone = src.cloneNode(true) as HTMLElement;
      clone.dataset.rwClone = '1';
      clone.dataset.index = String(a % this.lookCount);
      clone.querySelectorAll('img').forEach((img) => {
        img.loading = 'lazy';
        img.classList.remove('is-decoded');
      });
      this.actorsEl.appendChild(clone);
      this.registerBody(clone, a);
    }

    // Track picker homes and initialize pickers
    this.querySelectorAll('.rw__item').forEach((card) => {
      const c = card as HTMLElement;
      const picker = c.querySelector('[data-rw-picker]') as HTMLElement | null;
      if (picker) {
        this.pickerHomes.set(picker, c);
        this.syncPickerState(c, picker, true);
      }
    });

    // Decode all model images (and probe feet on heroes)
    this.querySelectorAll('img[data-model-image]').forEach((img) => {
      this.decodeImage(img as HTMLImageElement);
    });
    this.heroes.forEach((hero, lookIdx) => {
      const probeUrl = hero.dataset.probe;
      if (probeUrl) this.probeFeet(probeUrl, lookIdx);
    });

    // Intro reveal state
    this.classList.add('rw--js');
    const startOffset = this.reduced ? 0 : 1.15;
    this.index = 0;
    this.target = 0;
    this.cur = -startOffset;
    this.vel = 0;
    this.still = startOffset === 0;
    for (let a = 0; a < this.bodies.length; a++) {
      const place = mod(a, this.bodyCount);
      this.bodies[a].x = place + startOffset;
      this.bodies[a].g = place + startOffset;
      this.bodies[a].goal = place;
      this.bodies[a].from = place + startOffset;
      this.bodies[a].v = 0;
      this.bodies[a].onTrip = false;
    }

    // Custom cursor setup
    const finePointer = window.matchMedia(FINE_POINTER_MEDIA).matches;
    if (finePointer && this.cursorEl) {
      this.classList.add('rw--cursor');
      this.bindCursorEvents();
    } else if (this.cursorEl) {
      this.cursorEl.remove();
      this.cursorEl = null;
    }

    this.latchedVH = window.innerHeight;
    this.latchedW = window.innerWidth;
    this.measure();
    this.setIndex(0, true);
    this.renderAll();

    // Events
    this.addEventListener('click', this.onClick);
    this.addEventListener('click', this.onCaptureClick, true);
    this.addEventListener('change', this.onChange);
    this.addEventListener('keydown', this.onKeyDown);
    this.stage.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    this.stage.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('resize', this.onResize);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    if (this.panelEl) {
      this.panelEl.addEventListener('pointerenter', this.onPanelEnter);
      this.panelEl.addEventListener('pointerleave', this.onPanelLeave);
      this.panelEl.addEventListener('pointerover', this.onPanelOver);
      this.panelEl.addEventListener('pointerout', this.onPanelOut);
    }

    // Observers
    this.visObserver = new IntersectionObserver(
      (entries) => {
        this.visible = entries.some((e) => e.isIntersecting);
        if (this.visible) {
          this.kick();
          this.restartAuto();
        }
      },
      { threshold: 0 }
    );
    this.visObserver.observe(this);

    if (this.reduced) {
      this.revealed = true;
      this.classList.add('is-revealed');
    } else {
      this.revealObserver = new IntersectionObserver(
        (entries) => {
          if (this.revealed) return;
          if (entries.some((e) => e.isIntersecting)) {
            this.revealed = true;
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                this.classList.add('is-revealed');
                this.kick();
              });
            });
            this.revealObserver?.disconnect();
          }
        },
        { threshold: 0, rootMargin: '0px 0px -22% 0px' }
      );
      this.revealObserver.observe(this);
    }

    if ('ResizeObserver' in window) {
      this.resizeObserver = new ResizeObserver(() => {
        if (this.measureRaf !== null) return;
        this.measureRaf = requestAnimationFrame(() => {
          this.measureRaf = null;
          this.measure();
        });
      });
      this.resizeObserver.observe(this.stage);
    }

    // Autoplay start
    const wantAutoplay = this.dataset.autoplay === 'true';
    if (wantAutoplay && !this.reduced) {
      this.play(true);
    }

    if (!this.still) {
      this.kick();
    }
  }

  disconnectedCallback(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    if (this.cursorRaf !== null) cancelAnimationFrame(this.cursorRaf);
    if (this.autoTimer !== null) window.clearTimeout(this.autoTimer);
    if (this.lbTimer !== null) window.clearTimeout(this.lbTimer);
    if (this.wheelLockTimer !== null) window.clearTimeout(this.wheelLockTimer);
    if (this.resizeDebounce !== null) window.clearTimeout(this.resizeDebounce);
    if (this.measureRaf !== null) {
      cancelAnimationFrame(this.measureRaf);
      this.measureRaf = null;
    }

    this.visObserver?.disconnect();
    this.revealObserver?.disconnect();
    this.resizeObserver?.disconnect();

    this.reducedQuery?.removeEventListener('change', this.onReducedChange);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);

    this.dockAllPickers();
    this.sheetHost?.remove();
    this.sheetHost = null;
  }

  private registerBody(el: HTMLElement, bodyIdx: number): void {
    const hit = el.querySelector('[data-rw-go]') as HTMLButtonElement | null;
    if (hit) {
      hit.dataset.rwBody = String(bodyIdx);
    }
    this.bodies.push({
      el,
      hit,
      lookIndex: bodyIdx % this.lookCount,
      w: 300,
      lastBlur: '',
      x: bodyIdx,
      g: bodyIdx,
      v: 0,
      goal: bodyIdx,
      from: bodyIdx,
      onTrip: false,
    });
  }

  private decodeImage(img: HTMLImageElement): void {
    const mark = () => img.classList.add('is-decoded');
    if (typeof img.decode === 'function') {
      img
        .decode()
        .then(mark)
        .catch(() => {
          if (img.naturalWidth > 0) mark();
          else img.addEventListener('load', mark, { once: true });
        });
    } else if (img.complete && img.naturalWidth > 0) {
      mark();
    } else {
      img.addEventListener('load', mark, { once: true });
    }
  }

  private probeFeet(url: string, lookIdx: number): void {
    try {
      const probeImg = new Image();
      probeImg.crossOrigin = 'anonymous';
      probeImg.decoding = 'async';
      probeImg.onload = () => {
        try {
          const w = 48;
          const aspect = probeImg.naturalHeight / (probeImg.naturalWidth || 1);
          const h = Math.max(1, Math.round(w * aspect));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) return;
          ctx.drawImage(probeImg, 0, 0, w, h);
          const imgData = ctx.getImageData(0, 0, w, h);
          const foot = computeFootOffset(imgData.data, w, h, 40);
          const val = foot.toFixed(4);
          this.heroes[lookIdx]?.style.setProperty('--rw-foot', val);
          for (const b of this.bodies) {
            if (b.lookIndex === lookIdx) {
              b.el.style.setProperty('--rw-foot', val);
            }
          }
        } catch {
          // Tainted canvas — silently keep offset 0
        }
      };
      probeImg.src = url;
    } catch {
      // Silently ignore probe failures
    }
  }

  private measure(): void {
    const prevPhone = this.isPhone;
    this.isPhone = window.matchMedia(MOBILE_MEDIA).matches;
    this.mode = this.isPhone ? 'classic' : 'ring';

    if (prevPhone && !this.isPhone) {
      this.dockAllPickers();
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (vw !== this.latchedW || Math.abs(vh - this.latchedVH) >= 160) {
      this.latchedW = vw;
      this.latchedVH = vh;
    }

    let frameH: number;
    if (this.isPhone) {
      const mvhPct = clamp(Number(this.dataset.mheightVh) || 109, 50, 120);
      frameH = Math.round((this.latchedVH * mvhPct) / 100);
    } else {
      let headerH = 0;
      const headerEls = document.querySelectorAll(
        '.shopify-section-group-header-group, #shopify-section-header, #shopify-section-announcement-bar'
      );
      headerEls.forEach((h) => {
        if (h.contains(this)) return;
        const rect = h.getBoundingClientRect();
        if (rect.height > 0) headerH += rect.height;
      });
      frameH = Math.max(380, Math.round(vh - headerH));
    }
    const setVar = (el: HTMLElement, name: string, val: string) => {
      if (el.style.getPropertyValue(name) !== val) {
        el.style.setProperty(name, val);
      }
    };

    setVar(this, '--rw-frame-h', `${frameH}px`);

    const rect = this.stage.getBoundingClientRect();
    this.W = Math.max(1, rect.width);
    this.H = Math.max(1, rect.height);

    this.fs = this.mode === 'ring' ? 1.08 : 1;
    setVar(this.stage, '--rw-fs', String(this.fs));

    const modelH = computeModelHeight(this.H, this.mode, this.isPhone);
    setVar(this.stage, '--rw-model-h', `${modelH}px`);

    const hx = this.mode === 'ring' ? 0.5 * this.W : CLASSIC_PHONE.ax * this.W;
    const hy = this.mode === 'ring' ? 34 : CLASSIC_PHONE.ay;
    setVar(this.stage, '--rw-hx', `${hx}px`);
    setVar(this.stage, '--rw-hy', `${hy}px`);
    setVar(this, '--rw-ax', `${((hx / this.W) * 100).toFixed(2)}%`);

    if (this.mode === 'ring') {
      this.unit = Math.max(this.isPhone ? 90 : 120, 0.3 * this.W);
    } else {
      this.unit = Math.max(90, this.W * CLASSIC_PHONE.sx * 1.6);
    }

    for (const b of this.bodies) {
      b.w = b.el.offsetWidth || Math.round(modelH * 0.5625);
    }

    this.renderAll();
  }

  private setStill(val: boolean): void {
    if (this.still === val) return;
    this.still = val;
    this.classList.toggle('rw--still', val);
  }

  private kick(): void {
    if (!this.visible || document.hidden) return;
    if (this.rafId !== null) return;
    this.lastTs = 0;
    this.rafId = requestAnimationFrame(this.tick);
  }

  private tick = (ts: number): void => {
    this.rafId = null;
    if (!this.visible || document.hidden) return;

    const dt = this.lastTs ? Math.min(0.034, (ts - this.lastTs) / 1000) : 1 / 60;
    this.lastTs = ts;

    let settled = true;
    if (this.mode === 'ring') {
      if (this.reduced) {
        this.cur = this.target;
        this.vel = 0;
        settled = true;
      } else {
        const next = stepSpring(
          this.cur,
          this.vel,
          this.target,
          dt,
          FEEL_BALANCED.K,
          FEEL_BALANCED.C,
          3
        );
        this.cur = next.cur;
        this.vel = next.vel;
        if (Math.abs(this.cur - this.target) <= 0.0005 && Math.abs(this.vel) <= 0.0005) {
          this.cur = this.target;
          this.vel = 0;
          settled = true;
        } else {
          settled = false;
        }
      }
    } else {
      // Classic per-body springs
      const N = this.bodyCount;
      for (let a = 0; a < N; a++) {
        const b = this.bodies[a];
        const newGoal = mod(a - this.target, N);
        if (Math.abs(newGoal - b.goal) > N / 2) {
          b.from = b.x;
          b.onTrip = true;
        }
        b.goal = newGoal;

        if (this.reduced) {
          b.x = b.goal;
          b.g = b.goal;
          b.v = 0;
          b.onTrip = false;
        } else {
          const tau = this.dragging
            ? 0.016
            : b.onTrip
              ? 0.1
              : 0.03 + FEEL_BALANCED.lag * Math.min(b.goal, 4);
          b.g += (b.goal - b.g) * (1 - Math.exp(-dt / tau));
          const next = stepSpring(b.x, b.v, b.g, dt, FEEL_BALANCED.K, FEEL_BALANCED.C, 3);
          b.x = next.cur;
          b.v = next.vel;
          if (b.onTrip && Math.abs(b.x - b.goal) < 0.02) {
            b.onTrip = false;
          }
          if (Math.abs(b.x - b.goal) > 0.0006 || Math.abs(b.v) > 0.0006) {
            settled = false;
          } else {
            b.x = b.goal;
            b.g = b.goal;
            b.v = 0;
            b.onTrip = false;
          }
        }
      }
    }

    if (this.dragging) settled = false;

    if (settled) {
      this.setStill(true);
      this.renderAll();
    } else {
      this.setStill(false);
      this.renderAll();
      this.rafId = requestAnimationFrame(this.tick);
    }
  };

  private put(
    b: BodyState,
    x: number,
    bottom: number,
    scale: number,
    opacity: number,
    blur: number,
    zIndex: number
  ): void {
    const half = (b.w * scale) / 2;
    let op = opacity;
    if (x + half < -4 || x - half > this.W + 4) {
      op = 0;
    }

    b.el.style.transform = `translate3d(${x.toFixed(2)}px, ${(-bottom).toFixed(2)}px, 0) translateX(-50%) scale(${scale.toFixed(4)})`;
    b.el.style.opacity = op.toFixed(3);
    b.el.style.zIndex = String(zIndex);
    b.el.style.visibility = op < 0.01 ? 'hidden' : 'visible';
    b.el.style.pointerEvents = op < 0.5 ? 'none' : 'auto';

    const blurStr = blur > 0.05 ? `blur(${(Math.round(blur * 10) / 10).toFixed(1)}px)` : '';
    if (blurStr !== b.lastBlur) {
      b.lastBlur = blurStr;
      b.el.style.filter = blurStr;
    }
  }

  private renderAll(): void {
    if (this.mode === 'ring') {
      for (let a = 0; a < this.bodyCount; a++) {
        const b = this.bodies[a];
        const pose = computeRingPose({
          bodyIndex: a,
          bodyCount: this.bodyCount,
          cur: this.cur,
          W: this.W,
          H: this.H,
          isMobile: this.isPhone,
          still: this.still,
          fs: this.fs,
          useBlur: this.useBlur,
        });
        this.put(b, pose.x, pose.bottom, pose.scale, pose.opacity, pose.blur, pose.zIndex);
      }
    } else {
      for (let a = 0; a < this.bodyCount; a++) {
        const b = this.bodies[a];
        const pose = computeClassicPose({
          xPlace: b.x,
          goal: b.goal,
          from: b.from,
          onTrip: b.onTrip,
          W: this.W,
          params: CLASSIC_PHONE,
          still: this.still,
          useBlur: this.useBlur,
        });
        this.put(b, pose.x, pose.bottom, pose.scale, pose.opacity, pose.blur, pose.zIndex);
      }
    }
  }

  private bodyRank(bodyIdx: number): number {
    const N = this.bodyCount;
    const base = Math.round(this.target);
    if (this.mode === 'ring') {
      let k = mod(bodyIdx - base, N);
      if (k > N / 2) k -= N;
      return k;
    }
    return mod(bodyIdx - base, N);
  }

  private moveTo(T: number): void {
    this.target = T;
    this.setStill(false);
    this.setIndex(mod(Math.round(T), this.lookCount), false);
    this.kick();
  }

  private next(): void {
    this.moveTo(Math.round(this.target) + 1);
  }

  private prev(): void {
    this.moveTo(Math.round(this.target) - 1);
  }

  private go(lookIdx: number): void {
    const d = shortestDelta(lookIdx, this.index, this.lookCount);
    this.moveTo(Math.round(this.target) + d);
  }

  private setIndex(i: number, silent: boolean): void {
    const prevIdx = this.index;
    this.index = i;
    this.kick();

    // Update queue body accessibility
    for (let a = 0; a < this.bodyCount; a++) {
      const b = this.bodies[a];
      const k = this.bodyRank(a);
      const reachable =
        this.mode === 'ring' ? k !== 0 && Math.abs(k) <= 2 : k !== 0 && k <= 3;
      if (b.hit) {
        b.hit.tabIndex = reachable ? 0 : -1;
        b.hit.setAttribute('aria-hidden', reachable ? 'false' : 'true');
      }
      b.el.inert = !reachable;
      if (reachable) {
        b.el.removeAttribute('aria-hidden');
      } else {
        b.el.setAttribute('aria-hidden', 'true');
      }
    }

    if (silent) {
      this.style.setProperty('--rw-progress', ((i + 1) / this.lookCount).toFixed(3));
      const tpl = this.panels[i]?.querySelector('template[data-rw-pieces-text]') as HTMLTemplateElement | null;
      if (this.piecesEl && tpl) {
        this.piecesEl.textContent = tpl.content.textContent?.trim() || '';
      }
      this.heroes.forEach((h, idx) => {
        const isActive = idx === i;
        h.classList.toggle('is-on', isActive);
        h.classList.remove('was');
        h.setAttribute('aria-hidden', isActive ? 'false' : 'true');
        const zoomBtn = h.querySelector('[data-rw-zoom]') as HTMLButtonElement | null;
        if (zoomBtn) zoomBtn.tabIndex = isActive ? 0 : -1;
      });
      return;
    }

    if (this.zoomed) this.closePopup();
    if (this.isPhone) this.dockAllPickers();

    this.style.setProperty('--rw-progress', ((i + 1) / this.lookCount).toFixed(3));

    this.heroes.forEach((h, idx) => {
      const isActive = idx === i;
      const wasActive = idx === prevIdx && idx !== i;
      h.classList.toggle('is-on', isActive);
      h.classList.toggle('was', wasActive);
      h.setAttribute('aria-hidden', isActive ? 'false' : 'true');
      const zoomBtn = h.querySelector('[data-rw-zoom]') as HTMLButtonElement | null;
      if (zoomBtn) zoomBtn.tabIndex = isActive ? 0 : -1;
    });

    if (!this.reduced) {
      this.stage.classList.remove('is-sweep');
      void this.stage.offsetWidth;
      this.stage.classList.add('is-sweep');
    }

    const activeHero = this.heroes[i];
    if (this.liveEl && activeHero) {
      this.liveEl.textContent = activeHero.dataset.label || '';
    }

    this.ticks.forEach((tick, idx) => {
      tick.setAttribute('aria-current', idx === i ? 'true' : 'false');
      tick.classList.toggle('is-past', idx < i);
    });

    this.panels.forEach((panel, idx) => {
      panel.hidden = idx !== i;
      panel.classList.remove('is-in');
    });
    const nextPanel = this.panels[i];
    if (nextPanel) {
      void nextPanel.offsetWidth;
      nextPanel.classList.add('is-in');
      const tpl = nextPanel.querySelector('template[data-rw-pieces-text]') as HTMLTemplateElement | null;
      if (this.piecesEl && tpl) {
        this.piecesEl.textContent = tpl.content.textContent?.trim() || '';
        this.piecesEl.classList.remove('is-swap');
        void this.piecesEl.offsetWidth;
        this.piecesEl.classList.add('is-swap');
      }
    }

    this.clearHot();
    this.restartAuto();
  }

  private play(on: boolean): void {
    this.playing = on;
    this.classList.toggle('is-playing', on);
    if (this.autoBtn) {
      this.autoBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    if (on) {
      this.restartAuto();
    } else {
      if (this.autoTimer !== null) {
        window.clearTimeout(this.autoTimer);
        this.autoTimer = null;
      }
      this.ticks.forEach((t) => t.classList.remove('is-run'));
    }
  }

  private restartAuto(): void {
    if (this.autoTimer !== null) {
      window.clearTimeout(this.autoTimer);
      this.autoTimer = null;
    }
    this.ticks.forEach((t) => t.classList.remove('is-run'));
    if (!this.playing) return;

    const curTick = this.ticks[this.index];
    if (curTick) {
      void curTick.offsetWidth;
      curTick.classList.add('is-run');
    }

    this.autoTimer = window.setTimeout(() => {
      if (
        this.playing &&
        this.visible &&
        !this.dragging &&
        !document.hidden &&
        !this.panelHover &&
        !this.zoomed &&
        !this.engaged
      ) {
        this.next();
      } else if (this.playing) {
        this.restartAuto();
      }
    }, this.speedMs);
  }

  private engage(): void {
    if (this.engaged) return;
    this.engaged = true;
    this.play(false);
  }

  /* =================================================================
     POINTER DRAG / SWIPE & WHEEL
     ================================================================= */

  private onPointerDown = (e: PointerEvent): void => {
    if (this.zoomed) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.pointerDown = true;
    this.dragging = false;
    this.pointerId = e.pointerId;
    this.startX = e.clientX;
    this.startY = e.clientY;
    this.dragBaseTarget = this.target;
    this.dragSamples = [{ x: e.clientX, time: performance.now() }];
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.pointerDown || e.pointerId !== this.pointerId) return;
    if (e.pointerType === 'mouse' && (e.buttons & 1) === 0) {
      this.finishPointer(e);
      return;
    }

    const dx = e.clientX - this.startX;
    const dy = e.clientY - this.startY;
    if (!this.dragging) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        this.pointerDown = false;
        this.pointerId = null;
        return;
      }
      if (Math.abs(dx) > 8 && Math.abs(dx) > 1.2 * Math.abs(dy)) {
        this.dragging = true;
        this.classList.add('is-dragging');
        try {
          this.stage.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      } else {
        return;
      }
    }

    const now = performance.now();
    this.dragSamples.push({ x: e.clientX, time: now });
    if (this.dragSamples.length > 6) this.dragSamples.shift();

    this.target = this.dragBaseTarget - dx / this.unit;
    this.setStill(false);
    this.kick();
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (!this.pointerDown || e.pointerId !== this.pointerId) return;
    this.finishPointer(e);
  };

  private finishPointer(e: PointerEvent): void {
    const wasDragging = this.dragging;
    const dx = e.clientX - this.startX;
    this.pointerDown = false;
    this.dragging = false;
    this.pointerId = null;
    this.classList.remove('is-dragging');

    if (!wasDragging) return;
    this.suppressClickUntil = performance.now() + 60;

    let vx = 0;
    if (this.dragSamples.length >= 2) {
      const first = this.dragSamples[0];
      const last = this.dragSamples[this.dragSamples.length - 1];
      const dt = last.time - first.time;
      if (dt > 0) vx = (last.x - first.x) / dt;
    }

    const sign = -1;
    const from = Math.round(this.dragBaseTarget);

    if (this.isPhone) {
      if (Math.abs(dx) > 30 || Math.abs(vx) > 0.3) {
        this.moveTo(from + sign * (dx > 0 ? 1 : -1));
      } else {
        this.moveTo(from);
      }
    } else {
      let i = Math.round(this.target + (sign * vx * 160) / this.unit);
      if (i === from && Math.abs(vx) > 0.3) {
        i = from + sign * (vx > 0 ? 1 : -1);
      }
      i = clamp(i, from - 2, from + 2);
      this.moveTo(i);
    }
  }

  private onCaptureClick = (e: MouseEvent): void => {
    if (performance.now() < this.suppressClickUntil) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.zoomed) return;
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    if (this.wheelLock) return;
    this.wheelAcc += e.deltaX;
    if (Math.abs(this.wheelAcc) > 45) {
      if (this.wheelAcc > 0) this.next();
      else this.prev();
      this.wheelAcc = 0;
      this.wheelLock = true;
      this.wheelLockTimer = window.setTimeout(() => {
        this.wheelLock = false;
        this.wheelLockTimer = null;
      }, 520);
    }
  };

  /* =================================================================
     CUSTOM CURSOR
     ================================================================= */

  private bindCursorEvents(): void {
    this.stage.addEventListener('pointermove', (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || !this.cursorEl) return;
      const rect = this.stage.getBoundingClientRect();
      this.cursorTX = e.clientX - rect.left;
      this.cursorTY = e.clientY - rect.top;

      if (!this.cursorEntered) {
        this.cursorEntered = true;
        this.cursorX = this.cursorTX;
        this.cursorY = this.cursorTY;
        this.cursorEl.style.transform = `translate3d(${this.cursorX}px, ${this.cursorY}px, 0)`;
        this.cursorEl.classList.add('is-on');
      }

      const targetEl = e.target as HTMLElement | null;
      const overLink =
        !this.dragging && Boolean(targetEl?.closest('.rw__pin, .rw__hit'));
      const overView =
        !this.dragging && !overLink && Boolean(targetEl?.closest('.rw__zoom'));
      this.cursorEl.classList.toggle('is-link', overLink);
      this.cursorEl.classList.toggle('is-view', overView);

      if (this.cursorRaf === null) {
        this.cursorRaf = requestAnimationFrame(this.cursorTick);
      }
    });

    this.stage.addEventListener('pointerleave', () => {
      this.cursorEntered = false;
      this.cursorEl?.classList.remove('is-on', 'is-link', 'is-view');
    });
  }

  private cursorTick = (): void => {
    this.cursorRaf = null;
    if (!this.cursorEl || !this.cursorEntered) return;
    const factor = this.reduced ? 1 : 0.18;
    this.cursorX += (this.cursorTX - this.cursorX) * factor;
    this.cursorY += (this.cursorTY - this.cursorY) * factor;
    this.cursorEl.style.transform = `translate3d(${this.cursorX.toFixed(1)}px, ${this.cursorY.toFixed(1)}px, 0)`;
    if (
      Math.abs(this.cursorTX - this.cursorX) >= 0.2 ||
      Math.abs(this.cursorTY - this.cursorY) >= 0.2
    ) {
      this.cursorRaf = requestAnimationFrame(this.cursorTick);
    }
  };

  /* =================================================================
     HOT LINKING & PANEL HOVER
     ================================================================= */

  private onPanelEnter = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse') {
      this.panelHover = true;
    }
  };

  private onPanelLeave = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse') {
      this.panelHover = false;
      if (this.playing) this.restartAuto();
    }
  };

  private onPanelOver = (e: PointerEvent): void => {
    if (e.pointerType !== 'mouse') return;
    const card = (e.target as HTMLElement | null)?.closest('[data-rw-card]') as HTMLElement | null;
    if (card && card.dataset.rwCard) {
      this.hot(Number(card.dataset.rwCard), false);
    }
  };

  private onPanelOut = (e: PointerEvent): void => {
    if (e.pointerType !== 'mouse') return;
    const card = (e.target as HTMLElement | null)?.closest('[data-rw-card]') as HTMLElement | null;
    if (!card) return;
    const related = e.relatedTarget as Node | null;
    if (!related || !card.contains(related)) {
      this.clearHot();
    }
  };

  private clearHot(): void {
    this.querySelectorAll('.is-hot').forEach((el) => el.classList.remove('is-hot'));
  }

  private hot(pinNum: number, scroll: boolean): void {
    this.clearHot();
    const scope = this.zoomed && this.lbModel ? this.lbModel : this.heroes[this.index];
    scope?.querySelector(`[data-rw-pin="${pinNum}"]`)?.classList.add('is-hot');
    const panel = this.panels[this.index];
    const card = panel?.querySelector(`[data-rw-card="${pinNum}"]`) as HTMLElement | null;
    if (!card) return;
    card.classList.add('is-hot');
    if (scroll) {
      this.revealCard(card);
    }
  }

  private revealCard(card: HTMLElement): void {
    const list = card.closest('.rw__items') as HTMLElement | null;
    const behavior: ScrollBehavior = this.reduced ? 'auto' : 'smooth';
    if (list && list.scrollWidth > list.clientWidth + 1) {
      const cRect = card.getBoundingClientRect();
      const lRect = list.getBoundingClientRect();
      list.scrollTo({
        left: list.scrollLeft + (cRect.left - lRect.left) - 20,
        behavior,
      });
    } else if (list && list.scrollHeight > list.clientHeight + 1) {
      list.scrollTo({
        top: card.offsetTop - list.offsetTop - 12,
        behavior,
      });
    } else {
      const rect = card.getBoundingClientRect();
      if (rect.top < 0 || rect.bottom > window.innerHeight - 140) {
        window.scrollBy({
          top: rect.top - 0.3 * window.innerHeight,
          behavior,
        });
      }
    }
  }

  /* =================================================================
     KEYBOARD & DELEGATED CLICKS
     ================================================================= */

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') {
      if (this.openSheetCard) {
        const trigger = this.openSheetCard.querySelector('[data-rw-add]') as HTMLButtonElement | null;
        this.dockAllPickers();
        trigger?.focus();
        return;
      }
      if (this.zoomed) {
        this.closePopup();
        return;
      }
    }

    if (e.target === this.stage || (this.stage.contains(e.target as Node) && !this.zoomed)) {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        this.next();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        this.prev();
      }
    }
  };

  private onClick = (e: MouseEvent): void => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    // Engage when interacting inside panel
    if (
      this.panelEl?.contains(target) &&
      target.closest('button, a, input, select, label')
    ) {
      this.engage();
    }

    // 1. pick-close
    if (target.closest('[data-rw-pick-close]')) {
      const trigger = this.openSheetCard?.querySelector('[data-rw-add]') as HTMLButtonElement | null;
      this.dockAllPickers();
      trigger?.focus();
      return;
    }

    // 2. popup close button
    if (target.closest('[data-rw-zoom-close]')) {
      this.closePopup();
      return;
    }

    // 3. click on popup backdrop or stage beside model
    if (
      this.zoomed &&
      this.lbEl &&
      (target === this.lbEl || target === this.lbStage)
    ) {
      this.closePopup();
      return;
    }

    // 4. open popup
    if (target.closest('[data-rw-zoom]')) {
      this.openPopup();
      return;
    }

    // 5. next
    if (target.closest('[data-rw-next]')) {
      this.next();
      return;
    }

    // 6. prev
    if (target.closest('[data-rw-prev]')) {
      this.prev();
      return;
    }

    // 7. tick
    const tickBtn = target.closest('[data-rw-tick]') as HTMLElement | null;
    if (tickBtn && tickBtn.dataset.rwTick !== undefined) {
      this.go(Number(tickBtn.dataset.rwTick));
      return;
    }

    // 8. autoplay toggle
    if (target.closest('[data-rw-auto]')) {
      if (!this.playing) this.engaged = false;
      this.play(!this.playing);
      return;
    }

    // 9. pin
    const pinBtn = target.closest('[data-rw-pin]') as HTMLElement | null;
    if (pinBtn && pinBtn.dataset.rwPin) {
      this.engage();
      this.hot(Number(pinBtn.dataset.rwPin), true);
      return;
    }

    // 10. queue body hit
    const hitBtn = target.closest('[data-rw-go]') as HTMLElement | null;
    if (hitBtn && hitBtn.dataset.rwBody !== undefined) {
      const k = this.bodyRank(Number(hitBtn.dataset.rwBody));
      if (k !== 0 && Math.abs(k) < 6) {
        this.moveTo(Math.round(this.target) + k);
      } else if (k === 0) {
        this.openPopup();
      }
      return;
    }

    // 11. size confirm
    const confirmBtn = target.closest('[data-rw-confirm]') as HTMLElement | null;
    if (confirmBtn) {
      const card = this.findCardForPicker(confirmBtn);
      if (card) void this.confirmCard(card);
      return;
    }

    // 12. plus button
    const addBtn = target.closest('[data-rw-add]') as HTMLElement | null;
    if (addBtn) {
      const card = addBtn.closest('.rw__item') as HTMLElement | null;
      if (card) this.togglePicker(card);
      return;
    }

    // 13. add full look
    const allBtn = target.closest('[data-rw-all]') as HTMLElement | null;
    if (allBtn) {
      const panel = allBtn.closest('[data-rw-panel]') as HTMLElement | null;
      if (panel) void this.addFullLook(panel, allBtn as HTMLButtonElement);
    }
  };

  private onChange = (e: Event): void => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    if (target.matches('[data-rw-option]')) {
      this.engage();
      const picker = target.closest('[data-rw-picker]') as HTMLElement | null;
      const card = this.findCardForPicker(target);
      if (card && picker) {
        this.syncPickerState(card, picker, false);
      }
    }
  };

  /* =================================================================
     PICKERS & MOBILE SHEET PORTAL
     ================================================================= */

  private findCardForPicker(el: HTMLElement): HTMLElement | null {
    const direct = el.closest('.rw__item') as HTMLElement | null;
    if (direct) return direct;
    const picker = el.closest('[data-rw-picker]') as HTMLElement | null;
    if (picker) return this.pickerHomes.get(picker) ?? null;
    return this.openSheetCard;
  }

  private getPickerForCard(card: HTMLElement): HTMLElement | null {
    const inside = card.querySelector('[data-rw-picker]') as HTMLElement | null;
    if (inside) return inside;
    if (this.openSheetCard === card && this.sheetHost) {
      return this.sheetHost.querySelector('[data-rw-picker]') as HTMLElement | null;
    }
    return null;
  }

  private syncPickerState(
    card: HTMLElement,
    picker: HTMLElement,
    isInitial: boolean
  ): void {
    const jsonEl = picker.querySelector('script[data-rw-variants]');
    let variants: VariantRecord[] = [];
    try {
      variants = JSON.parse(jsonEl?.textContent || '[]');
    } catch {
      variants = [];
    }

    const checked = picker.querySelector('input[data-rw-option="0"]:checked') as HTMLInputElement | null;
    const val = checked?.value ?? '';
    const matched = variants.find((v) => v.o[0] === val);

    picker.querySelectorAll('.rw__pill').forEach((pill) => {
      const input = pill.querySelector('input[data-rw-option="0"]') as HTMLInputElement | null;
      if (!input) return;
      const available = variants.some((v) => v.a && v.o[0] === input.value);
      pill.classList.toggle('is-unavailable', !available);
    });

    const confirmBtn = picker.querySelector('[data-rw-confirm]') as HTMLButtonElement | null;
    const confirmLabel = picker.querySelector('[data-rw-confirm-label]') as HTMLElement | null;
    if (matched && matched.a) {
      card.dataset.selected = String(matched.id);
      if (confirmBtn) confirmBtn.disabled = false;
      if (confirmLabel) confirmLabel.textContent = confirmLabel.dataset.add || 'Add to bag';
    } else {
      delete card.dataset.selected;
      if (confirmBtn) confirmBtn.disabled = true;
      if (confirmLabel) confirmLabel.textContent = this.msgSoldout;
    }

    if (!isInitial) {
      card.dataset.touched = '1';
    }
  }

  private togglePicker(card: HTMLElement): void {
    if (card.classList.contains('is-added') || card.classList.contains('is-loading')) return;
    const picker = this.getPickerForCard(card);
    if (!picker) return;
    const isOpen = card.classList.contains('is-picking');
    if (isOpen) {
      this.closePicker(card);
    } else {
      this.openPicker(card);
    }
  }

  private openPicker(card: HTMLElement): void {
    if (card.classList.contains('is-added')) return;
    const picker = this.getPickerForCard(card);
    if (!picker) return;
    const addBtn = card.querySelector('[data-rw-add]') as HTMLButtonElement | null;

    if (this.isPhone) {
      this.dockAllPickers();
      this.ensureSheetHost();
      if (!this.sheetHost) return;
      this.copySheetTokens(this.sheetHost);
      picker.hidden = false;
      this.sheetHost.appendChild(picker);
      this.openSheetCard = card;
      this.classList.add('rw--picking');
      requestAnimationFrame(() => {
        this.sheetHost?.classList.add('is-open');
      });
    } else {
      picker.hidden = false;
      this.revealCard(card);
    }

    card.classList.add('is-picking');
    addBtn?.setAttribute('aria-expanded', 'true');
    const checked = picker.querySelector('input[data-rw-option="0"]:checked') as HTMLInputElement | null;
    checked?.focus({ preventScroll: true });
  }

  private closePicker(card: HTMLElement): void {
    const picker = this.getPickerForCard(card);
    const addBtn = card.querySelector('[data-rw-add]') as HTMLButtonElement | null;
    if (picker) {
      picker.hidden = true;
      const home = this.pickerHomes.get(picker);
      if (home && picker.parentElement !== home) {
        home.appendChild(picker);
      }
    }
    card.classList.remove('is-picking');
    if (!card.classList.contains('is-added')) {
      addBtn?.setAttribute('aria-expanded', 'false');
    }
    if (this.openSheetCard === card) {
      this.openSheetCard = null;
      this.sheetHost?.classList.remove('is-open');
      this.classList.remove('rw--picking');
    }
  }

  private dockAllPickers(): void {
    if (this.sheetHost) {
      this.sheetHost.querySelectorAll('[data-rw-picker]').forEach((p) => {
        const picker = p as HTMLElement;
        picker.hidden = true;
        const home = this.pickerHomes.get(picker);
        if (home) {
          home.appendChild(picker);
          home.classList.remove('is-picking');
          if (!home.classList.contains('is-added')) {
            home.querySelector('[data-rw-add]')?.setAttribute('aria-expanded', 'false');
          }
        }
      });
      this.sheetHost.classList.remove('is-open');
    }
    this.openSheetCard = null;
    this.classList.remove('rw--picking');
  }

  private ensureSheetHost(): void {
    if (this.sheetHost) return;
    const host = document.createElement('div');
    host.className = 'rw-sheet-host';

    const scrim = document.createElement('button');
    scrim.type = 'button';
    scrim.className = 'rw__pick-scrim';
    scrim.setAttribute('data-rw-pick-close', '');
    scrim.tabIndex = -1;
    scrim.setAttribute('aria-hidden', 'true');
    host.appendChild(scrim);

    host.addEventListener('click', this.onClick);
    host.addEventListener('change', this.onChange);
    host.addEventListener('keydown', this.onKeyDown);

    document.body.appendChild(host);
    this.sheetHost = host;
  }

  private copySheetTokens(host: HTMLElement): void {
    const cs = window.getComputedStyle(this);
    for (const v of SHEET_CSS_VARS) {
      host.style.setProperty(v, cs.getPropertyValue(v));
    }
    host.style.fontFamily = cs.fontFamily;
    host.style.color = cs.color;
  }

  /* =================================================================
     BAG ADD & BUNDLE LOGIC
     ================================================================= */

  private async confirmCard(card: HTMLElement): Promise<void> {
    if (card.classList.contains('is-added') || card.classList.contains('is-loading')) return;
    const picker = this.getPickerForCard(card);
    if (picker) {
      this.syncPickerState(card, picker, false);
    }
    const id = Number(card.dataset.selected);
    const panel = card.closest('[data-rw-panel]') as HTMLElement | null;
    const msgEl = panel?.querySelector('[data-rw-msg]') as HTMLElement | null;

    if (!Number.isSafeInteger(id) || !this.bag) {
      if (msgEl) msgEl.textContent = this.msgError;
      return;
    }

    card.classList.add('is-loading');
    try {
      await this.bag.add([{ id, quantity: 1 }]);
      this.markCardAdded(card);
      if (panel) this.checkPanelComplete(panel);
      if (this.isPhone && !this.reduced && 'vibrate' in navigator) {
        try {
          navigator.vibrate(12);
        } catch {
          // ignore
        }
      }
    } catch {
      if (msgEl) msgEl.textContent = this.msgError;
    } finally {
      card.classList.remove('is-loading');
    }
  }

  private markCardAdded(card: HTMLElement): void {
    this.closePicker(card);
    card.classList.add('is-added');
    const addBtn = card.querySelector('[data-rw-add]') as HTMLButtonElement | null;
    if (addBtn) {
      const label = addBtn.dataset.addedLabel || 'Added to bag';
      addBtn.setAttribute('aria-label', label);
      addBtn.removeAttribute('aria-expanded');
    }
  }

  private checkPanelComplete(panel: HTMLElement): void {
    const cards = Array.from(panel.querySelectorAll('.rw__item')) as HTMLElement[];
    if (cards.length >= 2 && cards.every((c) => c.classList.contains('is-added'))) {
      panel.classList.add('is-complete');
      const msgEl = panel.querySelector('[data-rw-msg]') as HTMLElement | null;
      if (msgEl) msgEl.textContent = '';
    }
  }

  private async addFullLook(panel: HTMLElement, ctaBtn: HTMLButtonElement): Promise<void> {
    if (panel.classList.contains('is-complete') || ctaBtn.classList.contains('is-loading')) return;
    const msgEl = panel.querySelector('[data-rw-msg]') as HTMLElement | null;
    if (msgEl) msgEl.textContent = '';

    const cards = (Array.from(panel.querySelectorAll('.rw__item')) as HTMLElement[]).filter(
      (c) => !c.classList.contains('is-added')
    );

    const ready: HTMLElement[] = [];
    const pending: HTMLElement[] = [];
    for (const c of cards) {
      const hasDirect = Boolean(c.dataset.variantId);
      const isTouchedReady = c.dataset.touched === '1' && Boolean(c.dataset.selected);
      if (hasDirect || isTouchedReady) {
        ready.push(c);
      } else {
        pending.push(c);
      }
    }

    if (ready.length > 0 && this.bag) {
      ctaBtn.classList.add('is-loading');
      ready.forEach((c) => c.classList.add('is-loading'));
      try {
        const items = ready.map((c) => ({
          id: Number(c.dataset.variantId || c.dataset.selected),
          quantity: 1,
        }));
        await this.bag.add(items);
        ready.forEach((c) => this.markCardAdded(c));
        this.checkPanelComplete(panel);
      } catch {
        if (msgEl) msgEl.textContent = this.msgError;
      } finally {
        ready.forEach((c) => c.classList.remove('is-loading'));
        ctaBtn.classList.remove('is-loading');
      }
    }

    if (pending.length > 0) {
      if (this.isPhone) {
        this.openPicker(pending[0]);
      } else {
        pending.forEach((c) => {
          if (!c.classList.contains('is-picking')) this.openPicker(c);
        });
      }
      this.revealCard(pending[0]);
      const names = pending.map((c) => c.dataset.title || '').filter(Boolean).join(', ');
      if (msgEl) {
        msgEl.textContent = this.msgChoose.replace('[items]', names);
      }
    }
  }

  /* =================================================================
     "VIEW LOOK" POPUP LIGHTBOX (FLIP)
     ================================================================= */

  private openPopup(): void {
    if (this.zoomed || !this.lbEl || !this.lbStage) return;
    const hero = this.heroes[this.index];
    if (!hero) return;
    const heroFig = hero.querySelector('.rw__figure') as HTMLElement | null;
    const heroShadow = hero.querySelector('.rw__shadow') as HTMLElement | null;
    if (!heroFig) return;

    this.engage();
    this.clearHot();

    if (this.lbTimer !== null) {
      window.clearTimeout(this.lbTimer);
      this.lbTimer = null;
    }

    const a = heroFig.getBoundingClientRect();

    this.lbStage.textContent = '';
    const wrapper = document.createElement('div');
    wrapper.className = 'rw__lb-model';

    if (heroShadow) {
      wrapper.appendChild(heroShadow.cloneNode(true));
    }

    const figClone = heroFig.cloneNode(true) as HTMLElement;
    figClone.querySelector('[data-rw-zoom]')?.remove();
    figClone.querySelectorAll('[data-rw-pin]').forEach((pin) => {
      (pin as HTMLButtonElement).tabIndex = 0;
    });
    figClone.querySelectorAll('img').forEach((img) => {
      const im = img as HTMLImageElement;
      im.loading = 'eager';
      this.decodeImage(im);
    });

    const foot = hero.style.getPropertyValue('--rw-foot');
    if (foot) wrapper.style.setProperty('--rw-foot', foot);

    wrapper.appendChild(figClone);
    this.lbStage.appendChild(wrapper);
    this.lbModel = wrapper;

    const sRect = this.lbStage.getBoundingClientRect();
    const h = Math.max(160, Math.min(sRect.height, sRect.width / 0.5625));
    wrapper.style.setProperty('--rw-model-h', `${Math.round(h)}px`);
    const sizesVal = `${Math.round(h * 0.5625)}px`;
    figClone.querySelectorAll('img').forEach((img) => {
      img.setAttribute('sizes', sizesVal);
    });

    const word = this.lbEl.dataset.word || 'Look';
    if (this.lbKicker) {
      this.lbKicker.textContent = `${word} ${String(this.index + 1).padStart(2, '0')}`;
    }
    if (this.lbName) {
      this.lbName.textContent = hero.dataset.name || '';
    }

    this.zoomed = true;
    this.classList.add('rw--zoom');
    this.lbEl.setAttribute('aria-hidden', 'false');

    if (!this.reduced) {
      const b = figClone.getBoundingClientRect();
      if (b.height > 0) {
        const dx = a.left - b.left;
        const dy = a.bottom - b.bottom;
        const s = a.height / b.height;
        wrapper.style.transition = 'none';
        wrapper.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${s})`;
        void wrapper.offsetWidth;
        wrapper.style.transition = '';
        wrapper.style.transform = '';
      }
    }

    this.lbClose?.focus({ preventScroll: true });
  }

  private closePopup(): void {
    if (!this.zoomed || !this.lbEl) return;
    const focusWasInside = this.lbEl.contains(document.activeElement);

    if (!this.reduced && this.lbModel) {
      const heroFig = this.heroes[this.index]?.querySelector('.rw__figure') as HTMLElement | null;
      const figClone = this.lbModel.querySelector('.rw__figure') as HTMLElement | null;
      if (heroFig && figClone) {
        const a = heroFig.getBoundingClientRect();
        const b = figClone.getBoundingClientRect();
        if (b.height > 0) {
          this.lbModel.style.transform = `translate3d(${a.left - b.left}px, ${a.bottom - b.bottom}px, 0) scale(${a.height / b.height})`;
        }
      }
    }

    this.zoomed = false;
    this.classList.remove('rw--zoom');
    this.lbEl.setAttribute('aria-hidden', 'true');
    this.clearHot();

    if (focusWasInside) {
      this.stage.focus({ preventScroll: true });
    }

    if (this.lbTimer !== null) window.clearTimeout(this.lbTimer);
    this.lbTimer = window.setTimeout(
      () => {
        if (this.lbStage) this.lbStage.textContent = '';
        this.lbModel = null;
        this.lbTimer = null;
      },
      this.reduced ? 0 : 950
    );
  }
}

export function defineRunwayElement(bag: StylingBagController): void {
  if (!customElements.get('runway-section')) {
    customElements.define('runway-section', RunwaySection);
  }
  document.querySelectorAll('runway-section').forEach((el) => {
    (el as RunwaySection).setBagController(bag);
  });
}
