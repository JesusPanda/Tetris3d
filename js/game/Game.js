/**
 * Game.js — Main Game Engine
 * 
 * Core game loop, state machine, and 3D scene management.
 * Connects all subsystems: grid, pieces, rendering, input, scoring.
 */

import * as THREE from 'three';
import { Grid } from './Grid.js';
import { Tetromino, getPieceColor, hslToRGB } from './Tetromino.js';
import { InputManager, ACTIONS } from './InputManager.js';
import { ScoreManager } from './ScoreManager.js';
import { Renderer } from '../rendering/Renderer.js';
import { CameraController } from '../rendering/CameraController.js';
import { TextureManager, TEXTURE_MODES } from '../rendering/TextureManager.js';
import { LightingManager } from '../rendering/LightingManager.js';
import { PerformanceMonitor } from '../optimization/PerformanceMonitor.js';
import { OptimizationManager } from '../optimization/OptimizationManager.js';

export const GAME_STATES = {
    MENU: 'menu',
    PLAYING: 'playing',
    PAUSED: 'paused',
    GAME_OVER: 'gameover',
};

export class Game {
    constructor(canvas) {
        this.canvas = canvas;
        this.state = GAME_STATES.MENU;

        // Configuration (set from menu)
        this.config = {
            gridWidth: 6,
            gridHeight: 16,
            gridDepth: 6,
            gridColor: '#00ffcc',
            textureMode: TEXTURE_MODES.CLASSIC,
            colorMode: 'classic', // 'classic' or 'gradient'
            gpuEnabled: true,
            iPadMode: false,
        };

        // Core systems
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 500);
        this.renderer = new Renderer(canvas);
        this.textureManager = new TextureManager();
        this.inputManager = new InputManager();
        this.scoreManager = new ScoreManager();
        this.perfMonitor = new PerformanceMonitor();
        this.optimizationManager = new OptimizationManager(this.renderer, this.perfMonitor);

        // Game state
        this.grid = null;
        this.currentPiece = null;
        this.nextPieceType = null;
        this.ghostPiece = null;
        this.frozen = false; // Freeze/think mode: stops gravity, allows camera orbit
        this.pieceCounter = 0; // Sequential piece count for random color mode
        this.history = []; // History stack for Undo

        // Timing
        this.lastDropTime = 0;
        this.dropInterval = 1000;
        this.animationFrameId = null;

        // 3D objects
        this.gridGroup = new THREE.Group();
        this.blocksGroup = new THREE.Group();
        this.currentPieceGroup = new THREE.Group();
        this.ghostPieceGroup = new THREE.Group();

        // Block geometry (shared/pooled)
        this.blockGeometry = new THREE.BoxGeometry(0.92, 0.92, 0.92);
        this.blockEdgesGeometry = new THREE.EdgesGeometry(this.blockGeometry);

        // UI callbacks
        this.onScoreUpdate = null;
        this.onLevelUpdate = null;
        this.onLinesUpdate = null;
        this.onGameOver = null;
        this.onFPSUpdate = null;
        this.onNextPieceUpdate = null;
        this.onFreezeUpdate = null; // Callback when freeze state changes

        // Camera/Lighting (created on game start)
        this.cameraController = null;
        this.lightingManager = null;

