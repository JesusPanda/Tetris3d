/**
 * TextureManager.js — Three Texture Modes
 * 
 * Manages three distinct visual styles:
 * 1. Classic - Flat, monochrome, retro feel
 * 2. Blocky  - Opaque, realistic blocks with lighting
 * 3. Jelly   - Translucent, candy-like with bright colors and reflections
 */

import * as THREE from 'three';
import { getPieceColor, getGradientColor, getRandomColor, hslToRGB } from '../game/Tetromino.js';

export const TEXTURE_MODES = {
    CLASSIC: 'classic',
    BLOCKY: 'blocky',
    JELLY: 'jelly',
};

export class TextureManager {
    constructor() {
        this.currentMode = TEXTURE_MODES.CLASSIC;
        this._materialCache = new Map();
        this._envMap = null;

        // Color mode: 'classic' or 'gradient'
        this.colorMode = 'classic';
        this.hueOffset = 0;

        this._createEnvironmentMap();
    }

    /**
     * Create a simple environment map for reflections (jelly mode)
     */
    _createEnvironmentMap() {
        // Create a simple gradient cubemap for reflections
        const size = 128;
        const targets = [
            new THREE.WebGLCubeRenderTarget(size)
        ];

        // We'll generate a procedural env map
        const cubeRenderTarget = new THREE.WebGLCubeRenderTarget(size, {
            format: THREE.RGBAFormat,
            generateMipmaps: true,
            minFilter: THREE.LinearMipmapLinearFilter,
        });

        // Create a simple color gradient for the environment
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');

        // Create all 6 faces
        const faces = [];
        const colors = [
            ['#001122', '#003355'], // +X
            ['#001122', '#002244'], // -X
            ['#000511', '#001833'], // +Y (top - brighter)
            ['#000000', '#000511'], // -Y (bottom - dark)
            ['#001122', '#002244'], // +Z
            ['#001122', '#002244'], // -Z
        ];

        for (const [color1, color2] of colors) {
            const grad = ctx.createLinearGradient(0, 0, 0, size);
            grad.addColorStop(0, color1);
            grad.addColorStop(1, color2);
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, size, size);

            const texture = new THREE.CanvasTexture(canvas);
            faces.push(texture);
        }

        this._envMapTextures = faces;
    }

    /**
     * Set the active texture mode
     */
    setMode(mode) {
        if (Object.values(TEXTURE_MODES).includes(mode)) {
            this.currentMode = mode;
            this._materialCache.clear();
        }
    }

    /**
     * Set the color mode and random hue offset
     */
    setColorMode(colorMode, hueOffset = 0) {
        this.colorMode = colorMode;
        this.hueOffset = hueOffset;
        this._materialCache.clear();
    }

    /**
     * Get the resolved color for a piece based on color mode
     */
    _resolveColor(colorIndex, level) {
        if (this.colorMode === 'gradient') {
            return getGradientColor(colorIndex, level, this.hueOffset);
        }
        if (this.colorMode === 'random') {
            // In random mode, colorIndex is the sequential piece number
            return getRandomColor(colorIndex, this.hueOffset);
        }
        return getPieceColor(colorIndex, level);
    }

    /**
     * Create a material for a block based on current mode, color index, and level
     */
    createBlockMaterial(colorIndex, level) {
        const cacheKey = `${this.currentMode}_${this.colorMode}_${colorIndex}_${level}`;

        if (this._materialCache.has(cacheKey)) {
            return this._materialCache.get(cacheKey).clone();
        }

        const color = this._resolveColor(colorIndex, level);
        const rgb = hslToRGB(color.h, color.s, color.l);
        const threeColor = new THREE.Color(rgb.r, rgb.g, rgb.b);

        let material;

        switch (this.currentMode) {
            case TEXTURE_MODES.CLASSIC:
                material = this._createClassicMaterial(threeColor);
                break;
            case TEXTURE_MODES.BLOCKY:
                material = this._createBlockyMaterial(threeColor, color);
                break;
            case TEXTURE_MODES.JELLY:
                material = this._createJellyMaterial(threeColor, color);
                break;
            default:
                material = this._createClassicMaterial(threeColor);
        }

        this._materialCache.set(cacheKey, material);
        return material.clone();
    }

    /**
     * Classic mode: Flat, monochrome, clean retro feel
     */
    _createClassicMaterial(color) {
        return new THREE.MeshBasicMaterial({
            color: color,
            transparent: false,
        });
    }

    /**
     * Blocky mode: Realistic opaque blocks with lighting
     */
    _createBlockyMaterial(color, hslColor) {
        // Slightly darken for edge contrast
        const darkerColor = color.clone().multiplyScalar(0.8);

        return new THREE.MeshStandardMaterial({
            color: color,
            roughness: 0.65,
            metalness: 0.05,
            flatShading: true,
            transparent: false,
            emissive: color.clone().multiplyScalar(0.03),
        });
    }

    /**
     * Jelly mode: Translucent, candy-like, glossy with reflections
     */
    _createJellyMaterial(color, hslColor) {
        // Brighter, more saturated color for jelly
        const brightColor = color.clone();
        brightColor.offsetHSL(0, 0.1, 0.1);

        return new THREE.MeshPhysicalMaterial({
            color: brightColor,
            roughness: 0.1,
            metalness: 0.0,
            transparent: true,
            opacity: 0.82,
            transmission: 0.3,
            thickness: 1.0,
            clearcoat: 1.0,
            clearcoatRoughness: 0.05,
            ior: 1.4,
            reflectivity: 0.8,
            sheen: 0.5,
            sheenColor: brightColor.clone().offsetHSL(0.05, 0, 0.2),
            emissive: brightColor.clone().multiplyScalar(0.08),
        });
    }

    /**
     * Create material for the grid wireframe
     */
    createGridMaterial(colorHex) {
        const color = new THREE.Color(colorHex);
        return new THREE.LineBasicMaterial({
            color: color,
            transparent: true,
            opacity: 0.25,
            depthWrite: false,
        });
    }

    /**
     * Create material for the grid floor
     */
    createFloorMaterial(colorHex) {
        const color = new THREE.Color(colorHex);
        return new THREE.MeshBasicMaterial({
            color: color,
            transparent: true,
            opacity: 0.08,
            side: THREE.DoubleSide,
        });
    }

    /**
     * Create ghost piece material (semi-transparent version of active piece)
     */
    createGhostMaterial(colorIndex, level) {
        const color = this._resolveColor(colorIndex, level);
        const rgb = hslToRGB(color.h, color.s, color.l);
        const threeColor = new THREE.Color(rgb.r, rgb.g, rgb.b);

        return new THREE.MeshBasicMaterial({
            color: threeColor,
            transparent: true,
            opacity: 0.15,
            wireframe: false,
            depthWrite: false,
        });
    }

    /**
     * Create edge material for block outlines  
     */
    createEdgeMaterial(colorIndex, level) {
        const color = this._resolveColor(colorIndex, level);
        const rgb = hslToRGB(color.h, color.s, color.l);
        const threeColor = new THREE.Color(rgb.r, rgb.g, rgb.b);

        return new THREE.LineBasicMaterial({
            color: threeColor,
            transparent: true,
            opacity: this.currentMode === TEXTURE_MODES.CLASSIC ? 0.6 : 0.3,
        });
    }

    /**
     * Clear the material cache
     */
    clearCache() {
        this._materialCache.forEach(mat => mat.dispose());
        this._materialCache.clear();
    }

    destroy() {
        this.clearCache();
    }
}
