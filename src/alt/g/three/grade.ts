/**
 * The colour grade, as one post-processing effect: split toning (shadows and
 * highlights pushed toward their own tints), saturation and a gentle
 * contrast curve. The dive moves these with the story: neutral on the paper,
 * green-black in the night flight, warm gold over the table.
 */
import { Uniform, Vector3 } from "three";
import { Effect } from "postprocessing";

const FRAG = /* glsl */ `
uniform vec3 shadows;
uniform vec3 highlights;
uniform float saturation;
uniform float contrast;
uniform float lift;

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 c = inputColor.rgb;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c += shadows * (1.0 - smoothstep(0.0, 0.55, l));
  c += highlights * smoothstep(0.3, 1.0, l);
  c = mix(vec3(l), c, saturation);
  // A soft S-curve about mid grey, so contrast never clips the highlights.
  vec3 s = c * c * (3.0 - 2.0 * c);
  c = mix(c, s, contrast);
  c = c * (1.0 - lift) + lift;
  outputColor = vec4(max(c, 0.0), inputColor.a);
}
`;

export class GradeEffect extends Effect {
  constructor() {
    super("GradeEffect", FRAG, {
      uniforms: new Map<string, Uniform>([
        ["shadows", new Uniform(new Vector3())],
        ["highlights", new Uniform(new Vector3())],
        ["saturation", new Uniform(1)],
        ["contrast", new Uniform(0)],
        ["lift", new Uniform(0)],
      ]),
    });
  }
  get shadows() {
    return this.uniforms.get("shadows")!.value as Vector3;
  }
  get highlights() {
    return this.uniforms.get("highlights")!.value as Vector3;
  }
  set saturation(v: number) {
    this.uniforms.get("saturation")!.value = v;
  }
  set contrast(v: number) {
    this.uniforms.get("contrast")!.value = v;
  }
  set lift(v: number) {
    this.uniforms.get("lift")!.value = v;
  }
}
