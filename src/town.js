// The way into the town's water works: a gate in the wall at the end of the canal. What happens behind it is in works.js.
import * as THREE from '../vendor/three.module.min.js';
import { paint, scatter, V, EACH } from './banks.js';
export const INTAKE = 1750;
export function makeIntake(x, head) {
  const m = paint(EACH(), head(`float f = fbm(vec2(vW.x + vW.z, vW.y*0.8)*0.24); vec3 c = mix(vec3(0.52,0.49,0.43), vec3(0.86,0.80,0.69), f*1.1); if(vI.x > 0.2) c = mix(vec3(0.10,0.30,0.36), vec3(0.26,0.52,0.56), f); if(vI.x > 0.4) c = mix(vec3(0.60,0.22,0.12), vec3(0.90,0.44,0.22), f); c = mix(c, vec3(0.30,0.36,0.20), smoothstep(1.4, -0.6, vW.y)*smoothstep(-7.0, -1.5, vW.y)*0.5*step(vI.x, 0.2)); if(vI.x > 0.6) c = vec3(0.02,0.05,0.08); oGrain = grainAt(vec2(vW.x + vW.z, vW.y), dist, 1.0);`));
  const b = (s, u, y, X, Y, Z, k = 0) => [new THREE.Matrix4().compose(V(x + u, y, -s), new THREE.Quaternion(), V(X, Y, Z)), k, 0.5], w = INTAKE, list = [b(w, -30, -5, 44, 30, 5), b(w, 30, -5, 44, 30, 5), b(w, 0, 9, 17, 6, 5), b(w + 7, 0, -4, 17, 24, 1, 0.8), b(w - 3.4, -8.6, 2, 1.8, 32, 1.8, 0.5), b(w - 3.4, 8.6, 2, 1.8, 32, 1.8, 0.5), b(w - 3.4, 0, 18, 21, 1.8, 2.6, 0.5), b(w - 3.0, 0, 11, 15.5, 7, 1, 0.5), b(w - 6, 0, 13.4, 40, 1.2, 9), b(w - 10.4, 0, 17.6, 40, 0.5, 0.5, 0.3)];
  for (let i = -4; i <= 4; i++) list.push(b(w - 10.4, i * 5, 15.6, 0.5, 4, 0.5, 0.3)); const g = new THREE.Group(); g.add(scatter(new THREE.BoxGeometry(1, 1, 1), m, list, 'far', [])); return g;
}

