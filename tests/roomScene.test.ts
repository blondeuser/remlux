import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildRoomScene } from '../src/render/three/roomScene';

describe('room 3D beam cones', () => {
  it('open at the true beam angle and end on the work plane', () => {
    const H = 2.8, wp = .75, half = 18 * Math.PI / 180, rB = (H - wp) * Math.tan(half);
    const root = buildRoomScene(THREE, {
      L: 4, W: 3, H, wp, poly: null, heat: document.createElement('canvas'), showBeams: true, ink: '#fff', mute: '#888', beam: '#fa0',
      lights: [{ x: 2, y: 1.5, rB, col: '#fa0', on: true }],
    });
    const cone = root.children.find((c): c is THREE.InstancedMesh => c instanceof THREE.InstancedMesh && c.geometry.type === 'ConeGeometry')!;
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    cone.getMatrixAt(0, m); m.decompose(p, q, s);
    expect(Math.atan(s.x / s.y)).toBeCloseTo(half, 6);
    expect(p.y - s.y / 2 + H / 2).toBeCloseTo(wp, 6); // three y is height, centred on the room
  });
});
