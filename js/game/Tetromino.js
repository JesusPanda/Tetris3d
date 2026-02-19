/**
 * Tetromino.js — 3D Tetracube Definitions & Logic
 * 
 * Defines all tetracube shapes (3D tetrominoes) and handles
 * rotation, positioning, and color management.
 */

// The 8 free tetracubes (pieces made of 4 unit cubes in 3D)
// Each piece is defined as an array of [x, y, z] offsets from origin
export const TETRACUBE_SHAPES = {
    // I-piece: straight line
    I: {
        blocks: [[0, 0, 0], [1, 0, 0], [2, 0, 0], [3, 0, 0]],
        color: 0, // index into color palette
    },
    // O-piece: 2x2 square
    O: {
        blocks: [[0, 0, 0], [1, 0, 0], [0, 0, 1], [1, 0, 1]],
        color: 1,
    },
    // T-piece: T-shape
    T: {
        blocks: [[0, 0, 0], [1, 0, 0], [2, 0, 0], [1, 0, 1]],
        color: 2,
    },
    // L-piece: L-shape
    L: {
        blocks: [[0, 0, 0], [1, 0, 0], [2, 0, 0], [2, 0, 1]],
        color: 3,
    },
    // J-piece: J-shape (mirror of L)
    J: {
        blocks: [[0, 0, 0], [1, 0, 0], [2, 0, 0], [0, 0, 1]],
        color: 4,
    },
    // S-piece: S/skew shape 
    S: {
        blocks: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [2, 0, 1]],
        color: 5,
    },
    // Z-piece: Z/skew shape (mirror of S)
    Z: {
        blocks: [[1, 0, 0], [2, 0, 0], [0, 0, 1], [1, 0, 1]],
        color: 6,
    },
    // Tower: 3D-specific - L going up
    TOWER: {
        blocks: [[0, 0, 0], [1, 0, 0], [1, 1, 0], [1, 0, 1]],
        color: 7,
    },
};

// Base color palettes (HSL values)
// Each level shifts the hue slightly and adjusts saturation/lightness
const BASE_COLORS = [
    { h: 185, s: 100, l: 55 },  // Cyan (I)
    { h: 55, s: 95, l: 55 },  // Yellow (O)
    { h: 280, s: 80, l: 55 },  // Purple (T)
    { h: 30, s: 95, l: 55 },  // Orange (L)
    { h: 220, s: 85, l: 55 },  // Blue (J)
    { h: 130, s: 80, l: 50 },  // Green (S)
    { h: 0, s: 85, l: 55 },  // Red (Z)
    { h: 320, s: 85, l: 55 },  // Pink (Tower)
];

/**
 * Get the color for a piece at a given level (Classic mode)
 * As level increases, colors shift in hue and change gradation
 */
export function getPieceColor(colorIndex, level) {
    const base = BASE_COLORS[colorIndex % BASE_COLORS.length];
    // Shift hue with level (subtle rotation through color space)
    const hueShift = ((level - 1) * 15) % 360;
    const h = (base.h + hueShift) % 360;
    // Increase saturation slightly with level, cap at 100
    const s = Math.min(100, base.s + (level - 1) * 2);
    // Brightness oscillates with level for variety
    const l = base.l + Math.sin(level * 0.5) * 8;
    return { h, s, l: Math.max(30, Math.min(75, l)) };
}

// NES Tetris-inspired level hue progression (8-level cycle)
// Blue → Green → Purple → Red → Cyan → Orange → Yellow → Pink
const LEVEL_HUES = [220, 130, 280, 0, 185, 30, 55, 320];

/**
 * Get the color for a piece in Gradient mode
 * Each level gets a distinct base hue from the NES-inspired cycle.
 * Pieces within a level get subtle hue variation for a gradient effect.
 * @param {number} colorIndex - piece type color index (0-7)
 * @param {number} level - current game level
 * @param {number} hueOffset - random hue offset chosen at game start (0-360)
 */
export function getGradientColor(colorIndex, level, hueOffset) {
    // Pick the level's base hue from the NES cycle, shifted by random offset
    const levelHue = (LEVEL_HUES[(level - 1) % LEVEL_HUES.length] + hueOffset) % 360;

    // Each piece type gets a small hue step within the level's color family
    // ±28° spread across 8 piece types keeps them in the same family
    const pieceHueStep = 7; // degrees per color index
    const h = (levelHue + (colorIndex - 3.5) * pieceHueStep) % 360;
    const hNorm = h < 0 ? h + 360 : h;

    // Vary saturation and lightness per piece for depth
    const s = 80 + (colorIndex % 3) * 7; // 80-94
    const l = 48 + (colorIndex % 4) * 6;  // 48-66

    return { h: hNorm, s: Math.min(100, s), l: Math.max(35, Math.min(70, l)) };
}

/**
 * Get the color for a piece in Random/Rainbow mode
 * Walks the entire 360° color wheel continuously.
 * Each piece advances ~8° so you get a full rainbow every ~45 pieces,
 * with noticeable color shifts every 5-10 blocks.
 * @param {number} pieceIndex - sequential piece number (0, 1, 2, ...)
 * @param {number} hueOffset - random starting hue chosen at game start (0-360)
 */
