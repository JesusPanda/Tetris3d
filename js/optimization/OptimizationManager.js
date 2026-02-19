/**
 * OptimizationManager.js — Adaptive Quality & Resource Management
 * 
 * Automatically adjusts rendering quality based on performance metrics.
 * Implements object pooling, instanced rendering hints, and quality levels.
 */

import { TEXTURE_MODES } from '../rendering/TextureManager.js';

export const QUALITY_LEVELS = {
    ULTRA: 'ultra',
    HIGH: 'high',
    MEDIUM: 'medium',
    LOW: 'low',
};

export class OptimizationManager {
    constructor(renderer, performanceMonitor) {
        this.renderer = renderer;
        this.perfMonitor = performanceMonitor;
        this.currentQuality = QUALITY_LEVELS.HIGH;
        this.autoAdjust = true;

        // Consecutive frames of poor performance needed before adjusting
        this.degradedFrameCount = 0;
        this.degradedThreshold = 120; // ~2 seconds of bad perf
        this.improvedFrameCount = 0;
        this.improvedThreshold = 300; // ~5 seconds of good perf to upgrade

        // Object pool for reusable geometries
        this._geometryPool = new Map();

        // Quality settings per level
        this.qualitySettings = {
            [QUALITY_LEVELS.ULTRA]: {
                pixelRatio: Math.min(window.devicePixelRatio, 2),
                shadows: true,
                shadowMapSize: 2048,
                antialias: true,
                toneMapping: true,
                maxLights: 6,
            },
            [QUALITY_LEVELS.HIGH]: {
                pixelRatio: Math.min(window.devicePixelRatio, 1.5),
                shadows: true,
                shadowMapSize: 1024,
                antialias: true,
                toneMapping: true,
                maxLights: 5,
            },
            [QUALITY_LEVELS.MEDIUM]: {
                pixelRatio: 1,
                shadows: false,
                shadowMapSize: 512,
                antialias: true,
                toneMapping: true,
                maxLights: 3,
            },
            [QUALITY_LEVELS.LOW]: {
                pixelRatio: 1,
                shadows: false,
                shadowMapSize: 256,
                antialias: false,
                toneMapping: false,
                maxLights: 2,
            },
        };
    }

    /**
     * Call each frame to check if quality should be adjusted
     */
    update() {
        if (!this.autoAdjust) return;

        const fps = this.perfMonitor.getFPS();
        const rating = this.perfMonitor.getPerformanceRating();

        if (rating === 'poor' || rating === 'fair') {
            this.degradedFrameCount++;
            this.improvedFrameCount = 0;

            if (this.degradedFrameCount >= this.degradedThreshold) {
                this._decreaseQuality();
                this.degradedFrameCount = 0;
            }
        } else if (rating === 'excellent') {
            this.improvedFrameCount++;
            this.degradedFrameCount = 0;

            if (this.improvedFrameCount >= this.improvedThreshold) {
                this._increaseQuality();
                this.improvedFrameCount = 0;
            }
        } else {
            this.degradedFrameCount = 0;
            this.improvedFrameCount = 0;
        }
    }

    /**
     * Decrease quality one step
     */
    _decreaseQuality() {
        const levels = Object.values(QUALITY_LEVELS);
        const currentIndex = levels.indexOf(this.currentQuality);
        if (currentIndex < levels.length - 1) {
            this.setQuality(levels[currentIndex + 1]);
        }
    }

    /**
     * Increase quality one step
     */
    _increaseQuality() {
        const levels = Object.values(QUALITY_LEVELS);
        const currentIndex = levels.indexOf(this.currentQuality);
        if (currentIndex > 0) {
            this.setQuality(levels[currentIndex - 1]);
        }
    }

    /**
     * Manually set quality level
     */
    setQuality(level) {
        if (this.currentQuality === level) return;
        this.currentQuality = level;
        this._applyQualitySettings();
    }

    /**
     * Apply current quality settings to the renderer
     */
    _applyQualitySettings() {
        const settings = this.qualitySettings[this.currentQuality];
        if (!settings || !this.renderer?.renderer) return;

        const r = this.renderer.renderer;
        r.setPixelRatio(settings.pixelRatio);
        r.shadowMap.enabled = settings.shadows;
    }

    /**
     * Get current quality settings
     */
    getSettings() {
        return this.qualitySettings[this.currentQuality];
    }

    /**
     * Get current quality level name
     */
    getQualityLevel() {
        return this.currentQuality;
    }

    /**
     * Enable/disable auto quality adjustment
     */
    setAutoAdjust(enabled) {
        this.autoAdjust = enabled;
    }

    /**
     * Get a cached geometry or create and cache a new one
     */
    getGeometry(key, createFn) {
        if (!this._geometryPool.has(key)) {
            this._geometryPool.set(key, createFn());
        }
        return this._geometryPool.get(key);
    }

    /**
     * Clean up
     */
    destroy() {
        this._geometryPool.forEach(geom => geom.dispose());
        this._geometryPool.clear();
    }
}
