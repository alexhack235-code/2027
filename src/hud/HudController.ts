import './hud.css';
import { CURATED_TIMEZONES, type CountdownSnapshot } from '../countdown/CountdownEngine.ts';
import type {
  AtmosphereTheme,
  SpatialPersona,
  UserProfile,
} from '../personalization/UserProfileStore.ts';
import type { HandForceState } from '../vision/GestureClassifier.ts';
import type { HandConstellationCanvas } from '../vision/HandConstellationCanvas.ts';

export interface HudCallbacks {
  onToggleCamera: () => void;
  onToggleGyro: () => void;
  onToggleAudio: () => void;
  onTogglePause: () => void;
  onTogglePreview: () => void;
  onChangeTimeZone: (zone: string) => void;
  onSaveProfile: (update: {
    callsign: string;
    intention2027: string;
    theme: AtmosphereTheme;
    personaOverride: SpatialPersona | null;
  }) => void;
  onForgetProfile: () => void;
}

const GESTURE_TELEMETRY_LABELS: Record<HandForceState['gesture'], string> = {
  NONE: 'AMBIENT SYNC',
  OPEN_PALM: 'FIELD REPEL',
  INDEX_TRACE: 'KINETIC TRACE',
  PINCH_CONVERGE: 'HARMONIC CONVERGE',
  FIST_CONVERGE: 'HARMONIC CONVERGE',
  TWO_HAND_SPREAD: 'SPATIAL SCALE',
};

function setDualLabelButton(
  button: HTMLButtonElement,
  desktopText: string,
  mobileText: string,
): void {
  let d = button.querySelector<HTMLSpanElement>('.label-desktop');
  let m = button.querySelector<HTMLSpanElement>('.label-mobile');
  if (!d || !m) {
    button.textContent = '';
    d = document.createElement('span');
    d.className = 'label-desktop';
    m = document.createElement('span');
    m.className = 'label-mobile';
    button.append(d, m);
  }
  d.textContent = desktopText;
  m.textContent = mobileText;
}

/**
 * Aerospace-grade minimal HUD controller using safe DOM APIs and native <dialog>.
 * Keeps desktop and Android mobile layouts strictly single-line with zero text wrapping.
 */
export class HudController {
  private readonly root: HTMLElement;
  private readonly callbacks: HudCallbacks;
  private readonly shell: HTMLElement;
  private readonly statusDot: HTMLElement;
  private readonly statusText: HTMLElement;
  private readonly profilePillBtn: HTMLButtonElement;
  private readonly timeReadout: HTMLTimeElement;
  private readonly tzBtn: HTMLButtonElement;
  private readonly tzBtnLabel: HTMLSpanElement;
  private readonly tzMenu: HTMLDivElement;
  private readonly tzOptionBtns = new Map<string, HTMLButtonElement>();
  private readonly pauseBtn: HTMLButtonElement;
  private readonly hideBtn: HTMLButtonElement;

  private readonly cameraBtn: HTMLButtonElement;
  private readonly gyroBtn: HTMLButtonElement;
  private readonly telemetryPill: HTMLElement;
  private readonly audioBtn: HTMLButtonElement;
  private readonly previewBtn: HTMLButtonElement;
  private readonly intentionBanner: HTMLElement;
  private readonly constellationCanvas: HandConstellationCanvas;

  private readonly dialog: HTMLDialogElement;
  private readonly callsignInput: HTMLInputElement;
  private readonly intentionInput: HTMLInputElement;
  private readonly themeSelect: HTMLSelectElement;
  private readonly personaSelect: HTMLSelectElement;
  private readonly affinityValues: Record<'repel' | 'converge' | 'trace' | 'twoHand', HTMLElement>;
  private readonly affinityFills: Record<'repel' | 'converge' | 'trace' | 'twoHand', HTMLElement>;

  private noticeEl: HTMLElement | null = null;
  private noticeTimer: number | null = null;
  private idleTimer: number | null = null;
  private hudHidden = false;
  private idleHidden = false;
  private lastTimeText = '';
  private readonly idleTimeoutMs = 5000;

