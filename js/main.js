/**
 * main.js — Application Entry Point
 * 
 * Bootstraps the game, connects UI elements to game systems,
 * manages menu/settings UI, and handles touch controls.
 */

import { Game, GAME_STATES } from './game/Game.js';
import { TEXTURE_MODES } from './rendering/TextureManager.js';
import { ACTIONS } from './game/InputManager.js';
import { Tetromino, TETRACUBE_SHAPES, getPieceColor, getGradientColor, getRandomColor, hslToRGB } from './game/Tetromino.js';

// ============================================
// DOM Element References
// ============================================
const elements = {
    // Loading
    loadingScreen: document.getElementById('loading-screen'),
    loaderProgress: document.getElementById('loader-progress'),

    // Main Menu
    mainMenu: document.getElementById('main-menu'),
    gridWidth: document.getElementById('grid-width'),
    gridWidthVal: document.getElementById('grid-width-val'),
    gridHeight: document.getElementById('grid-height'),
    gridHeightVal: document.getElementById('grid-height-val'),
    gridDepth: document.getElementById('grid-depth'),
    gridDepthVal: document.getElementById('grid-depth-val'),
    gridColor: document.getElementById('grid-color'),
    gridColorVal: document.getElementById('grid-color-val'),
    gpuToggle: document.getElementById('gpu-toggle'),
    gpuStatus: document.getElementById('gpu-status'),
    iPadMode: document.getElementById('ipad-mode'),
    btnStartGame: document.getElementById('btn-start-game'),
    menuHighScore: document.getElementById('menu-high-score'),

    // Texture buttons
    btnTextureClassic: document.getElementById('btn-texture-classic'),
    btnTextureBlocky: document.getElementById('btn-texture-blocky'),
    btnTextureJelly: document.getElementById('btn-texture-jelly'),

    // Color mode buttons
    btnColorClassic: document.getElementById('btn-color-classic'),
    btnColorGradient: document.getElementById('btn-color-gradient'),
    btnColorRandom: document.getElementById('btn-color-random'),

    // HUD
    hud: document.getElementById('hud'),
    hudScore: document.getElementById('hud-score'),
    hudLevel: document.getElementById('hud-level'),
    hudLines: document.getElementById('hud-lines'),
    hudFps: document.getElementById('hud-fps'),
    nextPieceCanvas: document.getElementById('next-piece-canvas'),

    // HUD Buttons
    btnPause: document.getElementById('btn-pause'),
    btnUndo: document.getElementById('btn-undo'),
    btnSettingsIngame: document.getElementById('btn-settings-ingame'),
    btnHelpIngame: document.getElementById('btn-help-ingame'),
    btnResetCamera: document.getElementById('btn-reset-camera'),

    // Touch Controls
    touchControls: document.getElementById('touch-controls'),

    // Pause
    pauseOverlay: document.getElementById('pause-overlay'),
    btnResume: document.getElementById('btn-resume'),
    btnRestart: document.getElementById('btn-restart'),
    btnQuit: document.getElementById('btn-quit'),

    // Game Over
    gameoverOverlay: document.getElementById('gameover-overlay'),
    finalScore: document.getElementById('final-score'),
    finalLevel: document.getElementById('final-level'),
    finalLines: document.getElementById('final-lines'),
    finalHighScore: document.getElementById('final-high-score'),
    btnPlayAgain: document.getElementById('btn-play-again'),
    btnMenu: document.getElementById('btn-menu'),

    // Controls Help
    controlsHelp: document.getElementById('controls-help'),
    btnCloseHelp: document.getElementById('btn-close-help'),

    // Canvas
    gameCanvas: document.getElementById('game-canvas'),
};

// ============================================
// Game Instance
// ============================================
let game = null;
let selectedTextureMode = TEXTURE_MODES.CLASSIC;
let selectedColorMode = 'classic';

// ============================================
// Initialization
// ============================================
async function init() {
    // Simulate loading progress
    await simulateLoading();

    // Create game instance
    game = new Game(elements.gameCanvas);

    // Set up UI event listeners
    setupMenuListeners();
    setupHUDListeners();
    setupTouchControls();
    setupGameCallbacks();

    // Detect GPU
    detectGPU();

    // Load high score
    updateHighScoreDisplay();

    // Show main menu
    elements.loadingScreen.classList.add('fade-out');
    setTimeout(() => {
        elements.loadingScreen.classList.add('hidden');
        elements.mainMenu.classList.remove('hidden');
    }, 800);
}