        // Handle resize
        this._boundResize = this._onResize.bind(this);
        window.addEventListener('resize', this._boundResize);
    }

    /**
     * Update configuration from menu settings
     */
    updateConfig(config) {
        Object.assign(this.config, config);
    }

    /**
     * Start a new game
     */
    startGame() {
        // Reset state
        this.scoreManager.reset();
        this.state = GAME_STATES.PLAYING;
        this.pieceCounter = 0;
        this.history = [];

        // Create grid
        this.grid = new Grid(this.config.gridWidth, this.config.gridHeight, this.config.gridDepth);

        // Set texture mode
        this.textureManager.setMode(this.config.textureMode);

        // Set color mode (classic or gradient with random offset)
        const hueOffset = Math.floor(Math.random() * 360);
        this.textureManager.setColorMode(this.config.colorMode, hueOffset);

        // Set GPU mode
        this.renderer.setGPUEnabled(this.config.gpuEnabled);

        // Build 3D scene
        this._buildScene();

        // Spawn first pieces
        this.nextPieceType = Tetromino.randomType();
        this._spawnPiece();

        // Update timing
        this.dropInterval = this.scoreManager.getDropInterval();
        this.lastDropTime = performance.now();

        // Enable input
        this.inputManager.setEnabled(true);

        // Start game loop
        if (this.animationFrameId) cancelAnimationFrame(this.animationFrameId);
        this._gameLoop(performance.now());

        // Update UI
        this._notifyScoreUpdate();
    }

    /**
     * Build the 3D scene (grid, lights, etc.)
     */
    _buildScene() {
        // Clear scene
        while (this.scene.children.length > 0) {
            const child = this.scene.children[0];
            this.scene.remove(child);
        }

        // Create groups
        this.gridGroup = new THREE.Group();
        this.blocksGroup = new THREE.Group();
        this.currentPieceGroup = new THREE.Group();
        this.ghostPieceGroup = new THREE.Group();

        this.scene.add(this.gridGroup);
        this.scene.add(this.blocksGroup);
        this.scene.add(this.ghostPieceGroup);
        this.scene.add(this.currentPieceGroup);

        // Build grid visualization
        this._buildGridVisualization();

        // Set up camera
        if (this.cameraController) this.cameraController.destroy();
        this.cameraController = new CameraController(
            this.camera, this.canvas,
            this.config.gridWidth, this.config.gridHeight, this.config.gridDepth
        );

        // Set up lighting
        if (this.lightingManager) this.lightingManager.destroy();
        this.lightingManager = new LightingManager(
            this.scene,
            this.config.gridWidth, this.config.gridHeight, this.config.gridDepth
        );
        this.lightingManager.setupForMode(this.config.textureMode);
    }

    /**
     * Convert game Y coordinate to 3D world Y.
     * Game: y=0 is top (spawn), y=height is bottom (floor).
     * 3D:   y=0 is bottom (floor), y=height is top (spawn).
     */
    _toWorldY(gameY) {
        return this.config.gridHeight - gameY;
    }

    /**
     * Build the 3D grid wireframe and floor
     */
    _buildGridVisualization() {
        // Clear existing
        while (this.gridGroup.children.length > 0) {
            this.gridGroup.remove(this.gridGroup.children[0]);
        }

        const w = this.config.gridWidth;
        const h = this.config.gridHeight;
        const d = this.config.gridDepth;
        const color = this.config.gridColor;

        const gridMaterial = this.textureManager.createGridMaterial(color);
        const floorMaterial = this.textureManager.createFloorMaterial(color);

        const points = [];

        // Floor grid lines (XZ plane at 3D y=0, the landing surface)
        for (let x = 0; x <= w; x++) {
            points.push(new THREE.Vector3(x, 0, 0));
            points.push(new THREE.Vector3(x, 0, d));
        }
        for (let z = 0; z <= d; z++) {
            points.push(new THREE.Vector3(0, 0, z));
            points.push(new THREE.Vector3(w, 0, z));
        }

        // Vertical edge lines (from floor y=0 to top y=h)
        const corners = [[0, 0], [w, 0], [0, d], [w, d]];
        for (const [x, z] of corners) {
            points.push(new THREE.Vector3(x, 0, z));
            points.push(new THREE.Vector3(x, h, z));
        }

        // Top opening edge lines (3D y=h, where pieces spawn)
        points.push(new THREE.Vector3(0, h, 0), new THREE.Vector3(w, h, 0));
        points.push(new THREE.Vector3(0, h, 0), new THREE.Vector3(0, h, d));
        points.push(new THREE.Vector3(w, h, 0), new THREE.Vector3(w, h, d));
        points.push(new THREE.Vector3(0, h, d), new THREE.Vector3(w, h, d));

        // Side grid lines for better depth perception
        for (let y = 0; y <= h; y += 2) {
            // Back wall
            points.push(new THREE.Vector3(0, y, 0), new THREE.Vector3(w, y, 0));
            // Left wall  
            points.push(new THREE.Vector3(0, y, 0), new THREE.Vector3(0, y, d));
        }

        const lineGeometry = new THREE.BufferGeometry().setFromPoints(points);
        const gridLines = new THREE.LineSegments(lineGeometry, gridMaterial);
        this.gridGroup.add(gridLines);

        // Floor plane (at 3D y=0)
        const floorGeometry = new THREE.PlaneGeometry(w, d);
        const floor = new THREE.Mesh(floorGeometry, floorMaterial);
        floor.rotation.x = -Math.PI / 2;
        floor.position.set(w / 2, 0, d / 2);
        if (this.config.textureMode !== TEXTURE_MODES.CLASSIC) {
            floor.receiveShadow = true;
        }
        this.gridGroup.add(floor);
    }

    /**
     * Spawn a new piece at the top-center of the grid
     */
    _spawnPiece() {
        const type = this.nextPieceType;
        this.nextPieceType = Tetromino.randomType();

        this.currentPiece = new Tetromino(type, this.config.gridWidth, this.config.gridDepth);
        // Set Y offset to 0 (top of grid)
        this.currentPiece.offsetY = 0;

        // In random mode, override colorIndex with sequential piece number
        if (this.config.colorMode === 'random') {
            this.currentPiece.colorIndex = this.pieceCounter;
        }
        this.pieceCounter++;

        // Check if piece can be placed (game over condition)
        if (!this.grid.canPlace(this.currentPiece)) {
            this._gameOver();
            return;
        }

        // Update 3D representation
        this._updateCurrentPieceVisual();
        this._updateGhostPiece();

        // Notify next piece update
        if (this.onNextPieceUpdate) {
            this.onNextPieceUpdate(this.nextPieceType);
        }
    }

    /**
     * Main game loop
     */
    _gameLoop(timestamp) {
        this.animationFrameId = requestAnimationFrame((t) => this._gameLoop(t));

        this.perfMonitor.beginFrame();

        if (this.state === GAME_STATES.PLAYING) {
            // Process input (always, even when frozen, to handle unfreeze/camera reset)
            this._processInput();

            // Only run gravity when NOT frozen
            if (!this.frozen) {
                const dropInterval = this.inputManager.softDropActive
                    ? Math.max(30, this.dropInterval / 10)
                    : this.dropInterval;

                if (timestamp - this.lastDropTime >= dropInterval) {
                    this._dropPiece();
                    this.lastDropTime = timestamp;
                }
            }
        }

        // Update camera
        if (this.cameraController) {
            this.cameraController.update();
        }

        // Render
        this.renderer.render(this.scene, this.camera);

        // Performance monitoring
        this.perfMonitor.endFrame();
        this.optimizationManager.update();

        // Update FPS display
        if (this.onFPSUpdate && this.perfMonitor.totalFrames % 10 === 0) {
            this.onFPSUpdate(this.perfMonitor.getFPS());
        }
    }

    /**
     * Process queued input actions
     */
    _processInput() {
        const actions = this.inputManager.consumeActions();

        for (const action of actions) {
            // Freeze and camera reset always work, even when frozen
            if (action === ACTIONS.FREEZE) {
                this.toggleFreeze();
                continue;
            }
            if (action === ACTIONS.RESET_CAMERA) {
                this.resetCamera();
                continue;
            }
            if (action === ACTIONS.UNDO) {
                this.undo();
                continue;
            }

            // Skip gameplay actions when frozen
            if (this.frozen) continue;

            switch (action) {
                case ACTIONS.MOVE_LEFT:
                    this._tryMove(-1, 0, 0);
                    break;
                case ACTIONS.MOVE_RIGHT:
                    this._tryMove(1, 0, 0);
                    break;
                case ACTIONS.MOVE_FORWARD:
                    this._tryMove(0, 0, -1);
                    break;
                case ACTIONS.MOVE_BACK:
                    this._tryMove(0, 0, 1);
                    break;
                case ACTIONS.ROTATE_X:
                    this._tryRotate('x');
                    break;
                case ACTIONS.ROTATE_Y:
                    this._tryRotate('y');
                    break;
                case ACTIONS.ROTATE_Z:
                    this._tryRotate('z');
                    break;
                case ACTIONS.HARD_DROP:
                    this._hardDrop();
                    break;
            }
        }
    }

    /**
     * Try to move the current piece
     */
    _tryMove(dx, dy, dz) {
        if (!this.currentPiece) return false;

        const test = this.currentPiece.clone();
        test.move(dx, dy, dz);

        if (this.grid.canPlace(test)) {
            this.currentPiece.move(dx, dy, dz);
            this._updateCurrentPieceVisual();
            this._updateGhostPiece();
            return true;
        }
        return false;
    }

    /**
     * Try to rotate the current piece
     */
    _tryRotate(axis) {
        if (!this.currentPiece) return false;

        const test = this.currentPiece.clone();

        switch (axis) {
            case 'x': test.rotateX(); break;
            case 'y': test.rotateY(); break;
            case 'z': test.rotateZ(); break;
        }

        // Try rotation in place
        if (this.grid.canPlace(test)) {
            switch (axis) {
                case 'x': this.currentPiece.rotateX(); break;
                case 'y': this.currentPiece.rotateY(); break;
                case 'z': this.currentPiece.rotateZ(); break;
            }
            this._updateCurrentPieceVisual();
            this._updateGhostPiece();
            return true;
        }

        // Wall kick: try shifting by 1 in each direction
        const kicks = [
            [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1],
            [0, -1, 0], [0, 1, 0],
            [1, 0, 1], [-1, 0, -1], [1, 0, -1], [-1, 0, 1],
        ];

        for (const [kx, ky, kz] of kicks) {
            const kickTest = test.clone();
            kickTest.move(kx, ky, kz);
            if (this.grid.canPlace(kickTest)) {
                switch (axis) {
                    case 'x': this.currentPiece.rotateX(); break;
                    case 'y': this.currentPiece.rotateY(); break;
                    case 'z': this.currentPiece.rotateZ(); break;
                }
                this.currentPiece.move(kx, ky, kz);
                this._updateCurrentPieceVisual();
                this._updateGhostPiece();
                return true;
            }
        }

        return false;
    }

    /**
     * Drop the piece one step (gravity)
     */
    _dropPiece() {
        if (!this.currentPiece) return;

        if (!this._tryMove(0, 1, 0)) {
            // Can't move down — place the piece
            this._placePiece();
        }
    }

    /**
     * Hard drop — instantly drop to bottom
     */
    _hardDrop() {
        if (!this.currentPiece) return;

        const dropDistance = this.grid.getDropPosition(this.currentPiece);
        if (dropDistance > 0) {
            this.currentPiece.move(0, dropDistance, 0);
            this.scoreManager.addDropScore(dropDistance, true);
            this._notifyScoreUpdate();
        }
        this._placePiece();
    }

    /**
     * Place the current piece on the grid
     */
    _placePiece() {
        if (!this.currentPiece) return;

        // Save state before placing
        this.saveState();

        // Freeze piece into grid
        this.grid.place(this.currentPiece, this.scoreManager.level);

        // Check for completed layers
        const clearedLayers = this.grid.checkAndClearLayers();

        if (clearedLayers.length > 0) {
            const result = this.scoreManager.addLayerClear(
                clearedLayers.length,
                this.config.gridWidth,
                this.config.gridDepth
            );
            this.dropInterval = this.scoreManager.getDropInterval();
        } else {
            this.scoreManager.resetCombo();
        }

        // Update placed blocks visual
        this._updatePlacedBlocksVisual();

        // Notify UI
        this._notifyScoreUpdate();

        // Spawn next piece
        this._spawnPiece();
    }

    /**
     * Update the 3D visual of the current falling piece
     */
    _updateCurrentPieceVisual() {
        // Clear current group with optimized disposal
        if (this.currentPieceGroup.children.length > 0) {
            const materialsToDispose = new Set();
            while (this.currentPieceGroup.children.length > 0) {
                const child = this.currentPieceGroup.children[0];
                this.currentPieceGroup.remove(child);
                if (child.material) materialsToDispose.add(child.material);
            }
            materialsToDispose.forEach(mat => mat.dispose());
        }

        if (!this.currentPiece) return;

        const positions = this.currentPiece.getWorldPositions();
        // createBlockMaterial already returns a clone, no need to clone again for each block
        const material = this.textureManager.createBlockMaterial(
            this.currentPiece.colorIndex, this.scoreManager.level
        );

        // Pre-create edge material if needed
        let edgeMat = null;
        if (this.config.textureMode === TEXTURE_MODES.CLASSIC) {
            edgeMat = this.textureManager.createEdgeMaterial(
                this.currentPiece.colorIndex, this.scoreManager.level
            );
        }

        for (const [x, y, z] of positions) {
            const mesh = new THREE.Mesh(this.blockGeometry, material);
            mesh.position.set(x + 0.5, this._toWorldY(y) - 0.5, z + 0.5);
            if (this.config.textureMode !== TEXTURE_MODES.CLASSIC) {
                mesh.castShadow = true;
            }
            this.currentPieceGroup.add(mesh);

            // Add edges for definition
            if (edgeMat) {
                const edges = new THREE.LineSegments(this.blockEdgesGeometry, edgeMat);
                edges.position.copy(mesh.position);
                this.currentPieceGroup.add(edges);
            }
        }
    }

    /**
     * Update ghost piece (drop preview)
     */
    _updateGhostPiece() {
        // Clear ghost group with optimized disposal
        if (this.ghostPieceGroup.children.length > 0) {
            const materialsToDispose = new Set();
            while (this.ghostPieceGroup.children.length > 0) {
                const child = this.ghostPieceGroup.children[0];
                this.ghostPieceGroup.remove(child);
                if (child.material) materialsToDispose.add(child.material);
            }
            materialsToDispose.forEach(mat => mat.dispose());
        }

        if (!this.currentPiece) return;

        const dropDistance = this.grid.getDropPosition(this.currentPiece);
        if (dropDistance <= 0) return;

        const ghostMaterial = this.textureManager.createGhostMaterial(
            this.currentPiece.colorIndex, this.scoreManager.level
        );

        const positions = this.currentPiece.getWorldPositions();
        for (const [x, y, z] of positions) {
            const mesh = new THREE.Mesh(this.blockGeometry, ghostMaterial);
            mesh.position.set(x + 0.5, this._toWorldY(y + dropDistance) - 0.5, z + 0.5);
            this.ghostPieceGroup.add(mesh);
        }
    }

    /**
     * Rebuild all placed blocks visual from grid data
     */
    _updatePlacedBlocksVisual() {
        // Clear existing with optimized disposal
        if (this.blocksGroup.children.length > 0) {
            const materialsToDispose = new Set();
            while (this.blocksGroup.children.length > 0) {
                const child = this.blocksGroup.children[0];
                this.blocksGroup.remove(child);
                if (child.material) materialsToDispose.add(child.material);
            }
            materialsToDispose.forEach(mat => mat.dispose());
        }

        const filledCells = this.grid.getFilledCells();
        const materialCache = new Map();
        const edgeMaterialCache = new Map();

        for (const cell of filledCells) {
            const cacheKey = `${cell.colorIndex}_${cell.level}`;

            let material = materialCache.get(cacheKey);
            if (!material) {
                material = this.textureManager.createBlockMaterial(cell.colorIndex, cell.level);
                materialCache.set(cacheKey, material);
            }

            const mesh = new THREE.Mesh(this.blockGeometry, material);
            mesh.position.set(cell.x + 0.5, this._toWorldY(cell.y) - 0.5, cell.z + 0.5);
            if (this.config.textureMode !== TEXTURE_MODES.CLASSIC) {
                mesh.castShadow = true;
                mesh.receiveShadow = true;
            }
            this.blocksGroup.add(mesh);

            // Add edges for classic mode
            if (this.config.textureMode === TEXTURE_MODES.CLASSIC) {
                let edgeMat = edgeMaterialCache.get(cacheKey);
                if (!edgeMat) {
                    edgeMat = this.textureManager.createEdgeMaterial(cell.colorIndex, cell.level);
                    edgeMaterialCache.set(cacheKey, edgeMat);
                }
                const edges = new THREE.LineSegments(this.blockEdgesGeometry, edgeMat);
                edges.position.copy(mesh.position);
                this.blocksGroup.add(edges);
            }
        }
    }

    /**
     * Handle game over
     */
    _gameOver() {
        this.state = GAME_STATES.GAME_OVER;
        this.inputManager.setEnabled(false);

        if (this.onGameOver) {
            this.onGameOver({
                score: this.scoreManager.score,
                level: this.scoreManager.level,
                lines: this.scoreManager.linesCleared,
                highScore: this.scoreManager.highScore,
            });
        }
    }

    /**
     * Toggle pause
     */
    togglePause() {
        if (this.state === GAME_STATES.PLAYING) {
            this.state = GAME_STATES.PAUSED;
            this.inputManager.setEnabled(false);
        } else if (this.state === GAME_STATES.PAUSED) {
            this.state = GAME_STATES.PLAYING;
            this.inputManager.setEnabled(true);
            this.lastDropTime = performance.now();
        }
    }

    /**
     * Resume from pause
     */
    resume() {
        if (this.state === GAME_STATES.PAUSED) {
            this.state = GAME_STATES.PLAYING;
            this.frozen = false; // Also unfreeze when resuming
            this.inputManager.setEnabled(true);
            this.lastDropTime = performance.now();
        }
    }

    /**
     * Toggle freeze/think mode — stops gravity but keeps camera orbit alive
     */
    toggleFreeze() {
        this.frozen = !this.frozen;
        if (!this.frozen) {
            // Reset drop timer so piece doesn't immediately fall after unfreeze
            this.lastDropTime = performance.now();
        }
        if (this.onFreezeUpdate) {
            this.onFreezeUpdate(this.frozen);
        }
    }

    /**
     * Reset camera to the default spawn position
     */
    resetCamera() {
        if (this.cameraController) {
            this.cameraController.reset();
        }
    }

    /**
     * Update grid color
     */
    updateGridColor(color) {
        this.config.gridColor = color;
        this._buildGridVisualization();
    }

    /**
     * Update texture mode
     */
    updateTextureMode(mode) {
        this.config.textureMode = mode;
        this.textureManager.setMode(mode);
        this.textureManager.clearCache();

        if (this.lightingManager) {
            this.lightingManager.setupForMode(mode);
        }

        // Rebuild visuals
        this._buildGridVisualization();
        if (this.grid) {
            this._updatePlacedBlocksVisual();
            this._updateCurrentPieceVisual();
            this._updateGhostPiece();
        }
    }

    /**
     * Notify UI of score updates
     */
    _notifyScoreUpdate() {
        if (this.onScoreUpdate) this.onScoreUpdate(this.scoreManager.score);
        if (this.onLevelUpdate) this.onLevelUpdate(this.scoreManager.level);
        if (this.onLinesUpdate) this.onLinesUpdate(this.scoreManager.linesCleared);
    }

    /**
     * Handle window resize
     */
    _onResize() {
        if (this.cameraController) {
            this.cameraController.onResize(window.innerWidth, window.innerHeight);
        }
    }

    /**
     * Get GPU info for display
     */
    getGPUInfo() {
        return this.renderer.getInfo();
    }

    /**
     * Save current game state for Undo
     */
    saveState() {
        // Limit history size if needed, but modern memory handles a lot
        this.history.push({
            grid: this.grid.clone(),
            score: this.scoreManager.score,
            level: this.scoreManager.level,
            lines: this.scoreManager.linesCleared,
            combo: this.scoreManager.combo,
            pieceCounter: this.pieceCounter,
            // Save current piece TYPE (to respawn it) and next piece
            currentPieceType: this.currentPiece.type,
            nextPieceType: this.nextPieceType
        });
    }

    /**
     * Undo last move (Ctrl+Z)
     */
    undo() {
        if (this.history.length === 0) return;

        const state = this.history.pop();

        // Restore Grid
        this.grid = state.grid;

        // Restore ScoreManager
        this.scoreManager.score = state.score;
        this.scoreManager.level = state.level;
        this.scoreManager.linesCleared = state.lines;
        this.scoreManager.combo = state.combo;

        // Restore Piece Counter
        this.pieceCounter = state.pieceCounter;

        // Restore Next Piece (so sequence is preserved)
        this.nextPieceType = state.nextPieceType;

        // Respawn the PREVIOUS piece (the one that was just falling/placed)
        // state.currentPieceType holds the type of the piece that was falling when we saved
        const type = state.currentPieceType;
        this.currentPiece = new Tetromino(type, this.config.gridWidth, this.config.gridDepth);
        this.currentPiece.offsetY = 0; // Spawn at top again

        // Handle random color mode index override if needed
        if (this.config.colorMode === 'random') {
            // The pieceCounter was restored to what it was BEFORE placement
            // But we need the counter for THIS piece.
            // Wait. saveState() saved pieceCounter.
            // In _spawnPiece (which was essentially undone), counter was incremented.
            // So restoring pieceCounter puts us back to the count FOR this piece.
            this.currentPiece.colorIndex = this.pieceCounter;
        }

        // Update Visuals
        this._updateCurrentPieceVisual();
        this._updateGhostPiece();
        this._updatePlacedBlocksVisual(); // Rebuild entire grid mesh
        this._notifyScoreUpdate(); // Update HUD
        if (this.onNextPieceUpdate) {
            this.onNextPieceUpdate(this.nextPieceType);
        }
    }

    /**
     * Clean up everything
     */
    destroy() {
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
        }
        window.removeEventListener('resize', this._boundResize);

        this.inputManager.destroy();
        this.renderer.destroy();
        if (this.cameraController) this.cameraController.destroy();
        if (this.lightingManager) this.lightingManager.destroy();
        this.textureManager.destroy();
        this.optimizationManager.destroy();

        this.blockGeometry.dispose();
        this.blockEdgesGeometry.dispose();
    }
}
