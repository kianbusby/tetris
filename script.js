// Game constants
const BOARD_WIDTH = 10;
const BOARD_HEIGHT = 20;
const BLOCK_SIZE = 30;

// Tetris pieces (tetrominoes)
const PIECES = [
    // I piece
    {
        shape: [
            [1, 1, 1, 1]
        ],
        color: '#00f5ff'
    },
    // O piece
    {
        shape: [
            [1, 1],
            [1, 1]
        ],
        color: '#ffff00'
    },
    // T piece
    {
        shape: [
            [0, 1, 0],
            [1, 1, 1]
        ],
        color: '#a000f0'
    },
    // S piece
    {
        shape: [
            [0, 1, 1],
            [1, 1, 0]
        ],
        color: '#00f000'
    },
    // Z piece
    {
        shape: [
            [1, 1, 0],
            [0, 1, 1]
        ],
        color: '#f00000'
    },
    // J piece
    {
        shape: [
            [1, 0, 0],
            [1, 1, 1]
        ],
        color: '#0000f0'
    },
    // L piece
    {
        shape: [
            [0, 0, 1],
            [1, 1, 1]
        ],
        color: '#ff7f00'
    }
];

class TetrisGame {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.board = Array(BOARD_HEIGHT).fill().map(() => Array(BOARD_WIDTH).fill(0));
        this.currentPiece = null;
        this.nextPiece = null;
        this.score = 0;
        this.level = 1;
        this.lines = 0;
        this.gameRunning = false;
        this.gamePaused = false;
        this.dropTime = 0;
        this.dropInterval = 1000; // 1 second initially
        
        // Performance optimizations
        this.lastFrameTime = 0;
        this.targetFPS = 60;
        this.frameInterval = 1000 / this.targetFPS;
        this.needsRedraw = true;
        this.ghostY = 0;
        this.ghostCalculated = false;
        
        // Pre-calculate common values
        this.blockSize = BLOCK_SIZE;
        this.canvasWidth = this.canvas.width;
        this.canvasHeight = this.canvas.height;
        