  constructor(
    root: HTMLElement,
    constellationCanvas: HandConstellationCanvas,
    initialZone: string,
    gyroSupported: boolean,
    callbacks: HudCallbacks,
  ) {
    this.root = root;
    this.constellationCanvas = constellationCanvas;
    this.callbacks = callbacks;

    this.shell = document.createElement('div');
    this.shell.className = 'hud-shell';

    // --- TOP BAR ---
    const topBar = document.createElement('header');
    topBar.className = 'hud-top';

    const topLeft = document.createElement('div');
    topLeft.className = 'hud-top-left';

    const brandPill = document.createElement('div');
    brandPill.className = 'hud-pill';
    this.statusDot = document.createElement('span');
    this.statusDot.className = 'status-dot is-pulsing';
    const brandLabel = document.createElement('span');
    brandLabel.className = 'hud-brand';
    const brandDesktop = document.createElement('span');
    brandDesktop.className = 'label-desktop';
    brandDesktop.textContent = 'CHRONOS // 2027';
    const brandMobile = document.createElement('span');
    brandMobile.className = 'label-mobile';
    brandMobile.textContent = '2027';
    brandLabel.append(brandDesktop, brandMobile);

    this.statusText = document.createElement('span');
    this.statusText.className = 'hud-time-readout';
    this.statusText.textContent = 'LIVE';
    brandPill.append(this.statusDot, brandLabel, this.statusText);

    this.profilePillBtn = document.createElement('button');
    this.profilePillBtn.type = 'button';
    this.profilePillBtn.className = 'hud-pill hud-profile-pill hud-interactive';
    this.profilePillBtn.textContent = 'PERSONALIZE';

    const timePill = document.createElement('div');
    timePill.className = 'hud-pill hud-time-pill';
    this.timeReadout = document.createElement('time');
    this.timeReadout.className = 'hud-time-readout';
    this.timeReadout.setAttribute('aria-live', 'off');
    this.timeReadout.textContent = '--:--:--:--';
    timePill.appendChild(this.timeReadout);

    topLeft.append(brandPill, this.profilePillBtn, timePill);

    const topRight = document.createElement('div');
    topRight.className = 'hud-top-right';

    const tzWrap = document.createElement('div');
    tzWrap.className = 'hud-tz-wrap';

    this.tzBtn = document.createElement('button');
    this.tzBtn.type = 'button';
    this.tzBtn.className = 'hud-pill hud-tz-btn hud-interactive';
    this.tzBtn.setAttribute('aria-label', 'Countdown time zone');
    this.tzBtn.setAttribute('aria-haspopup', 'listbox');
    this.tzBtn.setAttribute('aria-expanded', 'false');

    this.tzBtnLabel = document.createElement('span');
    this.tzBtnLabel.textContent = 'Local Time';

    const chevronSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    chevronSvg.setAttribute('class', 'hud-tz-chevron');
    chevronSvg.setAttribute('viewBox', '0 0 10 6');
    chevronSvg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M1 1l4 4 4-4');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.5');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    chevronSvg.appendChild(path);
    this.tzBtn.append(this.tzBtnLabel, chevronSvg);

    this.tzMenu = document.createElement('div');
    this.tzMenu.className = 'hud-tz-menu hud-interactive';
    this.tzMenu.setAttribute('role', 'listbox');
    for (const tz of CURATED_TIMEZONES) {
      const optBtn = document.createElement('button');
      optBtn.type = 'button';
      optBtn.className = 'hud-tz-option';
      optBtn.setAttribute('role', 'option');
      optBtn.textContent = tz.label;
      optBtn.addEventListener('click', () => {
        this.selectTimeZoneValue(tz.id);
        this.closeTzMenu();
        this.callbacks.onChangeTimeZone(tz.id);
      });
      this.tzOptionBtns.set(tz.id, optBtn);
      this.tzMenu.appendChild(optBtn);
    }

    tzWrap.append(this.tzBtn, this.tzMenu);
    this.selectTimeZoneValue(initialZone);

