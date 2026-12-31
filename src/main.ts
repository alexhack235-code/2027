import './styles/tokens.css';
import './styles/reset.css';
import { AmbientSynth } from './audio/AmbientSynth.ts';
import { CountdownEngine } from './countdown/CountdownEngine.ts';
import { HudController } from './hud/HudController.ts';
import { ForceFieldSolver } from './interaction/ForceFieldSolver.ts';
import { GyroController } from './interaction/GyroController.ts';
import { IgnitionChoreographer } from './interaction/IgnitionChoreographer.ts';
import { PointerFallback } from './interaction/PointerFallback.ts';
import { MorphSolver } from './particles/MorphSolver.ts';
import { AdaptiveQuality } from './particles/AdaptiveQuality.ts';
import { RobotCompanion } from './particles/RobotCompanion.ts';
import { ShockwaveRings } from './particles/ShockwaveRings.ts';
import {
  DIGIT_PARTICLE_COUNT,
  HALO_PARTICLE_COUNT,
  ParticleField,
} from './particles/ParticleField.ts';
import { TextTargetSampler } from './particles/TextTargetSampler.ts';
import { PreferenceLearner } from './personalization/PreferenceLearner.ts';
import { HandConstellationCanvas } from './vision/HandConstellationCanvas.ts';
import type { HandTracker } from './vision/HandTracker.ts';

function detectLowEndDevice(): { isLowEnd: boolean; isUltraLowEnd: boolean } {
  const cores = navigator.hardwareConcurrency || 4;
  const mem = (navigator as { deviceMemory?: number }).deviceMemory;
  const isMobile = window.matchMedia('(pointer: coarse)').matches && window.innerWidth < 768;
  const isUltraLowEnd = cores <= 2 || (mem !== undefined && mem <= 2);
  const isLowEnd = isUltraLowEnd || isMobile || cores <= 4 || (mem !== undefined && mem <= 4);
  return { isLowEnd, isUltraLowEnd };
}