        this.init();
    }

    init() {
        this.spawnPiece();
        this.updateDisplay();
        this.gameLoop();
        this.setupEventListeners();
        this.setupFocus();
    }

    setupEventListeners() {
        document.addEventListener('keydown', (e) => {
            if (!this.gameRunning || this.gamePaused) return;
            
            switch(e.code) {
                case 'ArrowLeft':
                    e.preventDefault();
                    this.movePiece(-1, 0);
                    break;
                case 'ArrowRight':
                    e.preventDefault();
                    this.movePiece(1, 0);
                    break;
                case 'ArrowDown':
                    e.preventDefault();
                    this.movePiece(0, 1);
                    break;
                case 'ArrowUp':
                    e.preventDefault();
                    this.rotatePiece();
                    break;
                case 'Space':
                    e.preventDefault();
                    this.hardDrop();
                    break;
                case 'KeyP':
                    e.preventDefault();
                    this.togglePause();
                    break;
            }
        });

        document.getElementById('restartBtn').addEventListener('click', () => {
            this.restart();
        });
        
        // Mobile swipe controls
        this.setupMobileSwipeControls();
    }

    setupFocus() {
        // Make canvas focusable and focus it
        this.canvas.setAttribute('tabindex', '0');
        this.canvas.focus();
        
        // Re-focus canvas when clicked
        this.canvas.addEventListener('click', () => {
            this.canvas.focus();
        });
        
        // Re-focus canvas when game restarts
        this.canvas.addEventListener('blur', () => {
            if (this.gameRunning) {
                setTimeout(() => this.canvas.focus(), 100);
            }
        });
    }

    setupMobileSwipeControls() {
        // Enhanced swipe controls for mobile
        this.setupTouchEvents();
        
        // Add double-tap to pause (separate from swipe detection)
        this.setupDoubleTapPause();
    }

    setupTouchEvents() {
        // Improved touch controls with better event handling
        let touchStartX = 0;
        let touchStartY = 0;
        let touchStartTime = 0;
        let touchMoved = false;
        let isHandlingTouch = false;
        
        // Touch start - always prevent default to avoid scrolling
        this.canvas.addEventListener('touchstart', (e) => {
            if (this.gameRunning && !this.gamePaused && e.touches.length === 1) {
                const touch = e.touches[0];
                touchStartX = touch.clientX;
                touchStartY = touch.clientY;
                touchStartTime = Date.now();
                touchMoved = false;
                isHandlingTouch = true;
                
                e.preventDefault();
                e.stopPropagation();
            }
        }, { passive: false, capture: true });
        
        // Touch move - track movement
        this.canvas.addEventListener('touchmove', (e) => {
            if (this.gameRunning && !this.gamePaused && isHandlingTouch && e.touches.length === 1) {
                const touch = e.touches[0];
                const deltaX = touch.clientX - touchStartX;
                const deltaY = touch.clientY - touchStartY;
                
                // Mark as moved if movement is significant
                if (Math.abs(deltaX) > 15 || Math.abs(deltaY) > 15) {
                    touchMoved = true;
                }
                
                e.preventDefault();
                e.stopPropagation();
            }
        }, { passive: false, capture: true });
        
        // Touch end - handle swipe gestures
        this.canvas.addEventListener('touchend', (e) => {
            if (this.gameRunning && !this.gamePaused && isHandlingTouch) {
                const touch = e.changedTouches[0];
                const deltaX = touch.clientX - touchStartX;
                const deltaY = touch.clientY - touchStartY;
                const touchDuration = Date.now() - touchStartTime;
                
                // Handle swipes with improved detection
                if (touchMoved && touchDuration < 500) {
                    const minSwipeDistance = 25; // Reduced threshold for better sensitivity
                    const minSwipeVelocity = 0.3; // pixels per ms
                    const velocity = Math.sqrt(deltaX * deltaX + deltaY * deltaY) / touchDuration;
                    
                    if (velocity > minSwipeVelocity) {
                        if (Math.abs(deltaX) > Math.abs(deltaY)) {
                            // Horizontal swipe
                            if (Math.abs(deltaX) > minSwipeDistance) {
                                if (deltaX > 0) {
                                    this.movePiece(1, 0); // Swipe right
                                } else {
                                    this.movePiece(-1, 0); // Swipe left
                                }
                            }
                        } else {
                            // Vertical swipe
                            if (Math.abs(deltaY) > minSwipeDistance) {
                                if (deltaY > 0) {
                                    this.movePiece(0, 1); // Swipe down
                                } else {
                                    this.rotatePiece(); // Swipe up
                                }
                            }
                        }
                    }
                }
                
                isHandlingTouch = false;
                e.preventDefault();
                e.stopPropagation();
            }
        }, { passive: false, capture: true });
        
        // Touch cancel - reset state
        this.canvas.addEventListener('touchcancel', (e) => {
            isHandlingTouch = false;
            touchMoved = false;
        }, { passive: true });
        
        // Add touch-action CSS property to prevent scrolling
        this.canvas.style.touchAction = 'none';
        this.canvas.style.webkitTouchCallout = 'none';
        this.canvas.style.webkitUserSelect = 'none';
        
        // Add visual feedback for touch interactions
        this.setupTouchFeedback();
        
        // Add long-press for hard drop
        this.setupLongPressHardDrop();
    }

    setupDoubleTapPause() {
        // Separate double-tap detection for pause functionality
        let lastTap = 0;
        let tapCount = 0;
        let tapTimeout = null;
        
        this.canvas.addEventListener('touchend', (e) => {
            const currentTime = Date.now();
            const tapLength = currentTime - lastTap;
            
            // Reset tap count if too much time has passed
            if (tapLength > 500) {
                tapCount = 0;
            }
            
            tapCount++;
            lastTap = currentTime;
            
            // Clear existing timeout
            if (tapTimeout) {
                clearTimeout(tapTimeout);
            }
            
            // Set timeout to detect double tap
            tapTimeout = setTimeout(() => {
                if (tapCount === 2) {
                    // Double tap detected
                    e.preventDefault();
                    this.togglePause();
                    this.updatePauseButton();
                }
                tapCount = 0;
            }, 300);
        }, { passive: false });
    }

    setupTouchFeedback() {
        // Add visual feedback for touch interactions
        this.canvas.addEventListener('touchstart', (e) => {
            if (this.gameRunning && !this.gamePaused) {
                // Add visual feedback
                this.canvas.style.opacity = '0.8';
                this.canvas.style.transform = 'scale(0.98)';
                
                // Haptic feedback if available
                this.vibrate(10);
            }
        }, { passive: true });
        
        this.canvas.addEventListener('touchend', (e) => {
            // Remove visual feedback
            this.canvas.style.opacity = '1';
            this.canvas.style.transform = 'scale(1)';
        }, { passive: true });
        
        this.canvas.addEventListener('touchcancel', (e) => {
            // Remove visual feedback
            this.canvas.style.opacity = '1';
            this.canvas.style.transform = 'scale(1)';
        }, { passive: true });
    }

    setupLongPressHardDrop() {
        // Long-press gesture for hard drop
        let longPressTimer = null;
        let isLongPressing = false;
        
        this.canvas.addEventListener('touchstart', (e) => {
            if (this.gameRunning && !this.gamePaused && e.touches.length === 1) {
                isLongPressing = false;
                longPressTimer = setTimeout(() => {
                    if (this.gameRunning && !this.gamePaused) {
                        isLongPressing = true;
                        this.hardDrop();
                        this.vibrate(30); // Stronger haptic feedback for hard drop
                    }
                }, 800); // 800ms for long press
            }
        }, { passive: true });
        
        this.canvas.addEventListener('touchend', (e) => {
            if (longPressTimer) {
                clearTimeout(longPressTimer);
                longPressTimer = null;
            }
            isLongPressing = false;
        }, { passive: true });
        
        this.canvas.addEventListener('touchcancel', (e) => {
            if (longPressTimer) {
                clearTimeout(longPressTimer);
                longPressTimer = null;
            }
            isLongPressing = false;
        }, { passive: true });
    }

    vibrate(duration = 50) {
        // Haptic feedback for mobile devices
        if (navigator.vibrate) {
            navigator.vibrate(duration);
        }
    }

    updatePauseButton() {
        // Update mobile instructions to show pause state
        const instructions = document.querySelector('.mobile-instructions p');
        if (instructions) {
            if (this.gamePaused) {
                instructions.textContent = 'Double-tap to resume';
            } else {
                instructions.innerHTML = 'Swipe to play: ← → ↑ ↓<br>Long-press for hard drop';
            }
        }
    }

    spawnPiece() {
        if (!this.nextPiece) {
            this.nextPiece = this.getRandomPiece();
        }
        
        this.currentPiece = {
            ...this.nextPiece,
            x: Math.floor(BOARD_WIDTH / 2) - Math.floor(this.nextPiece.shape[0].length / 2),
            y: 0
        };
        
        this.nextPiece = this.getRandomPiece();
        
        // Check for game over
        if (this.checkCollision(this.currentPiece, 0, 0)) {
            this.gameOver();
        }
    }

    getRandomPiece() {
        const piece = PIECES[Math.floor(Math.random() * PIECES.length)];
        return {
            shape: piece.shape.map(row => [...row]),
            color: piece.color
        };
    }

    movePiece(dx, dy) {
        if (!this.checkCollision(this.currentPiece, dx, dy)) {
            this.currentPiece.x += dx;
            this.currentPiece.y += dy;
            this.needsRedraw = true;
            this.ghostCalculated = false; // Reset ghost calculation
            
            // Haptic feedback for successful moves
            if (dx !== 0) {
                this.vibrate(5);
            }
        } else if (dy > 0) {
            // Piece has landed
            this.placePiece();
            this.clearLines();
            this.spawnPiece();
            this.needsRedraw = true;
            
            // Haptic feedback for piece placement
            this.vibrate(20);
        }
    }

    rotatePiece() {
        const rotated = this.rotateMatrix(this.currentPiece.shape);
        const originalShape = this.currentPiece.shape;
        
        this.currentPiece.shape = rotated;
        
        if (this.checkCollision(this.currentPiece, 0, 0)) {
            // Try wall kicks
            if (!this.checkCollision(this.currentPiece, -1, 0)) {
                this.currentPiece.x -= 1;
            } else if (!this.checkCollision(this.currentPiece, 1, 0)) {
                this.currentPiece.x += 1;
            } else {
                this.currentPiece.shape = originalShape;
            }
        }
        
        this.needsRedraw = true;
        this.ghostCalculated = false; // Reset ghost calculation
        
        // Haptic feedback for rotation
        this.vibrate(15);
    }

    rotateMatrix(matrix) {
        const rows = matrix.length;
        const cols = matrix[0].length;
        const rotated = Array(cols).fill().map(() => Array(rows).fill(0));
        
        for (let i = 0; i < rows; i++) {
            for (let j = 0; j < cols; j++) {
                rotated[j][rows - 1 - i] = matrix[i][j];
            }
        }
        
        return rotated;
    }

    hardDrop() {
        while (!this.checkCollision(this.currentPiece, 0, 1)) {
            this.currentPiece.y++;
        }
        this.placePiece();
        this.clearLines();
        this.spawnPiece();
    }

    checkCollision(piece, dx, dy) {
        const newX = piece.x + dx;
        const newY = piece.y + dy;
        
        // Early bounds check
        if (newX < 0 || newX + piece.shape[0].length > BOARD_WIDTH || newY + piece.shape.length > BOARD_HEIGHT) {
            return true;
        }
        
        for (let y = 0; y < piece.shape.length; y++) {
            for (let x = 0; x < piece.shape[y].length; x++) {
                if (piece.shape[y][x]) {
                    const boardX = newX + x;
                    const boardY = newY + y;
                    
                    if (boardY >= 0 && this.board[boardY][boardX]) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    placePiece() {
        for (let y = 0; y < this.currentPiece.shape.length; y++) {
            for (let x = 0; x < this.currentPiece.shape[y].length; x++) {
                if (this.currentPiece.shape[y][x]) {
                    const boardX = this.currentPiece.x + x;
                    const boardY = this.currentPiece.y + y;
                    if (boardY >= 0) {
                        this.board[boardY][boardX] = this.currentPiece.color;
                    }
                }
            }
        }
    }

    clearLines() {
        let linesCleared = 0;
        
        for (let y = BOARD_HEIGHT - 1; y >= 0; y--) {
            if (this.board[y].every(cell => cell !== 0)) {
                this.board.splice(y, 1);
                this.board.unshift(Array(BOARD_WIDTH).fill(0));
                linesCleared++;
                y++; // Check the same row again
            }
        }
        
        if (linesCleared > 0) {
            this.lines += linesCleared;
            this.score += this.calculateScore(linesCleared);
            this.level = Math.floor(this.lines / 10) + 1;
            this.dropInterval = Math.max(50, 1000 - (this.level - 1) * 50);
            this.updateDisplay();
        }
    }

    calculateScore(linesCleared) {
        const baseScore = [0, 40, 100, 300, 1200];
        return baseScore[linesCleared] * this.level;
    }

    gameLoop(currentTime = 0) {
        if (!this.gameRunning || this.gamePaused) {
            requestAnimationFrame((time) => this.gameLoop(time));
            return;
        }
        
        // Frame rate limiting
        const deltaTime = currentTime - this.lastFrameTime;
        if (deltaTime < this.frameInterval) {
            requestAnimationFrame((time) => this.gameLoop(time));
            return;
        }
        
        this.lastFrameTime = currentTime;
        
        // Game logic
        const now = Date.now();
        if (now - this.dropTime > this.dropInterval) {
            this.movePiece(0, 1);
            this.dropTime = now;
            this.needsRedraw = true;
        }
        
        // Only redraw when necessary
        if (this.needsRedraw) {
            this.draw();
            this.needsRedraw = false;
        }
        
        requestAnimationFrame((time) => this.gameLoop(time));
    }

    draw() {
        // Clear canvas efficiently
        this.ctx.clearRect(0, 0, this.canvasWidth, this.canvasHeight);
        this.ctx.fillStyle = '#000';
        this.ctx.fillRect(0, 0, this.canvasWidth, this.canvasHeight);
        
        // Draw board
        this.drawBoard();
        
        // Draw current piece
        if (this.currentPiece) {
            this.drawPiece(this.currentPiece);
        }
        
        // Draw ghost piece
        this.drawGhostPiece();
    }

    drawBoard() {
        // Batch drawing operations for better performance
        this.ctx.strokeStyle = '#fff';
        this.ctx.lineWidth = 1;
        
        for (let y = 0; y < BOARD_HEIGHT; y++) {
            for (let x = 0; x < BOARD_WIDTH; x++) {
                if (this.board[y][x]) {
                    const drawX = x * this.blockSize;
                    const drawY = y * this.blockSize;
                    
                    this.ctx.fillStyle = this.board[y][x];
                    this.ctx.fillRect(drawX, drawY, this.blockSize, this.blockSize);
                    this.ctx.strokeRect(drawX, drawY, this.blockSize, this.blockSize);
                }
            }
        }
    }

    drawPiece(piece) {
        this.ctx.fillStyle = piece.color;
        this.ctx.strokeStyle = '#fff';
        this.ctx.lineWidth = 1;
        
        for (let y = 0; y < piece.shape.length; y++) {
            for (let x = 0; x < piece.shape[y].length; x++) {
                if (piece.shape[y][x]) {
                    const drawX = (piece.x + x) * this.blockSize;
                    const drawY = (piece.y + y) * this.blockSize;
                    this.ctx.fillRect(drawX, drawY, this.blockSize, this.blockSize);
                    this.ctx.strokeRect(drawX, drawY, this.blockSize, this.blockSize);
                }
            }
        }
    }

    drawGhostPiece() {
        if (!this.currentPiece) return;
        
        // Cache ghost position calculation
        if (!this.ghostCalculated) {
            this.ghostY = this.getGhostY();
            this.ghostCalculated = true;
        }
        
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        
        for (let y = 0; y < this.currentPiece.shape.length; y++) {
            for (let x = 0; x < this.currentPiece.shape[y].length; x++) {
                if (this.currentPiece.shape[y][x]) {
                    const drawX = (this.currentPiece.x + x) * this.blockSize;
                    const drawY = (this.ghostY + y) * this.blockSize;
                    this.ctx.fillRect(drawX, drawY, this.blockSize, this.blockSize);
                }
            }
        }
    }

    getGhostY() {
        let ghostY = this.currentPiece.y;
        while (!this.checkCollision(this.currentPiece, 0, ghostY - this.currentPiece.y + 1)) {
            ghostY++;
        }
        return ghostY;
    }

    updateDisplay() {
        document.getElementById('score').textContent = this.score;
        document.getElementById('level').textContent = this.level;
        document.getElementById('lines').textContent = this.lines;
    }

    togglePause() {
        this.gamePaused = !this.gamePaused;
        this.updatePauseButton();
    }

    gameOver() {
        this.gameRunning = false;
        document.getElementById('finalScore').textContent = this.score;
        document.getElementById('gameOver').style.display = 'block';
    }

    restart() {
        this.board = Array(BOARD_HEIGHT).fill().map(() => Array(BOARD_WIDTH).fill(0));
        this.currentPiece = null;
        this.nextPiece = null;
        this.score = 0;
        this.level = 1;
        this.lines = 0;
        this.gameRunning = true;
        this.gamePaused = false;
        this.dropTime = 0;
        this.dropInterval = 1000;
        
        // Reset performance variables
        this.lastFrameTime = 0;
        this.needsRedraw = true;
        this.ghostCalculated = false;
        
        document.getElementById('gameOver').style.display = 'none';
        this.updateDisplay();
        this.spawnPiece();
        this.canvas.focus(); // Re-focus canvas after restart
    }
}

// Start the game when page loads
window.addEventListener('load', () => {
    const game = new TetrisGame();
    game.gameRunning = true;
});
