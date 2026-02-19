/**
 * ScoreManager.js — Scoring, Level Progression & High Scores
 */

const HIGH_SCORE_KEY = 'cubedrop_highscore';

export class ScoreManager {
    constructor() {
        this.score = 0;
        this.level = 1;
        this.linesCleared = 0;
        this.linesForNextLevel = 5; // lines needed to advance level
        this.highScore = this._loadHighScore();
        this.combo = 0;
    }

    /**
     * Calculate score for clearing layers
     * More layers at once = exponentially more points
     */
    addLayerClear(numLayers, gridWidth, gridDepth) {
        const baseCellScore = 10;
        const cellsPerLayer = gridWidth * gridDepth;

        // Multiplier for clearing multiple layers at once
        const multipliers = { 1: 1, 2: 3, 3: 5, 4: 8 };
        const multiplier = multipliers[Math.min(numLayers, 4)] || (numLayers * 2.5);

        // Combo bonus
        this.combo++;
        const comboBonus = Math.max(1, this.combo * 0.5);

        const layerScore = Math.floor(
            baseCellScore * cellsPerLayer * numLayers * multiplier * comboBonus * this.level
        );

        this.score += layerScore;
        this.linesCleared += numLayers;

        // Level progression
        if (this.linesCleared >= this.level * this.linesForNextLevel) {
            this.level++;
        }

        this._updateHighScore();

        return {
            points: layerScore,
            combo: this.combo,
            levelUp: this.linesCleared >= this.level * this.linesForNextLevel
        };
    }

    /**
     * Add score for soft/hard drops
     */
    addDropScore(distance, isHardDrop) {
        const points = isHardDrop ? distance * 2 : distance;
        this.score += points;
        this._updateHighScore();
        return points;
    }

    /**
     * Reset combo when a piece is placed without clearing lines
     */
    resetCombo() {
        this.combo = 0;
    }

    /**
     * Get the current drop speed (ms per gravity tick)
     * Speed increases with level
     */
    getDropInterval() {
        // Classic Tetris-style speed curve  
        const baseSpeed = 1000; // 1 second at level 1
        const minSpeed = 50;    // fastest possible
        const speed = Math.max(minSpeed, baseSpeed - (this.level - 1) * 60);
        return speed;
    }

    /**
     * Reset scoring for a new game
     */
    reset() {
        this.score = 0;
        this.level = 1;
        this.linesCleared = 0;
        this.combo = 0;
    }

    /**
     * Load high score from localStorage
     */
    _loadHighScore() {
        try {
            const saved = localStorage.getItem(HIGH_SCORE_KEY);
            return saved ? parseInt(saved, 10) : 0;
        } catch {
            return 0;
        }
    }

    /**
     * Update high score if current score is higher
     */
    _updateHighScore() {
        if (this.score > this.highScore) {
            this.highScore = this.score;
            try {
                localStorage.setItem(HIGH_SCORE_KEY, this.highScore.toString());
            } catch {
                // localStorage may be unavailable
            }
        }
    }
}