async function simulateLoading() {
    const steps = [20, 40, 60, 80, 95, 100];
    for (const step of steps) {
        elements.loaderProgress.style.width = `${step}%`;
        await new Promise(r => setTimeout(r, 150 + Math.random() * 200));
    }
}

// ============================================
// GPU Detection
// ============================================
function detectGPU() {
    const info = game.getGPUInfo();
    if (info.gpuAvailable) {
        const rendererName = info.renderer || 'WebGL Renderer';
        elements.gpuStatus.textContent = rendererName.substring(0, 30);
        elements.gpuStatus.classList.add('detected');
        elements.gpuStatus.classList.remove('not-detected');
    } else {
        elements.gpuStatus.textContent = 'Not detected';
        elements.gpuStatus.classList.add('not-detected');
        elements.gpuStatus.classList.remove('detected');
        elements.gpuToggle.checked = false;
        elements.gpuToggle.disabled = true;
    }
}

// ============================================
// Menu Event Listeners
// ============================================
function setupMenuListeners() {
    // Slider updates
    elements.gridWidth.addEventListener('input', () => {
        elements.gridWidthVal.textContent = elements.gridWidth.value;
    });
    elements.gridHeight.addEventListener('input', () => {
        elements.gridHeightVal.textContent = elements.gridHeight.value;
    });
    elements.gridDepth.addEventListener('input', () => {
        elements.gridDepthVal.textContent = elements.gridDepth.value;
    });

    // Color picker
    elements.gridColor.addEventListener('input', () => {
        elements.gridColorVal.textContent = elements.gridColor.value;
    });

    // Texture mode buttons
    const textureButtons = [elements.btnTextureClassic, elements.btnTextureBlocky, elements.btnTextureJelly];

    textureButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            textureButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            selectedTextureMode = btn.dataset.texture;
        });
    });

    // Color mode buttons
    const colorButtons = [elements.btnColorClassic, elements.btnColorGradient, elements.btnColorRandom];

    colorButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            colorButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            selectedColorMode = btn.dataset.colormode;
        });
    });

    // Start game button
    elements.btnStartGame.addEventListener('click', startGame);
}

// ============================================
// Start Game
// ============================================
function startGame() {
    // Read config from UI
    const config = {
        gridWidth: parseInt(elements.gridWidth.value),
        gridHeight: parseInt(elements.gridHeight.value),
        gridDepth: parseInt(elements.gridDepth.value),
        gridColor: elements.gridColor.value,
        textureMode: selectedTextureMode,
        colorMode: selectedColorMode,
        gpuEnabled: elements.gpuToggle.checked,
        iPadMode: elements.iPadMode.checked,
    };

    // Update game config
    game.updateConfig(config);

    // Hide menu, show HUD
    elements.mainMenu.classList.add('hidden');
    elements.hud.classList.remove('hidden');
    elements.gameoverOverlay.classList.add('hidden');
    elements.pauseOverlay.classList.add('hidden');

    // Show/hide touch controls
    if (config.iPadMode) {
        elements.touchControls.classList.remove('hidden');
    } else {
        elements.touchControls.classList.add('hidden');
    }

    // Start the game
    game.startGame();

    // Show controls help for first time (after game starts so it pauses)
    const hasSeenHelp = localStorage.getItem('cubedrop_seen_help');
    if (!hasSeenHelp) {
        elements.controlsHelp.classList.remove('hidden');
        game.togglePause();
    }
}

