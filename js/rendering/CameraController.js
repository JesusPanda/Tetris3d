/**
 * CameraController.js — Orbit Camera Controls
 * 
 * Custom orbit controls using mouse drag to rotate the camera
 * around the 3D grid. Starts zoomed in per requirements.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export class CameraController {
    constructor(camera, domElement, gridWidth, gridHeight, gridDepth) {
        this.camera = camera;
        this.domElement = domElement;
        this.gridWidth = gridWidth;
        this.gridHeight = gridHeight;
        this.gridDepth = gridDepth;

        this._setupCamera();
        this._setupControls();
    }

    _setupCamera() {
        // Position camera on the +Z side (south), elevated, looking at grid center.
        // Floor is at 3D y=0, spawn at 3D y=gridHeight.
        // This aligns controls so:
        //   W (forward = -Z) moves piece AWAY from camera (up on screen)
        //   S (back = +Z) moves piece TOWARD camera (down on screen)
        //   A (left = -X) moves piece left on screen
        //   D (right = +X) moves piece right on screen

        const maxDim = Math.max(this.gridWidth, this.gridHeight, this.gridDepth);
        const distance = maxDim * 1.6;

        const centerX = this.gridWidth / 2;
        const centerZ = this.gridDepth / 2;

        this.camera.position.set(
            centerX,                          // centered horizontally
            this.gridHeight * 0.45,           // slightly below center height
            centerZ + distance * 0.95         // behind grid on +Z axis
        );

        // Look at a point slightly below center so the floor sits at screen bottom
        this.targetPoint = new THREE.Vector3(
            this.gridWidth / 2,
            this.gridHeight * 0.4,
            this.gridDepth / 2
        );

        this.camera.lookAt(this.targetPoint);
        this.camera.near = 0.1;
        this.camera.far = 500;
        this.camera.fov = 45;
        this.camera.updateProjectionMatrix();
    }

    _setupControls() {
        this.controls = new OrbitControls(this.camera, this.domElement);

        // Target the center of the grid
        this.controls.target.copy(this.targetPoint);

        // Configure limits
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.08;
        this.controls.enablePan = false; // No panning, only orbit

        // Zoom limits (keep it zoomed in)
        const maxDim = Math.max(this.gridWidth, this.gridHeight, this.gridDepth);
        this.controls.minDistance = maxDim * 0.8;
        this.controls.maxDistance = maxDim * 3;

        // Rotation limits (don't go below ground)
        this.controls.maxPolarAngle = Math.PI * 0.85;
        this.controls.minPolarAngle = Math.PI * 0.05;

        // Rotation speed
        this.controls.rotateSpeed = 0.6;
        this.controls.zoomSpeed = 0.8;

        this.controls.update();
    }

    /**
     * Update controls (call each frame)
     */
    update() {
        this.controls.update();
    }

    /**
     * Handle window resize
     */
    onResize(width, height) {
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
    }

    /**
     * Reset camera to default position
     */
    reset() {
        this._setupCamera();
        this.controls.target.copy(this.targetPoint);
        this.controls.update();
    }

    /**
     * Update grid dimensions (when starting new game with different size)
     */
    updateGridDimensions(width, height, depth) {
        this.gridWidth = width;
        this.gridHeight = height;
        this.gridDepth = depth;
        this.reset();
    }

    /**
     * Enable/disable controls
     */
    setEnabled(enabled) {
        this.controls.enabled = enabled;
    }

    destroy() {
        this.controls.dispose();
    }
}
