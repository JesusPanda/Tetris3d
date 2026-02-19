/**
 * Grid.js — 3D Grid Data Structure
 * 
 * Manages the 3D grid state (placed blocks), collision detection,
 * and layer clearing logic.
 */

export class Grid {
    constructor(width, height, depth) {
        this.width = width;
        this.height = height;
        this.depth = depth;

        // 3D array: grid[y][z][x] = null or { colorIndex, level }
        this.cells = this._createEmptyGrid();
    }

    /**
     * Create a deep copy of the grid
     */
    clone() {
        const newGrid = new Grid(this.width, this.height, this.depth);
        // Deep copy cells
        for (let y = 0; y < this.height; y++) {
            for (let z = 0; z < this.depth; z++) {
                for (let x = 0; x < this.width; x++) {
                    const cell = this.cells[y][z][x];
                    if (cell) {
                        newGrid.cells[y][z][x] = { ...cell };
                    }
                }
            }
        }
        return newGrid;
    }

    _createEmptyGrid() {
        const grid = [];
        for (let y = 0; y < this.height; y++) {
            const layer = [];
            for (let z = 0; z < this.depth; z++) {
                const row = [];
                for (let x = 0; x < this.width; x++) {
                    row.push(null);
                }
                layer.push(row);
            }
            grid.push(layer);
        }
        return grid;
    }

    /**
     * Check if a position is within bounds
     */
    isInBounds(x, y, z) {
        return x >= 0 && x < this.width &&
            y >= 0 && y < this.height &&
            z >= 0 && z < this.depth;
    }

    /**
     * Check if a position is empty
     */
    isEmpty(x, y, z) {
        if (!this.isInBounds(x, y, z)) return false;
        return this.cells[y][z][x] === null;
    }

    /**
     * Get cell value
     */
    getCell(x, y, z) {
        if (!this.isInBounds(x, y, z)) return undefined;
        return this.cells[y][z][x];
    }

    /**
     * Set cell value
     */
    setCell(x, y, z, value) {
        if (!this.isInBounds(x, y, z)) return;
        this.cells[y][z][x] = value;
    }

    /**
     * Check if a tetromino can be placed at its current position
     */
    canPlace(tetromino) {
        const positions = tetromino.getWorldPositions();
        for (const [x, y, z] of positions) {
            if (!this.isInBounds(x, y, z)) return false;
            if (this.cells[y][z][x] !== null) return false;
        }
        return true;
    }

    /**
     * Place a tetromino on the grid (freeze it)
     */
    place(tetromino, level) {
        const positions = tetromino.getWorldPositions();
        for (const [x, y, z] of positions) {
            if (this.isInBounds(x, y, z)) {
                this.cells[y][z][x] = {
                    colorIndex: tetromino.colorIndex,
                    level: level
                };
            }
        }
    }

    /**
     * Check for and clear complete layers (horizontal XZ planes)
     * Returns array of cleared layer Y indices
     */
    checkAndClearLayers() {
        const clearedLayers = [];

        // Find all complete layers
        for (let y = 0; y < this.height; y++) {
            if (this._isLayerComplete(y)) {
                clearedLayers.push(y);
            }
        }

        if (clearedLayers.length > 0) {
            // Rebuild grid: keep non-cleared layers, add empty ones on top
            const clearedSet = new Set(clearedLayers);
            const keptLayers = [];

            for (let y = 0; y < this.height; y++) {
                if (!clearedSet.has(y)) {
                    keptLayers.push(this.cells[y]);
                }
            }

            // Add empty layers at the top (y=0 is top)
            const numCleared = clearedLayers.length;
            const newCells = [];
            for (let i = 0; i < numCleared; i++) {
                const emptyLayer = [];
                for (let z = 0; z < this.depth; z++) {
                    const row = [];
                    for (let x = 0; x < this.width; x++) {
                        row.push(null);
                    }
                    emptyLayer.push(row);
                }
                newCells.push(emptyLayer);
            }

            this.cells = [...newCells, ...keptLayers];
        }

        return clearedLayers;
    }

    /**
     * Check if a horizontal layer is completely filled
     */
    _isLayerComplete(y) {
        for (let z = 0; z < this.depth; z++) {
            for (let x = 0; x < this.width; x++) {
                if (this.cells[y][z][x] === null) return false;
            }
        }
        return true;
    }

    /**
     * Check if the grid is topped out (any cell in y=0 is filled)
     */
    isTopOut() {
        for (let z = 0; z < this.depth; z++) {
            for (let x = 0; x < this.width; x++) {
                if (this.cells[0][z][x] !== null) return true;
            }
        }
        return false;
    }

    /**
     * Get all filled cells with their positions and data
     */
    getFilledCells() {
        const cells = [];
        for (let y = 0; y < this.height; y++) {
            for (let z = 0; z < this.depth; z++) {
                for (let x = 0; x < this.width; x++) {
                    const cell = this.cells[y][z][x];
                    if (cell !== null) {
                        cells.push({ x, y, z, ...cell });
                    }
                }
            }
        }
        return cells;
    }

    /**
     * Reset the grid
     */
    reset() {
        this.cells = this._createEmptyGrid();
    }

    /**
     * Get the Y position where a piece would land (for ghost piece)
     */
    getDropPosition(tetromino) {
        const test = tetromino.clone();
        let dropDistance = 0;

        while (true) {
            test.move(0, 1, 0);
            if (!this.canPlace(test)) {
                break;
            }
            dropDistance++;
        }

        return dropDistance;
    }
}