// ============================================
// HUD Event Listeners
// ============================================
function setupHUDListeners() {
    // Freeze/Think button — just freezes game in place, no overlay
    elements.btnPause.addEventListener('click', () => {
        if (game && game.state === GAME_STATES.PLAYING) {
            game.toggleFreeze();
        }
    });

    // Undo button
    elements.btnUndo.addEventListener('click', () => {
        if (game && game.state === GAME_STATES.PLAYING) {
            game.undo();
        }
    });

    elements.btnResume.addEventListener('click', () => {
        if (game) {
            game.resume();
            elements.pauseOverlay.classList.add('hidden');
        }
    });

    elements.btnRestart.addEventListener('click', () => {
        elements.pauseOverlay.classList.add('hidden');
        startGame();
    });

    elements.btnQuit.addEventListener('click', () => {
        elements.pauseOverlay.classList.add('hidden');
        elements.hud.classList.add('hidden');
        elements.touchControls.classList.add('hidden');
        elements.mainMenu.classList.remove('hidden');
        updateHighScoreDisplay();
        if (game) {
            game.state = GAME_STATES.MENU;
            game.inputManager.setEnabled(false);
        }
    });

    // Game Over buttons
    elements.btnPlayAgain.addEventListener('click', () => {
        elements.gameoverOverlay.classList.add('hidden');
        startGame();
    });

    elements.btnMenu.addEventListener('click', () => {
        elements.gameoverOverlay.classList.add('hidden');
        elements.hud.classList.add('hidden');
        elements.touchControls.classList.add('hidden');
        elements.mainMenu.classList.remove('hidden');
        updateHighScoreDisplay();
        if (game) {
            game.state = GAME_STATES.MENU;
        }
    });

    // Controls help
    elements.btnCloseHelp.addEventListener('click', () => {
        elements.controlsHelp.classList.add('hidden');
        localStorage.setItem('cubedrop_seen_help', 'true');
        if (game && game.state === GAME_STATES.PAUSED) {
            game.resume();
        }
    });

    // Settings in-game (opens pause with settings)
    elements.btnSettingsIngame.addEventListener('click', () => {
        if (game && game.state === GAME_STATES.PLAYING) {
            game.togglePause();
            elements.pauseOverlay.classList.remove('hidden');
        }
    });

    // Help button (?) — show controls overlay
    elements.btnHelpIngame.addEventListener('click', () => {
        if (game && (game.state === GAME_STATES.PLAYING || game.state === GAME_STATES.PAUSED)) {
            const wasPlaying = game.state === GAME_STATES.PLAYING;
            if (wasPlaying) game.togglePause();
            elements.controlsHelp.classList.remove('hidden');
        }
    });

    // Camera reset button
    elements.btnResetCamera.addEventListener('click', () => {
        if (game) {
            game.resetCamera();
        }
    });
}

// ============================================
// Touch Controls (iPad Mode)
// ============================================
function setupTouchControls() {
    const touchMap = {
        'touch-forward': ACTIONS.MOVE_FORWARD,
        'touch-back': ACTIONS.MOVE_BACK,
        'touch-left': ACTIONS.MOVE_LEFT,
        'touch-right': ACTIONS.MOVE_RIGHT,
        'touch-drop': ACTIONS.HARD_DROP,
        'touch-rotate-x': ACTIONS.ROTATE_X,
        'touch-rotate-y': ACTIONS.ROTATE_Y,
        'touch-rotate-z': ACTIONS.ROTATE_Z,
        'touch-soft-drop': ACTIONS.SOFT_DROP,
    };

    // Handle both touch and click events
    for (const [id, action] of Object.entries(touchMap)) {
        const btn = document.getElementById(id);
        if (!btn) continue;

        // Touch events
        btn.addEventListener('touchstart', (e) => {
            e.preventDefault();
            if (game && game.state === GAME_STATES.PLAYING) {
                game.inputManager.queueAction(action);
            }
        });

        // Mouse click fallback
        btn.addEventListener('mousedown', (e) => {
            e.preventDefault();
            if (game && game.state === GAME_STATES.PLAYING) {
                game.inputManager.queueAction(action);
            }
        });

        // Repeat for held buttons (directional only)
        let repeatInterval = null;
        const startRepeat = () => {
            if (action.startsWith('move-')) {
                repeatInterval = setInterval(() => {
                    if (game && game.state === GAME_STATES.PLAYING) {
                        game.inputManager.queueAction(action);
                    }
                }, 120);
            }
        };
        const stopRepeat = () => {
            clearInterval(repeatInterval);
            repeatInterval = null;
        };

        btn.addEventListener('touchstart', startRepeat);
        btn.addEventListener('touchend', stopRepeat);
        btn.addEventListener('touchcancel', stopRepeat);
        btn.addEventListener('mousedown', startRepeat);
        btn.addEventListener('mouseup', stopRepeat);
        btn.addEventListener('mouseleave', stopRepeat);
    }
}

