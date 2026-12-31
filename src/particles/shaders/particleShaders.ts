export const PARTICLE_VERTEX_SHADER = /* glsl */ `
  attribute float aScale;
  attribute float aPhase;
  attribute float aRole;
  attribute float aEnergy;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uConvergence;
  uniform float uIgnition;
  uniform float uEscalation;
  uniform float uScaleZoom;
  uniform float uPointScale;

  varying float vEnergy;
  varying float vRole;
  varying float vDepth;
  varying float vPhase;

  void main() {
    vEnergy = aEnergy;
    vRole = aRole;
    vPhase = aPhase;

    vec3 pos = position * uScaleZoom;

    // Subtle harmonic breathing along depth when particles lock into digits
    float breath = sin(uTime * 2.1 + aPhase) * (0.018 * aRole * uConvergence + 0.03 * (1.0 - aRole));
    pos.z += breath;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    float dist = max(1.5, -mvPosition.z);
    vDepth = clamp(1.0 - (dist - 4.0) / 14.0, 0.2, 1.0);

    float roleSize = mix(1.05, 1.24, aRole);
    float energyBoost = 1.0 + aEnergy * 0.58 + uIgnition * 0.28 + uEscalation * 0.16;
    float basePoint = 34.0 * aScale * roleSize * energyBoost * uPixelRatio * uPointScale;

    gl_PointSize = clamp(basePoint / dist, 1.65, 24.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const PARTICLE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uConvergence;
  uniform float uIgnition;
  uniform float uEscalation;
  uniform float uGoldTintBias;
  uniform float uThemeMode;

  varying float vEnergy;
  varying float vRole;
  varying float vDepth;
  varying float vPhase;

  void main() {
    vec2 centered = (gl_PointCoord - vec2(0.5)) * 2.0;
    float r2 = dot(centered, centered);
    if (r2 > 1.0) {
      discard;
    }

    float r = sqrt(r2);
    float core = exp(-r2 * 7.8);
    float aura = pow(max(0.0, 1.0 - r), 2.5) * 0.34;
    float intensity = core + aura;

    // Calibrated palette (obsidian-cyan base -> ice white -> champagne gold)
    vec3 cyanBase = vec3(0.26, 0.78, 0.86);
    vec3 iceCore = vec3(0.76, 0.91, 1.0);
    vec3 cobaltTint = vec3(0.32, 0.56, 0.98);
    vec3 champagneGold = vec3(0.99, 0.84, 0.46);

    vec3 ambientColor = mix(cyanBase, cobaltTint, clamp(uThemeMode * 0.5, 0.0, 1.0));
    vec3 digitColor = mix(iceCore, champagneGold, clamp(uGoldTintBias * 0.42 + uConvergence * 0.52 + uEscalation * 0.45 + uIgnition * 0.85, 0.0, 1.0));

    vec3 baseColor = mix(ambientColor, digitColor, vRole * 0.78 + vEnergy * 0.22);
    baseColor = mix(baseColor, champagneGold, clamp(vEnergy * 0.45 + uEscalation * 0.35 + uIgnition * 0.65, 0.0, 0.94));

    // Luminance-safe additive alpha so dense digits stay crisp while orbital dust shines
    float twinkle = 0.90 + 0.10 * sin(uTime * 1.8 + vPhase);
    float roleAlpha = mix(0.34, 0.52, vRole);
    float alpha = intensity * roleAlpha * vDepth * twinkle * (0.92 + vEnergy * 0.40);

    gl_FragColor = vec4(baseColor * intensity, clamp(alpha, 0.0, 0.72));
  }
`;
