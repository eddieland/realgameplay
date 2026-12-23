// A dressed street that never ends: one baked stretch, repeated around the camera, thin in the
// distance, and a backdrop that keeps its place on the horizon.

import * as THREE from 'three'

import type { Model } from './format.ts'
import { toyMaterial } from './material.ts'

/** How long one stretch of a world is. */
export const STRETCH = 36

export class World {
  readonly object = new THREE.Group()
  private readonly near: THREE.Mesh[]
  private readonly far: THREE.Mesh[]
  private readonly back: THREE.Mesh

  /** `ahead`: how many stretches are drawn in front of the camera. */
  constructor(model: Model, ahead = 5) {
    const mat = toyMaterial()
    const mesh = (g: THREE.BufferGeometry): THREE.Mesh => {
      const m = new THREE.Mesh(g, mat)
      m.receiveShadow = true
      this.object.add(m)
      return m
    }
    this.near = [0, 1].map(() => mesh(model.near!))
    this.far = Array.from({ length: ahead - 1 }, () => mesh(model.far!))
    this.back = mesh(model.back!)
    this.back.receiveShadow = false
  }

  /** Lay the street around a camera at `z` that looks along -z. Call it every frame; it is cheap. */
  follow(z: number): void {
    // The good one is always the one underfoot: the thin one shows its seams from close by.
    const first = Math.floor((2 - z) / STRETCH)
    this.near.forEach((m, i) => (m.position.z = -(first + i) * STRETCH))
    // One behind the camera too, for a shot that looks back.
    this.far.forEach((m, i) => (m.position.z = -(i === 0 ? first - 1 : first + 1 + i) * STRETCH))
    this.back.position.z = z
  }
}