    this.pauseBtn = document.createElement('button');
    this.pauseBtn.type = 'button';
    this.pauseBtn.className = 'hud-pill hud-interactive';
    this.pauseBtn.textContent = 'Pause';

    this.hideBtn = document.createElement('button');
    this.hideBtn.type = 'button';
    this.hideBtn.className = 'hud-pill hud-interactive';
    setDualLabelButton(this.hideBtn, 'Hide HUD (H)', 'Hide');

    topRight.append(tzWrap, this.pauseBtn, this.hideBtn);
    topBar.append(topLeft, topRight);

    // --- BOTTOM BAR ---
    const bottomBar = document.createElement('footer');
    bottomBar.className = 'hud-bottom';

    const bottomLeft = document.createElement('div');
    bottomLeft.className = 'hud-bottom-left';
    bottomLeft.appendChild(this.constellationCanvas.element);

    const dock = document.createElement('div');
    dock.className = 'hud-dock hud-interactive';

    this.cameraBtn = document.createElement('button');
    this.cameraBtn.type = 'button';
    this.cameraBtn.className = 'dock-btn is-primary';
    this.cameraBtn.title = '100% on-device MediaPipe vision — no video leaves your browser';
    setDualLabelButton(this.cameraBtn, 'Enable Hand Tracking', 'Hand');

    this.gyroBtn = document.createElement('button');
    this.gyroBtn.type = 'button';
    this.gyroBtn.className = 'dock-btn';
    this.gyroBtn.title = 'Control particles and Robot Companion by tilting your device';
    this.gyroBtn.hidden = !gyroSupported;
    setDualLabelButton(this.gyroBtn, 'Gyro: Off', 'Gyro');

    this.telemetryPill = document.createElement('div');
    this.telemetryPill.className = 'dock-telemetry';
    this.telemetryPill.textContent = 'POINTER MODE';

    this.audioBtn = document.createElement('button');
    this.audioBtn.type = 'button';
    this.audioBtn.className = 'dock-btn';
    setDualLabelButton(this.audioBtn, 'Sound: Off', 'Sound');

    this.previewBtn = document.createElement('button');
    this.previewBtn.type = 'button';
    this.previewBtn.className = 'dock-btn is-gold';
    setDualLabelButton(this.previewBtn, '60s Finale', '60s');

    dock.append(this.cameraBtn, this.gyroBtn, this.telemetryPill, this.audioBtn, this.previewBtn);

    const bottomRight = document.createElement('div');
    bottomRight.className = 'hud-bottom-right';
    const hint = document.createElement('div');
    hint.className = 'hud-hint';
    hint.textContent = 'Open palm: scatter · Hold: converge · H: hide';
    bottomRight.appendChild(hint);

    bottomBar.append(bottomLeft, dock, bottomRight);
    this.shell.append(topBar, bottomBar);

    this.intentionBanner = document.createElement('div');
    this.intentionBanner.className = 'hud-intention-banner';

    // --- PROFILE & ADAPTIVE AI DIALOG ---
    const {
      dialog,
      callsignInput,
      intentionInput,
      themeSelect,
      personaSelect,
      affinityValues,
      affinityFills,
    } = this.buildProfileDialog();
    this.dialog = dialog;
    this.callsignInput = callsignInput;
    this.intentionInput = intentionInput;
    this.themeSelect = themeSelect;
    this.personaSelect = personaSelect;
    this.affinityValues = affinityValues;
    this.affinityFills = affinityFills;