// ============================================
// Game Callbacks
// ============================================
function setupGameCallbacks() {
    game.onScoreUpdate = (score) => {
        elements.hudScore.textContent = score.toLocaleString();
        elements.hudScore.classList.add('score-pop');
        setTimeout(() => elements.hudScore.classList.remove('score-pop'), 300);
    };

    game.onLevelUpdate = (level) => {
        elements.hudLevel.textContent = level;
    };

    game.onLinesUpdate = (lines) => {
        elements.hudLines.textContent = lines;
    };

    game.onFPSUpdate = (fps) => {
        const fpsEl = elements.hudFps.querySelector('.fps-value');
        if (fpsEl) fpsEl.textContent = fps;
    };

    game.onNextPieceUpdate = (type) => {
        drawNextPiece(type);
    };

    game.onGameOver = (stats) => {
        elements.finalScore.textContent = stats.score.toLocaleString();
        elements.finalLevel.textContent = stats.level;
        elements.finalLines.textContent = stats.lines;
        elements.finalHighScore.textContent = stats.highScore.toLocaleString();
        elements.gameoverOverlay.classList.remove('hidden');
        elements.touchControls.classList.add('hidden');
    };

    game.onFreezeUpdate = (frozen) => {
        // Toggle button icon: ⏸ when playing, ▶ when frozen
        elements.btnPause.textContent = frozen ? '▶' : '⏸';
        elements.btnPause.title = frozen ? 'Resume (F)' : 'Freeze / Think (F)';

        // Toggle active style class
        if (frozen) {
            elements.btnPause.classList.add('frozen-active');
        } else {
            elements.btnPause.classList.remove('frozen-active');
        }
    };
}

// ============================================
// Next Piece Preview
// ============================================
function drawNextPiece(type) {
    const canvas = elements.nextPieceCanvas;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;

    ctx.clearRect(0, 0, w, h);

    const shape = TETRACUBE_SHAPES[type];
    if (!shape) return;

    const blocks = shape.blocks;
    const level = game ? game.scoreManager.level : 1;
    let color;
    if (game && game.textureManager.colorMode === 'gradient') {
        color = getGradientColor(shape.color, level, game.textureManager.hueOffset);
    } else if (game && game.textureManager.colorMode === 'random') {
        // Show color for the next piece (current pieceCounter)
        color = getRandomColor(game.pieceCounter, game.textureManager.hueOffset);
    } else {
        color = getPieceColor(shape.color, level);
    }
    const rgb = hslToRGB(color.h, color.s, color.l);

    // Find bounding box
    let minX = Infinity, maxX = -Infinity;
    let minZ = Infinity, maxZ = -Infinity;
    for (const [x, y, z] of blocks) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minZ = Math.min(minZ, z);
        maxZ = Math.max(maxZ, z);
    }

    const pieceW = maxX - minX + 1;
    const pieceH = maxZ - minZ + 1;
    const cellSize = Math.min(w / (pieceW + 1), h / (pieceH + 1));
    const offsetX = (w - pieceW * cellSize) / 2;
    const offsetY = (h - pieceH * cellSize) / 2;

    // Draw blocks
    const r = Math.round(rgb.r * 255);
    const g = Math.round(rgb.g * 255);
    const b = Math.round(rgb.b * 255);

    for (const [bx, by, bz] of blocks) {
        const px = offsetX + (bx - minX) * cellSize;
        const py = offsetY + (bz - minZ) * cellSize;

        // Block fill
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(px + 1, py + 1, cellSize - 2, cellSize - 2);

        // Highlight edge
        ctx.strokeStyle = `rgba(255,255,255,0.3)`;
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 1, py + 1, cellSize - 2, cellSize - 2);

        // Inner highlight
        ctx.fillStyle = `rgba(255,255,255,0.15)`;
        ctx.fillRect(px + 2, py + 2, cellSize / 2 - 2, 3);
    }
}

// ============================================
// High Score Display
// ============================================
function updateHighScoreDisplay() {
    if (game) {
        elements.menuHighScore.textContent = game.scoreManager.highScore.toLocaleString();
    }
}

// ============================================
// Keyboard pause handling (Escape key when paused)
// ============================================
window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && game) {
        // Close controls help if open
        if (!elements.controlsHelp.classList.contains('hidden')) {
            elements.controlsHelp.classList.add('hidden');
            localStorage.setItem('cubedrop_seen_help', 'true');
            if (game.state === GAME_STATES.PAUSED) {
                game.resume();
            }
            return;
        }
        if (game.state === GAME_STATES.PAUSED) {
            game.resume();
            elements.pauseOverlay.classList.add('hidden');
        } else if (game.state === GAME_STATES.PLAYING) {
            game.togglePause();
            elements.pauseOverlay.classList.remove('hidden');
        }
    }
});

// ============================================
// Start the App
// ============================================
init().catch(err => {
    console.error('Failed to initialize game:', err);
    elements.loadingScreen.querySelector('.loader-subtitle').textContent =
        'Failed to load. Please check console.';
});
