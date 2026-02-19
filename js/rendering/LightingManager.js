/**
 * LightingManager.js — Scene Lighting
 * 
 * Manages different lighting setups based on texture mode.
 * Classic mode uses minimal lighting.
 * Blocky/Jelly modes use directional + ambient + point lights.
 */

import * as THREE from 'three';
import { TEXTURE_MODES } from './TextureManager.js';

export class LightingManager {
    constructor(scene, gridWidth, gridHeight, gridDepth) {
        this.scene = scene;
        this.gridWidth = gridWidth;
        this.gridHeight = gridHeight;
        this.gridDepth = gridDepth;
        this.lights = [];
        this.currentMode = TEXTURE_MODES.CLASSIC;
    }

    /**
     * Set up lighting for the given texture mode
     */
    setupForMode(mode) {
        this.currentMode = mode;
        this._clearLights();

        switch (mode) {
            case TEXTURE_MODES.CLASSIC:
                this._setupClassicLighting();
                break;
            case TEXTURE_MODES.BLOCKY:
                this._setupBlockyLighting();
                break;
            case TEXTURE_MODES.JELLY:
                this._setupJellyLighting();
                break;
        }
    }

    /**
     * Classic: Minimal ambient light, flat look
     */
    _setupClassicLighting() {
        const ambient = new THREE.AmbientLight(0xffffff, 1.0);
        this.scene.add(ambient);
        this.lights.push(ambient);
    }

    /**
     * Blocky: Directional light for shadows + ambient for fill
     */
    _setupBlockyLighting() {
        const cx = this.gridWidth / 2;
        const cy = this.gridHeight / 2;
        const cz = this.gridDepth / 2;
        const maxDim = Math.max(this.gridWidth, this.gridHeight, this.gridDepth);

        // Ambient light (subtle fill)
        const ambient = new THREE.AmbientLight(0x334466, 0.5);
        this.scene.add(ambient);
        this.lights.push(ambient);

        // Hemisphere light for sky/ground contrast
        const hemi = new THREE.HemisphereLight(0x8899bb, 0x222233, 0.4);
        this.scene.add(hemi);
        this.lights.push(hemi);

        // Main directional light (sun-like)
        const dirLight = new THREE.DirectionalLight(0xffeedd, 1.2);
        dirLight.position.set(cx + maxDim, cy + maxDim * 1.5, cz + maxDim * 0.5);
        dirLight.target.position.set(cx, cy, cz);
        dirLight.castShadow = true;
        dirLight.shadow.mapSize.width = 1024;
        dirLight.shadow.mapSize.height = 1024;
        dirLight.shadow.camera.near = 0.1;
        dirLight.shadow.camera.far = maxDim * 5;
        const shadowExtent = maxDim * 1.5;
        dirLight.shadow.camera.left = -shadowExtent;
        dirLight.shadow.camera.right = shadowExtent;
        dirLight.shadow.camera.top = shadowExtent;
        dirLight.shadow.camera.bottom = -shadowExtent;
        dirLight.shadow.bias = -0.002;
        this.scene.add(dirLight);
        this.scene.add(dirLight.target);
        this.lights.push(dirLight);

        // Subtle fill light from opposite side
        const fillLight = new THREE.DirectionalLight(0x4466aa, 0.3);
        fillLight.position.set(cx - maxDim, cy, cz - maxDim);
        fillLight.target.position.set(cx, cy, cz);
        this.scene.add(fillLight);
        this.scene.add(fillLight.target);
        this.lights.push(fillLight);
    }

    /**
     * Jelly: Bright, warm light source + colored accents for candy feel
     */
    _setupJellyLighting() {
        const cx = this.gridWidth / 2;
        const cy = this.gridHeight / 2;
        const cz = this.gridDepth / 2;
        const maxDim = Math.max(this.gridWidth, this.gridHeight, this.gridDepth);

        // Ambient - brighter for jelly
        const ambient = new THREE.AmbientLight(0x445577, 0.6);
        this.scene.add(ambient);
        this.lights.push(ambient);

        // Hemisphere for top-down tint
        const hemi = new THREE.HemisphereLight(0xbbccff, 0x221133, 0.5);
        this.scene.add(hemi);
        this.lights.push(hemi);

        // Main key light - warm white
        const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
        keyLight.position.set(cx + maxDim * 1.2, cy + maxDim * 2, cz + maxDim);
        keyLight.target.position.set(cx, cy, cz);
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.width = 1024;
        keyLight.shadow.mapSize.height = 1024;
        keyLight.shadow.camera.near = 0.1;
        keyLight.shadow.camera.far = maxDim * 5;
        const shadowExtent = maxDim * 1.5;
        keyLight.shadow.camera.left = -shadowExtent;
        keyLight.shadow.camera.right = shadowExtent;
        keyLight.shadow.camera.top = shadowExtent;
        keyLight.shadow.camera.bottom = -shadowExtent;
        this.scene.add(keyLight);
        this.scene.add(keyLight.target);
        this.lights.push(keyLight);

        // Colored rim light for candy specular highlights
        const rimLight = new THREE.PointLight(0xff88cc, 0.8, maxDim * 4);
        rimLight.position.set(cx - maxDim, cy + maxDim * 0.5, cz - maxDim * 0.5);
        this.scene.add(rimLight);
        this.lights.push(rimLight);

        // Secondary accent light 
        const accentLight = new THREE.PointLight(0x88ccff, 0.5, maxDim * 4);
        accentLight.position.set(cx + maxDim * 0.5, cy - maxDim * 0.3, cz + maxDim);
        this.scene.add(accentLight);
        this.lights.push(accentLight);
    }

    /**
     * Update grid dimensions
     */
    updateDimensions(width, height, depth) {
        this.gridWidth = width;
        this.gridHeight = height;
        this.gridDepth = depth;
        this.setupForMode(this.currentMode);
    }

    /**
     * Remove all lights from scene
     */
    _clearLights() {
        for (const light of this.lights) {
            this.scene.remove(light);
            if (light.target) {
                this.scene.remove(light.target);
            }
            if (light.dispose) {
                light.dispose();
            }
        }
        this.lights = [];
    }

    destroy() {
        this._clearLights();
    }
}