export function getRandomColor(pieceIndex, hueOffset) {
    // Walk the wheel: ~8° per piece = full cycle every 45 pieces
    const hueStep = 8;
    const h = (hueOffset + pieceIndex * hueStep) % 360;

    // High saturation, moderate lightness for vivid rainbow colors
    const s = 85 + (pieceIndex % 3) * 5;  // 85-95
    const l = 50 + (pieceIndex % 5) * 4;  // 50-66

    return { h, s: Math.min(100, s), l: Math.max(40, Math.min(68, l)) };
}

/**
 * Convert HSL to hex color string
 */
export function hslToHex(h, s, l) {
    s /= 100;
    l /= 100;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => {
        const k = (n + h / 30) % 12;
        const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
        return Math.round(255 * color).toString(16).padStart(2, '0');
    };
    return `#${f(0)}${f(8)}${f(4)}`;
}

/**
 * Convert HSL to RGB (0-1 range) for Three.js
 */
export function hslToRGB(h, s, l) {
    s /= 100;
    l /= 100;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => {
        const k = (n + h / 30) % 12;
        return l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    };
    return { r: f(0), g: f(8), b: f(4) };
}

/**
 * Tetromino class — represents an active falling piece
 */
export class Tetromino {
    constructor(type, gridWidth, gridDepth) {
        const shape = TETRACUBE_SHAPES[type];
        if (!shape) throw new Error(`Unknown tetromino type: ${type}`);

        this.type = type;
        this.colorIndex = shape.color;

        // Deep copy blocks
        this.blocks = shape.blocks.map(b => [...b]);

        // Center the piece on the grid
        this._centerOnGrid(gridWidth, gridDepth);
    }

    /**
     * Position the piece at the center-top of the grid
     */
    _centerOnGrid(gridWidth, gridDepth) {
        // Find bounding box of piece
        let minX = Infinity, maxX = -Infinity;
        let minZ = Infinity, maxZ = -Infinity;
        for (const [x, y, z] of this.blocks) {
            minX = Math.min(minX, x);
            maxX = Math.max(maxX, x);
            minZ = Math.min(minZ, z);
            maxZ = Math.max(maxZ, z);
        }

        const pieceWidth = maxX - minX + 1;
        const pieceDepth = maxZ - minZ + 1;

        // Center offset
        this.offsetX = Math.floor((gridWidth - pieceWidth) / 2) - minX;
        this.offsetY = 0; // Will be set by Game when spawning (top of grid)
        this.offsetZ = Math.floor((gridDepth - pieceDepth) / 2) - minZ;
    }

    /**
     * Get world positions of all blocks
     */
    getWorldPositions() {
        return this.blocks.map(([x, y, z]) => [
            x + this.offsetX,
            y + this.offsetY,
            z + this.offsetZ
        ]);
    }

    /**
     * Move the piece by a delta
     */
    move(dx, dy, dz) {
        this.offsetX += dx;
        this.offsetY += dy;
        this.offsetZ += dz;
    }

    /**
     * Rotate around the X axis (90 degrees)
     * [x, y, z] -> [x, -z, y]
     */
    rotateX() {
        this._rotate((x, y, z) => [x, -z, y]);
    }

    /**
     * Rotate around the Y axis (90 degrees)
     * [x, y, z] -> [z, y, -x]
     */
    rotateY() {
        this._rotate((x, y, z) => [z, y, -x]);
    }

    /**
     * Rotate around the Z axis (90 degrees)
     * [x, y, z] -> [-y, x, z]
     */
    rotateZ() {
        this._rotate((x, y, z) => [-y, x, z]);
    }

    /**
     * Internal rotation helper — rotates around center of piece
     */
    _rotate(transformFn) {
        // Find center of mass
        let cx = 0, cy = 0, cz = 0;
        for (const [x, y, z] of this.blocks) {
            cx += x; cy += y; cz += z;
        }
        cx /= this.blocks.length;
        cy /= this.blocks.length;
        cz /= this.blocks.length;

        // Rotate each block around center
        this.blocks = this.blocks.map(([x, y, z]) => {
            // Translate to origin
            let rx = x - cx;
            let ry = y - cy;
            let rz = z - cz;
            // Apply rotation
            const [nx, ny, nz] = transformFn(rx, ry, rz);
            // Translate back and round to grid
            return [
                Math.round(nx + cx),
                Math.round(ny + cy),
                Math.round(nz + cz)
            ];
        });
    }

    /**
     * Create a deep copy for testing moves
     */
    clone() {
        const copy = Object.create(Tetromino.prototype);
        copy.type = this.type;
        copy.colorIndex = this.colorIndex;
        copy.blocks = this.blocks.map(b => [...b]);
        copy.offsetX = this.offsetX;
        copy.offsetY = this.offsetY;
        copy.offsetZ = this.offsetZ;
        return copy;
    }

    /**
     * Get a random tetromino type
     */
    static randomType() {
        const types = Object.keys(TETRACUBE_SHAPES);
        return types[Math.floor(Math.random() * types.length)];
    }
}
