// main.js - Milestone 3 (polished)


const CONFIG = {
	type: Phaser.AUTO,
	width: 480,


	height: 640,
	parent: 'game-container',
	scale: {
		mode: Phaser.Scale.FIT,
		autoCenter: Phaser.Scale.CENTER_BOTH,
	},
	physics: {
		default: 'arcade',
		arcade: { gravity: { y: 0 }, debug: false },
	},
	scene: [PreloadScene, GameScene]
};

// ----------------- PreloadScene -----------------

	// ----------------- PreloadScene -----------------
	function PreloadScene() {
		Phaser.Scene.call(this, { key: 'PreloadScene' });
	}
	PreloadScene.prototype = Object.create(Phaser.Scene.prototype);
	PreloadScene.prototype.constructor = PreloadScene;


	PreloadScene.prototype.preload = function() {
		
	};
    PreloadScene.prototype.create = function() {
  // create a graphics object once and reuse
        const g = this.make.graphics({ x: 0, y: 0, add: false });

        // --- Bird: prefer an external spritesheet named 'bird' if it was loaded ---
        if (this.textures.exists('bird')) {
            // If the spritesheet was loaded during preload, create the animation from it
            this.anims.create({
            key: 'flap',
            frames: this.anims.generateFrameNumbers('bird', { start: 0, end: 2 }),
            frameRate: 12,
            repeat: -1
            });
        } else {
            // Fallback: generate three simple bird frames (wings up / mid / down)
            // Frame 1: wings up (bird1)
            g.clear();
            g.fillStyle(0xffd24d, 1);
            g.fillCircle(16, 16, 16);
            g.fillTriangle(10, 18, 6, 10, 14, 14);
            g.generateTexture('bird1', 32, 32);

            // Frame 2: mid (bird2)
            g.clear();
            g.fillStyle(0xffd24d, 1);
            g.fillCircle(16, 16, 16);
            g.fillTriangle(10, 18, 8, 16, 14, 16);
            g.generateTexture('bird2', 32, 32);

            // Frame 3: wings down (bird3)
            g.clear();
            g.fillStyle(0xffd24d, 1);
            g.fillCircle(16, 16, 16);
            g.fillTriangle(10, 18, 12, 22, 18, 18);
            g.generateTexture('bird3', 32, 32);

            // Build the 'flap' animation from the generated frames
            this.anims.create({
            key: 'flap',
            frames: [
                { key: 'bird1' },
                { key: 'bird2' },
                { key: 'bird3' }
            ],
            frameRate: 12,
            repeat: -1
            });
        }

        // --- Pipe texture (keep as before) ---
        g.clear();
        g.fillStyle(0x2ea44f, 1);
        g.fillRect(0, 0, 80, 400);
        g.generateTexture('pipe', 80, 400);

        // cleanup graphics object
        g.destroy();

        // continue to the game scene
        this.scene.start('GameScene');
        };

	// ----------------- GameScene -----------------
	function GameScene() {
		Phaser.Scene.call(this, { key: 'GameScene' });
	}
	GameScene.prototype = Object.create(Phaser.Scene.prototype);
	GameScene.prototype.constructor = GameScene;


    GameScene.prototype.create = function() {
        const W = this.scale.width;
        const H = this.scale.height;

        // DOM refs (before usage)
        this.scoreEl = document.getElementById('score');
        this.startScreen = document.getElementById('start-screen');
        this.startBtn = document.getElementById('start-btn');
        this.pauseScreen = document.getElementById('pause-screen');
        this.resumeBtn = document.getElementById('resume-btn');
        this.restartPauseBtn = document.getElementById('restart-pause');
        this.pauseBtn = document.getElementById('pause');
        this.muteBtn = document.getElementById('mute');
        this.gameOverEl = document.getElementById('gameover');
        this.finalScoreEl = document.getElementById('final-score');
        this.bestScoreEl = document.getElementById('best-score');
        this.restartBtn = document.getElementById('restart');

        // Background
        this.bg = this.add.rectangle(W / 2, H / 2, W, H, 0x000000).setOrigin(0.5);
        this.bg.setDepth(0);

        // Physics gravity
        this.physics.world.gravity.y = 900;

        // Ground
        this.ground = this.add.rectangle(W / 2, H - 20, W, 40, 0x000000, 0);
        this.physics.add.existing(this.ground, true);

        // Bird
        this.bird = this.physics.add.sprite(100, H / 2, 'bird', 1);
        this.bird.setDepth(2);
        this.bird.setDisplaySize(48, 48);

        // Physics body size
        const bodyW = Math.round(this.bird.displayWidth * 0.75);
        const bodyH = Math.round(this.bird.displayHeight * 0.75);
        this.bird.body.setSize(bodyW, bodyH);
        this.bird.body.setOffset(
            (this.bird.displayWidth - bodyW) / 2,
            (this.bird.displayHeight - bodyH) / 2
        );

        // Disable gravity until Start is pressed
        this.bird.body.allowGravity = false;
        this.bird.setVelocity(0, 0);

        // Animation setup
        this.bird.play('flap');
        this.bird.anims.stop();
        this.bird.setFrame(1);

        // Input
        this.input.on('pointerdown', () => this.handleInput());
        this.input.keyboard.on('keydown-SPACE', () => this.handleInput());
        this.input.keyboard.on('keydown-P', () => this.togglePause(true));

        // Pipes & game config
        this.pipeSpeed = -220;
        this.gap = 140;
        this.spawnInterval = 1400;
        this.pipePool = this.physics.add.group({ allowGravity: false, immovable: true });
        this.nextSpawnTime = this.time.now + 800;

        // Collisions
        this.physics.add.collider(this.bird, this.pipePool, () => this.endGame(), null, this);
        this.physics.add.collider(this.bird, this.ground, () => this.endGame(), null, this);

        // Scoring
        this.score = 0;
        this.scoredPairs = new Set();
        this.updateScoreDOM();

        // Sounds
        try {
            this.snd = {
            flap: new Howl({ src: ['assets/flap.wav'] }),
            point: new Howl({ src: ['assets/point.wav'] }),
            crash: new Howl({ src: ['assets/crash.wav'] }),
            ui: new Howl({ src: ['assets/ui_click.wav'] })
            };
        } catch {
            this.snd = {};
        }

        // Mute
        this.muted = localStorage.getItem('flappy_muted') === '1';
        if (typeof Howler !== 'undefined') Howler.mute(this.muted);
        this.updateMuteUI();

        // Button events
        if (this.startBtn) this.startBtn.addEventListener('click', () => this.startGame());
        if (this.startScreen) this.startScreen.addEventListener('pointerdown', () => this.startGame());
        if (this.resumeBtn) this.resumeBtn.addEventListener('click', () => this.togglePause(false));
        if (this.restartPauseBtn) this.restartPauseBtn.addEventListener('click', () => this.restart());
        if (this.pauseBtn) this.pauseBtn.addEventListener('click', () => this.togglePause(true));
        if (this.restartBtn) this.restartBtn.addEventListener('click', () => this.restart());
        if (this.muteBtn)
            this.muteBtn.addEventListener('click', () => {
            this.muted = !this.muted;
            localStorage.setItem('flappy_muted', this.muted ? '1' : '0');
            if (typeof Howler !== 'undefined') Howler.mute(this.muted);
            this.updateMuteUI();
            if (this.snd.ui) this.snd.ui.play();
            });

        // State flags
        this.isGameOver = false;
        this.isPaused = false;
        this.started = false;

        // Show Start overlay after layout stabilizes
        requestAnimationFrame(() => this.showStartScreen(true));
    };


	GameScene.prototype.update = function(time, delta) {
		if (!this.started || this.isPaused || this.isGameOver) return;


		// smooth rotation: compute target angle from velocity and lerp
		const vy = this.bird.body.velocity.y;
		const target = Phaser.Math.Clamp(vy / 600, -0.45, 1.0); // radians approx
		this.bird.rotation = Phaser.Math.Interpolation.Linear([this.bird.rotation, target], 0.08);


		// spawn pipes
		if (time > this.nextSpawnTime) {
			this.spawnPipePair();
			this.nextSpawnTime = time + this.spawnInterval;
		}



		// recycle offscreen
		this.pipePool.children.each((pipe) => {
			if (!pipe.active) return;
			if (pipe.x < -120) {
				pipe.setActive(false);
				pipe.setVisible(false);
				if (pipe.body) pipe.body.enable = false;
				pipe.setVelocityX(0);
			}
		}, this);


		// scoring
		this.pipePool.children.each((pipe) => {
			if (!pipe.active) return;
			if (pipe.isTop && !this.scoredPairs.has(pipe.pairId) && (pipe.x + pipe.width / 2) < this.bird.x) {
				this.scoredPairs.add(pipe.pairId);
				this.score += 1;
				this.updateScoreDOM();
				if (this.snd.point) this.snd.point.play();
				// brief scale animation on score element
				this.animateScore();
			}
		}, this);
	};



	// ----------------- Input & controls -----------------
	GameScene.prototype.handleInput = function() {
		if (!this.started) {
			this.startGame();
			return;
		}
		if (this.isPaused || this.isGameOver) return;
		this.flap();
	};


	GameScene.prototype.startGame = function() {
        if (this.started) return;
        this.started = true;
        this.showStartScreen(false);

        // Enable gravity now that the game is starting
        this.bird.body.allowGravity = true;

        // Resume physics world
        this.physics.world.resume();

        // UI click (optional)
        if (this.snd.ui) this.snd.ui.play();

        // Animation setup
        this.bird.anims.play('flap');
        this.bird.anims.stop();
        this.bird.setFrame(1);

        // Initial upward nudge
        this.bird.setVelocityY(-100);
        this.nextSpawnTime = this.time.now + 600;
    };


	GameScene.prototype.togglePause = function(toPause) {
		if (!this.started || this.isGameOver) return;
		this.isPaused = (typeof toPause === 'boolean') ? toPause : !this.isPaused;
		if (this.isPaused) {
			this.physics.world.pause();
			this.showPauseScreen(true);
		} else {
			this.physics.world.resume();
			this.showPauseScreen(false);
		}
	};


	GameScene.prototype.showStartScreen = function(visible) {
		if (visible) {
			this.startScreen.classList.remove('hidden');
		} else {
			this.startScreen.classList.add('hidden');
		}
	};


	GameScene.prototype.showPauseScreen = function(visible) {
		if (visible) {
			this.pauseScreen.classList.remove('hidden');
		} else {
			this.pauseScreen.classList.add('hidden');
		}
	};


	// ----------------- Bird mechanics -----------------
	GameScene.prototype.flap = function() {
		if (this.isGameOver) return;
		this.bird.setVelocityY(-350);
		// play quick flap anim: restart anim briefly
		this.bird.anims.restart();
		// play sound
		if (this.snd.flap) this.snd.flap.play();
	};



	// ----------------- Pipes & scoring -----------------
	GameScene.prototype.spawnPipePair = function() {
		const W = this.scale.width;
        const H = this.scale.height;

        // choose gap center (keep safe margins)
        const minGapCenter = 120 + this.gap/2;
        const maxGapCenter = H - 120 - this.gap/2;
        const gapY = Phaser.Math.Between(minGapCenter, maxGapCenter);

        // y positions for pipe edges
        const topBottomEdgeY = gapY - this.gap / 2;      // bottom edge of top pipe
        const bottomTopEdgeY = gapY + this.gap / 2;      // top edge of bottom pipe

        const pairId = Phaser.Math.RND.uuid();
        const spawnX = W + 40; // offscreen start

	    let top = this.getPipeFromPool();
        top.setOrigin(0.5, 1);
        top.setPosition(spawnX, topBottomEdgeY);
        // visual height = distance from top (y=0) down to the pipe bottom edge
        const topHeight = Math.max(60, topBottomEdgeY); // min height guard
        top.setDisplaySize(top.displayWidth, topHeight); // preserve width, scale height
        top.setActive(true);
        top.setVisible(true);
        if (top.body) {
            top.body.enable = true;
            // update physics body to match new display size
            top.body.setSize(top.displayWidth, top.displayHeight);
            // because origin is (0.5,1), body offset should be (0, displayHeight - textureHeight?) Phaser aligns bodies to sprite,
            // but to be safe set offset so body's bottom aligns with sprite bottom:
            top.body.setOffset(-top.displayWidth * 0.5 + top.width * 0.5, -top.displayHeight + top.height);
        }
        top.setVelocityX(this.pipeSpeed);
        top.isTop = true;
        top.pairId = pairId;

        // BOTTOM pipe: origin (0.5, 0) so y is the top of the sprite
        let bottom = this.getPipeFromPool();
        bottom.setOrigin(0.5, 0);
        bottom.setPosition(spawnX, bottomTopEdgeY);
        const bottomHeight = Math.max(60, H - bottomTopEdgeY); // guard min height
        bottom.setDisplaySize(bottom.displayWidth, bottomHeight);
        bottom.setActive(true);
        bottom.setVisible(true);
        if (bottom.body) {
            bottom.body.enable = true;
            bottom.body.setSize(bottom.displayWidth, bottom.displayHeight);
            // with origin (0.5,0) top alignment the offset should be (0,0) generally, but ensure correct:
            bottom.body.setOffset(-bottom.displayWidth * 0.5 + bottom.width * 0.5, 0);
        }
        bottom.setVelocityX(this.pipeSpeed);
        bottom.isTop = false;
        bottom.pairId = pairId;
	};


	GameScene.prototype.getPipeFromPool = function() {
		const children = this.pipePool.getChildren();
		for (let i = 0; i < children.length; i++) {
			const p = children[i];
			if (!p.active) return p;
		}
		const pipe = this.physics.add.image(-1000, -1000, 'pipe');
		pipe.body.allowGravity = false;
		pipe.setImmovable(true);
		pipe.body.enable = false;
		this.pipePool.add(pipe);
		return pipe;
	};




	// ----------------- Game over / restart -----------------
	GameScene.prototype.endGame = function() {
		if (this.isGameOver) return;
		this.isGameOver = true;
		this.physics.world.pause();
		this.bird.setTint(0xff9999);
		if (this.snd.crash) this.snd.crash.play();

		// show Game Over overlay with animation class handling
		if (this.finalScoreEl) this.finalScoreEl.innerText = this.score;
		const best = Math.max(this.score, parseInt(localStorage.getItem('flappy_best') || '0', 10));
		localStorage.setItem('flappy_best', best);
		if (this.bestScoreEl) this.bestScoreEl.innerText = `Best: ${best}`;
		this.gameOverEl.classList.remove('hidden');
	};


    GameScene.prototype.restart = function() {
        // Hide overlays
        if (this.gameOverEl) this.gameOverEl.classList.add('hidden');
        if (this.pauseScreen) this.pauseScreen.classList.add('hidden');
        if (this.startScreen) this.startScreen.classList.add('hidden');

        // Reset score & visuals
        this.score = 0;
        this.updateScoreDOM();
        this.bird.clearTint();
        this.bird.setPosition(100, this.scale.height / 2);
        this.bird.setVelocity(0, 0);
        this.bird.rotation = 0;

        // Reactivate pipes
        this.pipePool.children.each((p) => {
            p.setActive(false);
            p.setVisible(false);
            if (p.body) p.body.enable = false;
            p.setVelocityX(0);
        });

        // Reset state
        this.isGameOver = false;
        this.isPaused = false;
        this.started = true;

        // Enable gravity again
        this.bird.body.allowGravity = true;

        // Resume physics
        this.physics.world.resume();
        this.nextSpawnTime = this.time.now + 400;
    };


	// ----------------- Utilities -----------------
	GameScene.prototype.updateScoreDOM = function() {
		if (this.scoreEl) this.scoreEl.innerText = `Score: ${this.score}`;
	};
	GameScene.prototype.updateMuteUI = function() {
		if (!this.muteBtn) return;
		this.muteBtn.innerText = this.muted ? '🔇' : '🔊';
		this.muteBtn.setAttribute('aria-pressed', this.muted ? 'true' : 'false');
	};
	GameScene.prototype.animateScore = function() {
		if (!this.scoreEl) return;
		this.scoreEl.animate([
			{ transform: 'scale(1)' },
			{ transform: 'scale(1.12)' },
			{ transform: 'scale(1)' }
		], { duration: 220 });
	};



	// Start Phaser
	window.addEventListener('load', () => {
		const game = new Phaser.Game(CONFIG);
	});