function renderWebGLFallback(hudRoot: HTMLElement): void {
  const notice = document.createElement('div');
  notice.style.cssText =
    'position:fixed;inset:0;display:grid;place-items:center;padding:24px;text-align:center;color:#f4f7fb;font-family:var(--font-sans);';
  notice.textContent = 'CHRONOS // 2027 — WebGL is unavailable in this browser context.';
  hudRoot.appendChild(notice);
}

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('particle-canvas') as HTMLCanvasElement | null;
  const hudRoot = document.getElementById('hud-root');
  if (!canvas || !hudRoot) {
    throw new Error('[CHRONOS] Missing required mount nodes.');
  }

  const learner = new PreferenceLearner();
  const initialProfile = learner.getProfile();

  const countdown = new CountdownEngine(initialProfile.preferredTimeZone ?? undefined);
  await countdown.init();

  let field: ParticleField;
  try {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    field = new ParticleField({ canvas, reducedMotion: prefersReducedMotion });
  } catch (error) {
    console.error('[CHRONOS] WebGL initialization failed:', error);
    renderWebGLFallback(hudRoot);
    return;
  }

  const sampler = new TextTargetSampler();

  const morphSolver = new MorphSolver(HALO_PARTICLE_COUNT);
  const robotCompanion = new RobotCompanion();
  const shockwaves = new ShockwaveRings();
  field.addSceneObject(robotCompanion.group);
  field.addSceneObject(shockwaves.group);
  const pointerFallback = new PointerFallback(canvas);
  const gyroController = new GyroController();
  let handTracker: HandTracker | null = null;
  const forceSolver = new ForceFieldSolver();
  const ignition = new IgnitionChoreographer();
  const synth = new AmbientSynth();
  const constellation = new HandConstellationCanvas();

  const { isLowEnd, isUltraLowEnd } = detectLowEndDevice();
  const adaptiveQuality = new AdaptiveQuality(isUltraLowEnd ? 2 : isLowEnd ? 1 : 0);
  const initialTier = adaptiveQuality.getCurrentTier();
  field.setDrawCount(initialTier.drawCount);
  field.setPixelRatioCap(initialTier.pixelRatioCap);
  if (isUltraLowEnd) {
    field.setBloomEnabled(false);
  }

  let isPaused = false;
  let userMutedAudio = false;
  let isTabHidden = document.hidden;
  let rafId = 0;
  let lastDigits = '';
  let wasReached = false;
  let wasFinalTenMode = false;
  let lastFinalSecond = -1;
  let lastMinuteTickSecond = -1;
  let celebrationBurstFired = false;

  const applyAdaptivePreset = (): void => {
    const preset = learner.getAdaptivePreset();
    field.setAdaptiveStyle({
      baseStiffness: preset.baseStiffness,
      curlAmplitude: preset.curlAmplitude,
      goldTintBias: preset.goldTintBias,
      themeMode: preset.themeMode,
    });
    hud.updateProfileUI(learner.getProfile(), preset.greetingLine);
  };

  const isFinalTenSeconds = (snap: ReturnType<CountdownEngine['getSnapshot']>): boolean =>
    !snap.isReached &&
    snap.days === 0 &&
    snap.hours === 0 &&
    snap.minutes === 0 &&
    snap.seconds >= 1 &&
    snap.seconds <= 10;

  const rebuildTargets = (forceAll = false): void => {
    const { width, height } = field.getWorldViewportBounds();
    const snap = countdown.getSnapshot();

    if (snap.isReached || ignition.isRunning()) {
      sampler.applyYearMonumentTargets(field.targets, field.energies, width, height);
    } else if (isFinalTenSeconds(snap)) {
      sampler.applyFinalSecondsTargets(snap.seconds, field.targets, field.energies, width, height);
    } else {
      sampler.applyCountdownTargets(
        snap.formattedDigits,
        forceAll ? '' : lastDigits,
        field.targets,
        field.energies,
        width,
        height,
      );
    }

    if (forceAll) {
      sampler.applyOrbitalHaloTargets(
        field.targets,
        DIGIT_PARTICLE_COUNT,
        HALO_PARTICLE_COUNT,
        width,
        height,
      );
      morphSolver.captureHaloBase(field.targets);
    }

    lastDigits = snap.formattedDigits;
  };

  const hud = new HudController(
    hudRoot,
    constellation,
    initialProfile.preferredTimeZone ?? 'LOCAL',
    GyroController.isSupported(),
    {
      onToggleCamera: async () => {
        if (handTracker?.isActive()) {
          handTracker.disable();
          hud.updateCameraState('IDLE');
          return;
        }
        hud.updateCameraState('INITIALIZING');
        try {
          if (!handTracker) {
            const mod = await import('./vision/HandTracker.ts');
            handTracker = new mod.HandTracker();
          }
          await handTracker.enable();
          hud.updateCameraState('ACTIVE');
          forceSolver.triggerPulse(0.6);
        } catch {
          handTracker?.disable();
          hud.updateCameraState('IDLE');
          hud.showNotice('Camera unavailable — Gyro / Touch Mode active.');
        }
      },
      onToggleGyro: async () => {
        if (!GyroController.isSupported()) {
          hud.showNotice('Gyroscope unavailable on this device.');
          return;
        }
        if (gyroController.isActive()) {
          gyroController.disable();
          hud.updateGyroState(false);
          return;
        }
        try {
          await gyroController.enable();
          hud.updateGyroState(true);
          forceSolver.triggerPulse(0.5);
          hud.showNotice('Gyro calibrated to current angle', true);
        } catch {
          gyroController.disable();
          hud.updateGyroState(false);
          hud.showNotice('Motion sensor permission denied — Touch Mode active.');
        }
      },
      onToggleAudio: async () => {
        if (synth.isEnabled()) {
          synth.disable();
          userMutedAudio = true;
          learner.setAudioPreference(false);
          hud.updateAudioState(false);
          return;
        }
        try {
          await synth.enable();
          userMutedAudio = false;
          learner.setAudioPreference(true);
          hud.updateAudioState(true);
        } catch {
          hud.showNotice('Web Audio could not be initialized.');
        }
      },
      onTogglePause: () => {
        isPaused = !isPaused;
        field.setPaused(isPaused);
        handTracker?.setPaused(isPaused);
        hud.updatePauseState(isPaused);
      },
      onTogglePreview: () => {
        if (countdown.isSimulating() || ignition.isRunning()) {
          countdown.resetToLive();
          ignition.reset();
          wasReached = false;
          wasFinalTenMode = false;
          lastFinalSecond = -1;
          lastMinuteTickSecond = -1;
          celebrationBurstFired = false;
          field.setIgnition(0);
          field.setEscalation(0);
          field.setSpringMultiplier(1.0);
          rebuildTargets(true);
          hud.updateIntentionBanner('', false);
        } else {
          lastMinuteTickSecond = -1;
          countdown.startSimulation(60);
          if (!synth.isEnabled() && !userMutedAudio) {
            void synth
              .enable()
              .then(() => hud.updateAudioState(true))
              .catch(() => {
                /* Ignore autoplay blocks cleanly */
              });
          }
        }
      },
      onChangeTimeZone: (zone) => {
        countdown.setTimeZone(zone);
        learner.setTimeZonePreference(zone);
        rebuildTargets(true);
      },
      onSaveProfile: ({ callsign, intention2027, theme, personaOverride }) => {
        learner.setCallsign(callsign);
        learner.setIntention(intention2027);
        learner.setTheme(theme);
        learner.setPersonaOverride(personaOverride);
        applyAdaptivePreset();
        forceSolver.triggerPulse(0.7);
      },
      onForgetProfile: () => {
        learner.forgetProfile();
        countdown.setTimeZone('LOCAL');
        hud.selectTimeZoneValue('LOCAL');
        applyAdaptivePreset();
        rebuildTargets(true);
      },
    },
  );

  sampler.warmupSync(() => rebuildTargets(true));
  applyAdaptivePreset();
  rebuildTargets(true);

  // Auto-enable gyroscope on Android/mobile devices where no permission prompt is required
  if (
    GyroController.isLikelyMobile() &&
    GyroController.isSupported() &&
    !GyroController.requiresExplicitPermission()
  ) {
    void gyroController
      .enable()
      .then(() => hud.updateGyroState(true))
      .catch(() => hud.updateGyroState(false));
  }

  if (learner.hasReturningGreeting()) {
    window.setTimeout(() => forceSolver.triggerPulse(0.85), 450);
  }

  const onResize = (): void => {
    field.resize(window.innerWidth, window.innerHeight);
    rebuildTargets(true);
  };
  window.addEventListener('resize', onResize, { passive: true });

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let isReducedMotion = reducedMotionQuery.matches;
  reducedMotionQuery.addEventListener('change', (e) => {
    isReducedMotion = e.matches;
    field.setReducedMotion(e.matches);
  });

  let lastTime = performance.now();
  const startTime = lastTime;

  const tick = (now: number): void => {
    if (isTabHidden) {
      rafId = 0;
      return;
    }

    const rawDt = (now - lastTime) / 1000;
    const dt = Math.min(rawDt, 0.05);
    const elapsed = (now - startTime) / 1000;
    lastTime = now;

    const qualityChange = adaptiveQuality.recordFrame(rawDt, isPaused);
    if (qualityChange) {
      field.setDrawCount(qualityChange.drawCount);
      field.setPixelRatioCap(qualityChange.pixelRatioCap);
      field.setBloomEnabled(qualityChange.drawCount > 17_000);
    }

    const snap = countdown.getSnapshot();
    const finalTen = isFinalTenSeconds(snap);
    const totalRemainingSec =
      snap.days * 86400 + snap.hours * 3600 + snap.minutes * 60 + snap.seconds;
    const isFinalSixty = !snap.isReached && totalRemainingSec >= 1 && totalRemainingSec <= 60;
    const escalation = snap.isReached ? 1.0 : isFinalSixty ? 1.0 - totalRemainingSec / 60 : 0.0;
    field.setEscalation(escalation);

    if (snap.isReached && !wasReached) {
      wasReached = true;
      celebrationBurstFired = false;
      ignition.start();
    } else if (!snap.isReached && (snap.formattedDigits !== lastDigits || finalTen !== wasFinalTenMode) && !ignition.isRunning()) {
      wasFinalTenMode = finalTen;
      rebuildTargets(false);
      if (finalTen && snap.seconds !== lastFinalSecond) {
        lastFinalSecond = snap.seconds;
        shockwaves.spawn(0, 0.1, 0, 0xfcd34d, 5.2, 0.95);
        forceSolver.triggerPulse(0.6);
        synth.playTickPulse(snap.seconds);
      } else if (isFinalSixty && !finalTen && totalRemainingSec !== lastMinuteTickSecond) {
        lastMinuteTickSecond = totalRemainingSec;
        shockwaves.spawn(0, 0.1, 0, 0x5eead4, 3.8, 0.85);
        synth.playTickPulse(totalRemainingSec);
      }
    }

    const { width, height } = field.getWorldViewportBounds();
    const handForce = handTracker ? handTracker.sampleForce(width, height, now) : null;
    const pointerForce = pointerFallback.sampleForce(width, height, now);
    const gyroForce = gyroController.sampleForce(width, height);
    const activeForce =
      handForce ??
      (pointerForce.active ? pointerForce : gyroForce ?? pointerForce);

    if (handTracker?.isActive()) {
      constellation.render(handTracker.getLatestSmoothedLandmarks(), activeForce.gesture);
    }

    if (!isPaused) {
      if (ignition.isRunning()) {
        ignition.update(dt, field, sampler, isReducedMotion);
        const phase = ignition.getPhase();
        if (phase === 'ERUPTION' && !celebrationBurstFired) {
          celebrationBurstFired = true;
          shockwaves.spawn(0, 0.1, 0, 0xfcd34d, 7.6, 1.45);
          shockwaves.spawn(0, 0.1, 0.2, 0x5eead4, 6.4, 1.25);
          synth.playMidnightFanfare();
        }
        const intention = learner.getProfile().intention2027;
        const celebrationText = intention
          ? `WELCOME TO AGI ERA · ${intention}`
          : 'WELCOME TO AGI ERA';
        hud.updateIntentionBanner(
          celebrationText,
          phase === 'CELEBRATION',
        );
      }

      forceSolver.apply(
        field,
        activeForce,
        dt,
        isReducedMotion,
        ignition.isHoldingParticles(),
        (x, y, colorHex, maxRadius) => shockwaves.spawn(x, y, 0.1, colorHex, maxRadius, 1.0),
        (intensity) => synth.playSweepWhoosh(intensity),
      );

      if (activeForce.source === 'GYRO' || (gyroController.isActive() && gyroController.hasLiveReading() && !handForce)) {
        const tilt = gyroController.getNormalizedTilt();
        field.setParallax(tilt.x * 0.9, tilt.y * 0.9);
        if (activeForce.gesture !== 'TWO_HAND_SPREAD') {
          field.setSceneTilt(-tilt.y * 0.14, tilt.x * 0.16);
        }
      } else if (activeForce.source === 'POINTER') {
        const ptr = pointerFallback.getNormalizedCoords();
        field.setParallax(ptr.x, ptr.y);
      } else if (activeForce.active) {
        field.setParallax(activeForce.primaryPoint.x * 0.15, activeForce.primaryPoint.y * 0.15);
      }

      if (learner.recordInteraction(activeForce, dt)) {
        applyAdaptivePreset();
      }
    }

    morphSolver.updateOrbitalHalo(field.targets, elapsed, isReducedMotion);
    shockwaves.update(dt, isReducedMotion);
    robotCompanion.update(
      dt,
      elapsed,
      activeForce,
      width,
      height,
      ignition.isRunning(),
      isReducedMotion,
      isPaused,
      escalation,
    );
    field.update(dt, elapsed);

    const isConverging =
      activeForce.active &&
      (activeForce.gesture === 'PINCH_CONVERGE' || activeForce.gesture === 'FIST_CONVERGE');
    synth.update(isConverging ? 1.0 : 0.2, ignition.isRunning() ? 1.0 : 0.0);

    hud.updateCountdown(snap, ignition.isRunning(), gyroController.isActive());
    hud.updateTelemetry(
      activeForce,
      handTracker?.isActive() ?? false,
      gyroController.isActive(),
      ignition.isRunning(),
    );

    rafId = requestAnimationFrame(tick);
  };

  const onVisibilityChange = (): void => {
    isTabHidden = document.hidden;
    if (isTabHidden) {
      learner.flush();
      handTracker?.setPaused(true);
      if (rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    } else {
      lastTime = performance.now();
      adaptiveQuality.resetWindow();
      handTracker?.setPaused(isPaused);
      if (rafId === 0) {
        rafId = requestAnimationFrame(tick);
      }
    }
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  window.addEventListener('beforeunload', () => {
    document.removeEventListener('visibilitychange', onVisibilityChange);
    if (rafId !== 0) {
      cancelAnimationFrame(rafId);
    }
    learner.flush();
    handTracker?.dispose();
    gyroController.dispose();
    pointerFallback.dispose();
    synth.dispose();
    hud.dispose();
    shockwaves.dispose();
    robotCompanion.dispose();
    field.dispose();
  });

  if (!isTabHidden) {
    rafId = requestAnimationFrame(tick);
  }
  console.info('[CHRONOS] Full spatial experience initialized');
}

void bootstrap();
