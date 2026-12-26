/**
 * A live mirror for polished floors: the scene drawn once more from under a
 * horizontal plane, into a small mip-mapped target the floor's shader reads,
 * blurred by its own roughness.
 */
import * as THREE from "three";

export class Mirror {
  target: THREE.WebGLRenderTarget;
  cam = new THREE.PerspectiveCamera();
  private plane = new THREE.Plane();
  private v4 = new THREE.Vector4();
  private q = new THREE.Vector4();
  y: number;
  scale: number;
  constructor(y: number, scale = 0.5) {
    this.y = y;
    this.scale = scale;
    this.target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  }
  render(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, w: number, h: number, hide: THREE.Object3D[], only: THREE.Object3D[] = []) {
    const W = Math.max(8, Math.round(w * this.scale)), H = Math.max(8, Math.round(h * this.scale));
    if (this.target.width !== W || this.target.height !== H) this.target.setSize(W, H);
    const c = this.cam, y = this.y;
    camera.updateMatrixWorld();
    // the camera, mirrored in the plane
    const m = camera.matrixWorld.elements;
    const pos = new THREE.Vector3(m[12], 2 * y - m[13], m[14]);
    const f = new THREE.Vector3(-m[8], m[9], -m[10]);
    const up = new THREE.Vector3(m[4], -m[5], m[6]);
    c.position.copy(pos);
    c.up.copy(up);
    c.lookAt(pos.clone().add(f));
    c.fov = camera.fov;
    c.aspect = camera.aspect;
    c.near = camera.near;
    c.far = camera.far;
    c.updateMatrixWorld();
    c.projectionMatrix.copy(camera.projectionMatrix);
    // lookAt keeps the frame right-handed, so the picture is flipped left to right; the shader reads it at 1 - u
    // clip what is under the floor
    this.plane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, y + 0.002, 0)).applyMatrix4(c.matrixWorldInverse);
    const P = c.projectionMatrix, v = this.v4.set(this.plane.normal.x, this.plane.normal.y, this.plane.normal.z, this.plane.constant), q = this.q;
    q.x = (Math.sign(v.x) + P.elements[8]) / P.elements[0];
    q.y = (Math.sign(v.y) + P.elements[9]) / P.elements[5];
    q.z = -1;
    q.w = (1 + P.elements[10]) / P.elements[14];
    v.multiplyScalar(2 / v.dot(q));
    P.elements[2] = v.x;
    P.elements[6] = v.y;
    P.elements[10] = v.z + 1;
    P.elements[14] = v.w;
    c.projectionMatrixInverse.copy(P).invert();
    const vis = hide.map((o) => o.visible), was = only.map((o) => o.visible);
    hide.forEach((o) => (o.visible = false));
    // what can only be seen in the glass
    only.forEach((o) => (o.visible = true));
    const old = gl.getRenderTarget(), auto = gl.shadowMap.autoUpdate;
    gl.shadowMap.autoUpdate = false;
    gl.setRenderTarget(this.target);
    gl.clear();
    gl.render(scene, c);
    gl.setRenderTarget(old);
    gl.shadowMap.autoUpdate = auto;
    hide.forEach((o, i) => (o.visible = vis[i]));
    only.forEach((o, i) => (o.visible = was[i]));
  }
  dispose() {
    this.target.dispose();
  }
}
