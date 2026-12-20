/**
 * Cloth and cord that move in the grove's air: the Penn banners ripple and
 * the hoop's net swings. The movement is in the vertex shader, so it costs
 * nothing per frame but one uniform.
 *
 * Why a subclass, not onBeforeCompile on an instance: every piece is drawn as
 * cut copies, and the cut clones each material (makeSplit). A clone is made
 * with `new this.constructor().copy(this)`, which keeps prototype methods but
 * drops an onBeforeCompile assigned to the instance. As a class method the
 * sway survives the clone, and copy() carries its settings across.
 */
import * as THREE from "three";

/** The air's clock, shared by everything that sways (set from a piece's tick). */
export const AIR = { uTime: { value: 0 } };

export type SwayKind = "banner" | "net";

export class SwayMaterial extends THREE.MeshStandardMaterial {
  swayKind: SwayKind = "banner";
  /** How far it moves at its free end (world units). */
  swayAmp = 0.05;
  /** Where it hangs from, in its own frame (y): it moves more the further below. */
  swayTop = 0;
  /** How far down it hangs to reach its full movement. */
  swayLen = 1;

  constructor(params?: THREE.MeshStandardMaterialParameters, kind: SwayKind = "banner", amp = 0.05, top = 0, len = 1) {
    super(params);
    this.swayKind = kind;
    this.swayAmp = amp;
    this.swayTop = top;
    this.swayLen = len;
  }

  copy(source: SwayMaterial) {
    super.copy(source);
    this.swayKind = source.swayKind;
    this.swayAmp = source.swayAmp;
    this.swayTop = source.swayTop;
    this.swayLen = source.swayLen;
    return this;
  }

  onBeforeCompile(shader: THREE.WebGLProgramParametersWithUniforms) {
    shader.uniforms.uAirTime = AIR.uTime;
    shader.uniforms.uSwayAmp = { value: this.swayAmp };
    shader.uniforms.uSwayTop = { value: this.swayTop };
    shader.uniforms.uSwayLen = { value: this.swayLen };
    const move =
      this.swayKind === "banner"
        ? /* glsl */ `
          float hang = clamp((uSwayTop - position.y) / uSwayLen, 0.0, 1.0);
          float w = sin(uAirTime * 1.7 + position.y * 2.6 + position.x * 3.1)
                  + 0.5 * sin(uAirTime * 2.9 - position.y * 4.3);
          transformed.z += w * uSwayAmp * hang * hang;
          transformed.x += sin(uAirTime * 1.1 + position.y * 1.4) * uSwayAmp * 0.25 * hang;`
        : /* glsl */ `
          float d = clamp((uSwayTop - position.y) / uSwayLen, 0.0, 1.0);
          float k = d * d;
          transformed.x += sin(uAirTime * 1.3 + position.y * 5.0 + position.z * 2.0) * uSwayAmp * k;
          transformed.z += cos(uAirTime * 1.05 + position.x * 4.0) * uSwayAmp * k;`;
    shader.vertexShader =
      "uniform float uAirTime;\nuniform float uSwayAmp;\nuniform float uSwayTop;\nuniform float uSwayLen;\n" +
      shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n" + move);
  }

  customProgramCacheKey() {
    return `sway-${this.swayKind}`;
  }
}
