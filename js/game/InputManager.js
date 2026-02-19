/**
 * InputManager.js — Keyboard & Touch Input Handling
 * 
 * Manages keyboard events, touch/click events for iPad mode,
 * and maps them to game actions.
 */

export const ACTIONS = {
    MOVE_LEFT: 'move-left',
    MOVE_RIGHT: 'move-right',
    MOVE_FORWARD: 'move-forward',
    MOVE_BACK: 'move-back',
    ROTATE_X: 'rotate-x',
    ROTATE_Y: 'rotate-y',
    ROTATE_Z: 'rotate-z',
    SOFT_DROP: 'soft-drop',
    HARD_DROP: 'hard-drop',
    PAUSE: 'pause',
    FREEZE: 'freeze',
    RESET_CAMERA: 'reset-camera',
    UNDO: 'undo',
};

export class InputManager {
    constructor() {
        this.actionQueue = [];
        this.keysDown = new Set();
        this.enabled = true;
        this.softDropActive = false;

        // Repeat handling
        this._repeatTimers = {};
        this._repeatDelay = 200; // ms before repeat starts
        this._repeatRate = 80;   // ms between repeats

        this._boundKeyDown = this._onKeyDown.bind(this);
        this._boundKeyUp = this._onKeyUp.bind(this);

        this._setupKeyboardListeners();
    }

    _setupKeyboardListeners() {
        window.addEventListener('keydown', this._boundKeyDown);
        window.addEventListener('keyup', this._boundKeyUp);
    }

    _onKeyDown(e) {
        if (!this.enabled) return;

        // Prevent default for game keys
        const gameKeys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown',
            'ArrowLeft', 'ArrowRight', 'KeyQ', 'KeyE', 'KeyR',
            'Space', 'ShiftLeft', 'ShiftRight', 'KeyF', 'KeyC'];

        if (gameKeys.includes(e.code)) {
            e.preventDefault();
        }

        if (this.keysDown.has(e.code)) return; // Already pressing
        this.keysDown.add(e.code);

        // Check for Ctrl+Z (Undo)
        if ((e.key === 'z' || e.key === 'Z') && (e.ctrlKey || e.metaKey)) {
            this.actionQueue.push(ACTIONS.UNDO);
            e.preventDefault();
            return;
        }

        const action = this._mapKeyToAction(e.code);
        if (action) {
            if (action === ACTIONS.SOFT_DROP) {
                this.softDropActive = true;
            } else if (action === ACTIONS.HARD_DROP || action === ACTIONS.PAUSE
                || action === ACTIONS.FREEZE || action === ACTIONS.RESET_CAMERA) {
                // Instant actions, no repeat
                this.actionQueue.push(action);
            } else if (action.startsWith('rotate')) {
                // Rotations: single press only, no repeat
                this.actionQueue.push(action);
            } else {
                // Movement: queue first, then set up repeat
                this.actionQueue.push(action);
                this._startRepeat(e.code, action);
            }
        }
    }

    _onKeyUp(e) {
        this.keysDown.delete(e.code);

        const action = this._mapKeyToAction(e.code);
        if (action === ACTIONS.SOFT_DROP) {
            this.softDropActive = false;
        }

        this._stopRepeat(e.code);
    }

    _mapKeyToAction(code) {
        switch (code) {
            case 'KeyA':
            case 'ArrowLeft':
                return ACTIONS.MOVE_LEFT;
            case 'KeyD':
            case 'ArrowRight':
                return ACTIONS.MOVE_RIGHT;
            case 'KeyW':
            case 'ArrowUp':
                return ACTIONS.MOVE_FORWARD;
            case 'KeyS':
            case 'ArrowDown':
                return ACTIONS.MOVE_BACK;
            case 'KeyQ':
                return ACTIONS.ROTATE_X;
            case 'KeyE':
                return ACTIONS.ROTATE_Y;
            case 'KeyR':
                return ACTIONS.ROTATE_Z;
            case 'Space':
                return ACTIONS.HARD_DROP;
            case 'ShiftLeft':
            case 'ShiftRight':
                return ACTIONS.SOFT_DROP;
            case 'KeyF':
                return ACTIONS.FREEZE;
            case 'KeyC':
                return ACTIONS.RESET_CAMERA;
            // Escape is handled globally in main.js
            default:
                return null;
        }
    }

    _startRepeat(code, action) {
        this._stopRepeat(code);
        this._repeatTimers[code] = {
            timeout: setTimeout(() => {
                this._repeatTimers[code].interval = setInterval(() => {
                    if (this.keysDown.has(code) && this.enabled) {
                        this.actionQueue.push(action);
                    }
                }, this._repeatRate);
            }, this._repeatDelay)
        };
    }

    _stopRepeat(code) {
        const timer = this._repeatTimers[code];
        if (timer) {
            clearTimeout(timer.timeout);
            clearInterval(timer.interval);
            delete this._repeatTimers[code];
        }
    }

    /**
     * Queue an action from touch controls
     */
    queueAction(action) {
        if (this.enabled) {
            this.actionQueue.push(action);
        }
    }

    /**
     * Consume all queued actions (called each game tick)
     */
    consumeActions() {
        const actions = [...this.actionQueue];
        this.actionQueue = [];
        return actions;
    }

    /**
     * Enable/disable input
     */
    setEnabled(enabled) {
        this.enabled = enabled;
        if (!enabled) {
            this.actionQueue = [];
            this.softDropActive = false;
            this.keysDown.clear();
            // Stop all repeats
            for (const code of Object.keys(this._repeatTimers)) {
                this._stopRepeat(code);
            }
        }
    }

    /**
     * Clean up event listeners
     */
    destroy() {
        window.removeEventListener('keydown', this._boundKeyDown);
        window.removeEventListener('keyup', this._boundKeyUp);
        for (const code of Object.keys(this._repeatTimers)) {
            this._stopRepeat(code);
        }
    }
}
