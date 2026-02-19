/**
 * Renderer.js — Three.js Renderer Setup & GPU Management
 * 
 * Handles WebGL renderer creation, GPU detection,
 * and quality toggling.
 */

import * as THREE from 'three';

export class Renderer {
    constructor(canvas) {
        this.canvas = canvas;
        this.gpuAvailable = false;
        this.gpuEnabled = true;
        this.gpuInfo = null;

        this._createRenderer();
        this._detectGPU();
    }

    _createRenderer() {
        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true,
            alpha: false,
            powerPreference: 'high-performance',
        });

        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setClearColor(0x000000, 1);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.2;

        // Handle resize
        this._boundResize = this._onResize.bind(this);
        window.addEventListener('resize', this._boundResize);
    }

    _detectGPU() {
        const gl = this.renderer.getContext();

        if (gl) {
            this.gpuAvailable = true;

            // Try to get GPU info
            const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
            if (debugInfo) {
                const vendor = gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL);
                const renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
                this.gpuInfo = {
                    vendor,
                    renderer,
                    isDiscrete: this._isDiscreteGPU(renderer)
                };
            }

            // Check capabilities
            this.gpuInfo = {
                ...this.gpuInfo,
                maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE),
                maxViewportDims: gl.getParameter(gl.MAX_VIEWPORT_DIMS),
                webgl2: gl instanceof WebGL2RenderingContext,
            };
        }
    }

    _isDiscreteGPU(rendererString) {
        if (!rendererString) return false;
        const lower = rendererString.toLowerCase();
        return lower.includes('nvidia') ||
            lower.includes('radeon') ||
            lower.includes('geforce') ||
            lower.includes('rtx') ||
            lower.includes('gtx');
    }

    /**
     * Set GPU acceleration on/off (adjusts rendering quality)
     */
    setGPUEnabled(enabled) {
        this.gpuEnabled = enabled;

        if (enabled) {
            this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
            this.renderer.shadowMap.enabled = true;
            this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
            this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
            this.renderer.toneMappingExposure = 1.2;
        } else {
            this.renderer.setPixelRatio(1);
            this.renderer.shadowMap.enabled = false;
            this.renderer.toneMapping = THREE.NoToneMapping;
        }
    }

    /**
     * Render the scene
     */
    render(scene, camera) {
        this.renderer.render(scene, camera);
    }

    _onResize() {
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    /**
     * Get renderer info for optimization decisions
     */
    getInfo() {
        return {
            ...this.gpuInfo,
            gpuAvailable: this.gpuAvailable,
            gpuEnabled: this.gpuEnabled,
        };
    }

    destroy() {
        window.removeEventListener('resize', this._boundResize);
        this.renderer.dispose();
    }
}
