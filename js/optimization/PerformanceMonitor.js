/**
 * PerformanceMonitor.js — FPS Tracking & Performance Metrics
 * 
 * Monitors frame rate with rolling average, tracks frame times,
 * and provides data for adaptive quality decisions.
 */

export class PerformanceMonitor {
    constructor() {
        this.fps = 60;
        this.frameTime = 16.67; // ms
        this.frameTimes = [];
        this.maxSamples = 60;
        this.lastFrameTime = performance.now();
        this.totalFrames = 0;

        // Performance thresholds
        this.thresholds = {
            excellent: 55,   // Above 55 FPS
            good: 40,        // 40-55 FPS
            fair: 25,        // 25-40 FPS
            poor: 0,         // Below 25 FPS
        };

        // Stats tracking
        this.stats = {
            minFps: Infinity,
            maxFps: 0,
            avgFps: 60,
            drawCalls: 0,
            triangles: 0,
            memoryUsed: 0,
        };
    }

    /**
     * Call at the start of each frame
     */
    beginFrame() {
        this._frameStart = performance.now();
    }

    /**
     * Call at the end of each frame
     */
    endFrame() {
        const now = performance.now();
        const dt = now - this.lastFrameTime;
        this.lastFrameTime = now;
        this.totalFrames++;

        if (dt > 0) {
            this.frameTime = dt;
            this.frameTimes.push(dt);

            if (this.frameTimes.length > this.maxSamples) {
                this.frameTimes.shift();
            }

            // Calculate rolling average FPS
            const avgFrameTime = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
            this.fps = Math.round(1000 / avgFrameTime);

            // Update stats
            this.stats.minFps = Math.min(this.stats.minFps, this.fps);
            this.stats.maxFps = Math.max(this.stats.maxFps, this.fps);
            this.stats.avgFps = this.fps;
        }
    }

    /**
     * Update renderer stats (drawcalls, triangles)
     */
    updateRendererStats(rendererInfo) {
        if (rendererInfo) {
            this.stats.drawCalls = rendererInfo.render?.calls || 0;
            this.stats.triangles = rendererInfo.render?.triangles || 0;
        }
    }

    /**
     * Get performance rating
     */
    getPerformanceRating() {
        if (this.fps >= this.thresholds.excellent) return 'excellent';
        if (this.fps >= this.thresholds.good) return 'good';
        if (this.fps >= this.thresholds.fair) return 'fair';
        return 'poor';
    }

    /**
     * Check if performance is degraded (for auto-quality adjustment)
     */
    isPerformanceDegraded() {
        return this.fps < this.thresholds.good;
    }

    /**
     * Get current FPS
     */
    getFPS() {
        return this.fps;
    }

    /**
     * Get detailed stats
     */
    getStats() {
        return { ...this.stats, fps: this.fps, frameTime: this.frameTime };
    }

    /**
     * Reset stats (for new game)
     */
    reset() {
        this.frameTimes = [];
        this.stats.minFps = Infinity;
        this.stats.maxFps = 0;
        this.totalFrames = 0;
    }
}