    this.root.append(this.shell, this.intentionBanner, this.dialog);
    this.bindEvents();
    this.resetIdleTimer();
  }

  private buildProfileDialog() {
    const dialog = document.createElement('dialog');
    dialog.className = 'profile-dialog hud-interactive';

    const header = document.createElement('div');
    header.className = 'profile-header';
    const title = document.createElement('h2');
    title.className = 'profile-title';
    title.textContent = 'Adaptive Spatial Profile';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'profile-btn';
    closeBtn.textContent = 'Close';
    closeBtn.addEventListener('click', () => dialog.close());
    header.append(title, closeBtn);

    const subtitle = document.createElement('p');
    subtitle.className = 'profile-subtitle';
    subtitle.textContent =
      'Stored 100% locally in your browser. Learns your favorite gestures over time to calibrate particle physics when you return.';

    const form = document.createElement('form');
    form.method = 'dialog';

    const f1 = document.createElement('div');
    f1.className = 'profile-field';
    const l1 = document.createElement('label');
    l1.className = 'profile-label';
    l1.htmlFor = 'chronos-callsign';
    l1.textContent = 'Callsign / Name (Optional)';
    const callsignInput = document.createElement('input');
    callsignInput.id = 'chronos-callsign';
    callsignInput.className = 'profile-input';
    callsignInput.maxLength = 24;
    callsignInput.placeholder = 'e.g. Alex';
    f1.append(l1, callsignInput);

    const f2 = document.createElement('div');
    f2.className = 'profile-field';
    const l2 = document.createElement('label');
    l2.className = 'profile-label';
    l2.htmlFor = 'chronos-intention';
    l2.textContent = '2027 Intention / Focus (Shown at Ignition)';
    const intentionInput = document.createElement('input');
    intentionInput.id = 'chronos-intention';
    intentionInput.className = 'profile-input';
    intentionInput.maxLength = 80;
    intentionInput.placeholder = 'e.g. Ship bold ideas';
    f2.append(l2, intentionInput);

    const f3 = document.createElement('div');
    f3.className = 'profile-field';
    const l3 = document.createElement('label');
    l3.className = 'profile-label';
    l3.htmlFor = 'chronos-theme';
    l3.textContent = 'Atmosphere Theme';
    const themeSelect = document.createElement('select');
    themeSelect.id = 'chronos-theme';
    themeSelect.className = 'profile-select';
    for (const [val, text] of [
      ['CYAN_OBSIDIAN', 'Cyan Obsidian (Observatory)'],
      ['CHAMPAGNE_GOLD', 'Champagne Gold (Solar)'],
      ['DEEP_COBALT', 'Deep Cobalt (Orbit)'],
    ] as const) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = text;
      themeSelect.appendChild(opt);
    }
    f3.append(l3, themeSelect);

    const f4 = document.createElement('div');
    f4.className = 'profile-field';
    const l4 = document.createElement('label');
    l4.className = 'profile-label';
    l4.htmlFor = 'chronos-persona';
    l4.textContent = 'Physics Calibration';
    const personaSelect = document.createElement('select');
    personaSelect.id = 'chronos-persona';
    personaSelect.className = 'profile-select';
    for (const [val, text] of [
      ['AUTO', 'Auto (Learned by Mini-AI)'],
      ['HARMONIC_CRYSTAL', 'Harmonic Crystal (Crisp Lock-In)'],
      ['FLUID_VORTEX', 'Fluid Vortex (High Swirl)'],
      ['KINETIC_RIBBON', 'Kinetic Ribbon (Comet Wake)'],
      ['BALANCED_OBSERVATORY', 'Balanced Observatory'],
    ] as const) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = text;
      personaSelect.appendChild(opt);
    }
    f4.append(l4, personaSelect);

    const affLabel = document.createElement('div');
    affLabel.className = 'profile-label';
    affLabel.style.marginBottom = '6px';
    affLabel.textContent = 'Learned Gesture Affinity';

    const affGrid = document.createElement('div');
    affGrid.className = 'affinity-grid';

    const affinityValues = {} as Record<'repel' | 'converge' | 'trace' | 'twoHand', HTMLElement>;
    const affinityFills = {} as Record<'repel' | 'converge' | 'trace' | 'twoHand', HTMLElement>;

    for (const [key, label] of [
      ['converge', 'CONVERGE'],
      ['repel', 'REPEL'],
      ['trace', 'TRACE'],
      ['twoHand', 'TWO-HAND'],
    ] as const) {
      const item = document.createElement('div');
      item.className = 'affinity-item';
      const row = document.createElement('div');
      row.className = 'affinity-row';
      const nameSpan = document.createElement('span');
      nameSpan.textContent = label;
      const valSpan = document.createElement('span');
      valSpan.textContent = '25%';
      row.append(nameSpan, valSpan);

      const track = document.createElement('div');
      track.className = 'affinity-track';
      const fill = document.createElement('div');
      fill.className = 'affinity-fill';
      fill.style.width = '25%';
      track.appendChild(fill);

      item.append(row, track);
      affGrid.appendChild(item);
      affinityValues[key] = valSpan;
      affinityFills[key] = fill;
    }

    const actions = document.createElement('div');
    actions.className = 'profile-actions';
    const forgetBtn = document.createElement('button');
    forgetBtn.type = 'button';
    forgetBtn.className = 'profile-btn is-danger';
    forgetBtn.textContent = 'Forget My Profile';
    forgetBtn.addEventListener('click', () => {
      this.callbacks.onForgetProfile();
      dialog.close();
      this.showNotice('Local profile erased.', true);
    });

    const saveBtn = document.createElement('button');
    saveBtn.type = 'submit';
    saveBtn.className = 'profile-btn is-primary';
    saveBtn.textContent = 'Save Calibration';
    actions.append(forgetBtn, saveBtn);

    form.addEventListener('submit', () => {
      const overrideVal = personaSelect.value;
      this.callbacks.onSaveProfile({
        callsign: callsignInput.value,
        intention2027: intentionInput.value,
        theme: themeSelect.value as AtmosphereTheme,
        personaOverride: overrideVal === 'AUTO' ? null : (overrideVal as SpatialPersona),
      });
    });

    form.append(f1, f2, f3, f4, affLabel, affGrid, actions);
    dialog.append(header, subtitle, form);

    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) {
        dialog.close();
      }
    });

    return {
      dialog,
      callsignInput,
      intentionInput,
      themeSelect,
      personaSelect,
      affinityValues,
      affinityFills,
    };
  }

  private bindEvents(): void {
    this.cameraBtn.addEventListener('click', () => this.callbacks.onToggleCamera());
    this.gyroBtn.addEventListener('click', () => this.callbacks.onToggleGyro());
    this.audioBtn.addEventListener('click', () => this.callbacks.onToggleAudio());
    this.pauseBtn.addEventListener('click', () => this.callbacks.onTogglePause());
    this.previewBtn.addEventListener('click', () => this.callbacks.onTogglePreview());
    this.hideBtn.addEventListener('click', () => this.toggleHudVisibility());

    this.tzBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = this.tzMenu.classList.toggle('is-open');
      this.tzBtn.setAttribute('aria-expanded', String(open));
    });

    document.addEventListener('click', this.onDocClick);

    this.profilePillBtn.addEventListener('click', () => {
      if (!this.dialog.open) {
        this.dialog.showModal();
      }
    });

    this.dialog.addEventListener('close', () => this.resetIdleTimer());

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('pointermove', this.onUserActivity, { passive: true });
    window.addEventListener('pointerdown', this.onUserActivity, { passive: true });
    window.addEventListener('touchstart', this.onUserActivity, { passive: true });
  }

  private onUserActivity = (): void => {
    this.resetIdleTimer();
  };

  private resetIdleTimer(): void {
    if (this.idleHidden) {
      this.idleHidden = false;
      this.shell.classList.remove('is-idle-hidden');
    }
    if (this.idleTimer !== null) {
      window.clearTimeout(this.idleTimer);
    }
    this.idleTimer = window.setTimeout(() => {
      if (!this.hudHidden && !this.dialog.open && !this.tzMenu.classList.contains('is-open')) {
        this.idleHidden = true;
        this.shell.classList.add('is-idle-hidden');
      }
    }, this.idleTimeoutMs);
  }

  private onDocClick = (event: MouseEvent): void => {
    if (!this.tzMenu.classList.contains('is-open')) return;
    const target = event.target as Node | null;
    if (target && !this.tzMenu.contains(target) && !this.tzBtn.contains(target)) {
      this.closeTzMenu();
    }
  };

  private closeTzMenu(): void {
    this.tzMenu.classList.remove('is-open');
    this.tzBtn.setAttribute('aria-expanded', 'false');
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    this.resetIdleTimer();
    if (event.code === 'Escape' && this.tzMenu.classList.contains('is-open')) {
      this.closeTzMenu();
      return;
    }
    const activeTag = document.activeElement?.tagName;
    if (
      this.dialog.open ||
      activeTag === 'INPUT' ||
      activeTag === 'TEXTAREA' ||
      activeTag === 'SELECT'
    ) {
      return;
    }

    if (event.code === 'KeyH') {
      event.preventDefault();
      this.toggleHudVisibility();
    } else if (event.code === 'Space') {
      event.preventDefault();
      this.callbacks.onTogglePause();
    } else if (event.code === 'KeyC') {
      event.preventDefault();
      this.callbacks.onToggleCamera();
    } else if (event.code === 'KeyG') {
      event.preventDefault();
      this.callbacks.onToggleGyro();
    } else if (event.code === 'KeyM') {
      event.preventDefault();
      this.callbacks.onToggleAudio();
    }
  };

  toggleHudVisibility(): void {
    this.hudHidden = !this.hudHidden;
    this.shell.classList.toggle('is-hidden', this.hudHidden);
    if (this.hudHidden) {
      this.showNotice('HUD hidden · Tap or press H', true);
    } else {
      this.resetIdleTimer();
    }
  }

  selectTimeZoneValue(zone: string): void {
    const match = CURATED_TIMEZONES.find((t) => t.id === zone) ?? CURATED_TIMEZONES[0];
    this.tzBtnLabel.textContent = match.label;
    for (const [id, btn] of this.tzOptionBtns.entries()) {
      const selected = id === match.id;
      btn.classList.toggle('is-selected', selected);
      btn.setAttribute('aria-selected', String(selected));
    }
  }

  updateCountdown(snapshot: CountdownSnapshot, ignitionRunning: boolean, gyroActive = false): void {
    if (snapshot.formattedDigits !== this.lastTimeText) {
      this.lastTimeText = snapshot.formattedDigits;
      this.timeReadout.textContent = snapshot.formattedDigits;
      this.timeReadout.setAttribute('datetime', snapshot.isoDuration);
    }

    if (snapshot.isSimulating || ignitionRunning) {
      this.statusText.textContent = ignitionRunning ? 'AGI ERA' : 'PREVIEW';
      this.statusDot.classList.add('is-gold');
      setDualLabelButton(this.previewBtn, 'Return to Live', 'Live');
    } else {
      this.statusText.textContent = gyroActive ? 'GYRO' : 'LIVE';
      this.statusDot.classList.remove('is-gold');
      setDualLabelButton(this.previewBtn, '60s Finale', '60s');
    }
  }

  updateProfileUI(profile: UserProfile, greetingLine: string): void {
    const shortLabel = profile.callsign
      ? profile.callsign.toUpperCase()
      : 'AI PROFILE';
    setDualLabelButton(this.profilePillBtn, greetingLine, shortLabel);

    if (!this.dialog.open) {
      this.callsignInput.value = profile.callsign;
      this.intentionInput.value = profile.intention2027;
      this.themeSelect.value = profile.preferredTheme;
      this.personaSelect.value = profile.manualPersonaOverride ?? 'AUTO';
    }

    const keys = ['repel', 'converge', 'trace', 'twoHand'] as const;
    for (const k of keys) {
      const pct = Math.round(profile.gestureAffinity[k] * 100);
      this.affinityValues[k].textContent = `${pct}%`;
      this.affinityFills[k].style.width = `${Math.max(4, pct)}%`;
    }
  }

  updateTelemetry(
    force: HandForceState,
    cameraActive: boolean,
    gyroActive: boolean,
    ignitionRunning: boolean,
  ): void {
    this.constellationCanvas.element.classList.toggle('is-visible', cameraActive);

    if (ignitionRunning) {
      this.telemetryPill.textContent = 'AGI ERA · 2027';
      this.telemetryPill.classList.add('is-converging');
      return;
    }

    if (!force.active) {
      this.telemetryPill.textContent = cameraActive
        ? 'AMBIENT SYNC'
        : gyroActive
          ? 'GYRO TILT'
          : 'POINTER MODE';
      this.telemetryPill.classList.remove('is-converging');
      return;
    }

    const label =
      force.source === 'GYRO'
        ? force.gesture === 'INDEX_TRACE'
          ? 'GYRO SWEEP'
          : 'GYRO TILT'
        : force.source === 'POINTER' && force.gesture === 'OPEN_PALM'
          ? 'POINTER WAKE'
          : GESTURE_TELEMETRY_LABELS[force.gesture];

    this.telemetryPill.textContent = label;
    const isConverging =
      force.gesture === 'PINCH_CONVERGE' || force.gesture === 'FIST_CONVERGE';
    this.telemetryPill.classList.toggle('is-converging', isConverging);
  }

  updateCameraState(state: 'IDLE' | 'INITIALIZING' | 'ACTIVE' | 'ERROR'): void {
    if (state === 'INITIALIZING') {
      setDualLabelButton(this.cameraBtn, 'Starting Camera...', 'Cam...');
      this.cameraBtn.classList.remove('is-active');
    } else if (state === 'ACTIVE') {
      setDualLabelButton(this.cameraBtn, 'Hand Tracking Active', 'Hand On');
      this.cameraBtn.classList.add('is-active');
    } else {
      setDualLabelButton(this.cameraBtn, 'Enable Hand Tracking', 'Hand');
      this.cameraBtn.classList.remove('is-active');
    }
  }

  updateGyroState(active: boolean): void {
    setDualLabelButton(this.gyroBtn, active ? 'Gyro: On' : 'Gyro: Off', active ? 'Gyro On' : 'Gyro');
    this.gyroBtn.classList.toggle('is-active', active);
  }

  updateAudioState(enabled: boolean): void {
    setDualLabelButton(this.audioBtn, enabled ? 'Sound: On' : 'Sound: Off', enabled ? 'Sound On' : 'Sound');
    this.audioBtn.classList.toggle('is-active', enabled);
  }

  updatePauseState(paused: boolean): void {
    this.pauseBtn.textContent = paused ? 'Play' : 'Pause';
  }

  updateIntentionBanner(intention: string, visible: boolean): void {
    this.intentionBanner.textContent = intention;
    this.intentionBanner.classList.toggle('is-visible', visible && intention.length > 0);
  }

  showNotice(message: string, neutral = false): void {
    if (this.noticeEl) {
      this.noticeEl.remove();
      this.noticeEl = null;
    }
    if (this.noticeTimer !== null) {
      window.clearTimeout(this.noticeTimer);
      this.noticeTimer = null;
    }

    const notice = document.createElement('div');
    notice.className = `hud-notice${neutral ? ' is-neutral' : ''}`;
    notice.setAttribute('role', 'status');

    const text = document.createElement('span');
    text.textContent = message;

    const dismiss = document.createElement('button');
    dismiss.type = 'button';
    dismiss.className = 'hud-notice-close';
    dismiss.setAttribute('aria-label', 'Dismiss notice');
    dismiss.textContent = '×';
    dismiss.addEventListener('click', () => {
      notice.remove();
      this.noticeEl = null;
    });

    notice.append(text, dismiss);
    this.root.appendChild(notice);
    this.noticeEl = notice;

    this.noticeTimer = window.setTimeout(() => {
      notice.remove();
      this.noticeEl = null;
      this.noticeTimer = null;
    }, 4200);
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('pointermove', this.onUserActivity);
    window.removeEventListener('pointerdown', this.onUserActivity);
    window.removeEventListener('touchstart', this.onUserActivity);
    document.removeEventListener('click', this.onDocClick);
    if (this.idleTimer !== null) {
      window.clearTimeout(this.idleTimer);
    }
    if (this.noticeTimer !== null) {
      window.clearTimeout(this.noticeTimer);
    }
  }
}
