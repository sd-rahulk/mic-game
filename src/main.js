import { onPlayerJoin, insertCoin, isHost, myPlayer, setState, getState, Joystick } from "playroomkit";
import * as THREE from 'three';
import * as CANNON from 'cannon';

import Time from "./utils/Time"
import Car from "./car";
import shape2mesh from "./utils/shape2mesh";
import createWorld from "./world";
import loadCar from './carmodel';
import mobileRevTriangle from './images/trianglerev.png'

function addSphere(pos = { x: 0, y: 20, z: 0 }, color = 0xff3300, radius = 1, mass = 1) {
  const sphereShape = new CANNON.Sphere(radius);
  const body = new CANNON.Body({ mass: mass, shape: sphereShape });
  body.position.set(pos.x, pos.y, pos.z);
  body.linearDamping = 0.6;

  // Modern standard material with emissive neon glow
  const material = new THREE.MeshStandardMaterial({ 
    color: color, 
    emissive: color,
    emissiveIntensity: 0.8,
    roughness: 0.2,
    metalness: 0.1
  });
  const mesh = shape2mesh(body, material);
  return { mesh, body };
}

function setupGame() {
  // Reveal game UI container now that the lobby is done loading
  document.getElementById('game-ui')?.classList.remove('hidden-hud');

  // Init world
  const scene = new THREE.Scene()
  const hemisphereLight = new THREE.HemisphereLight(0xaaaaff, 0xffaa00, .4);
  const ambientLight = new THREE.AmbientLight(0xdc8874, .4);
  const shadowLight = new THREE.DirectionalLight(0xffffff, .9);
  shadowLight.position.set(150, 350, 350);
  shadowLight.castShadow = true;
  shadowLight.shadow.camera.left = -400;
  shadowLight.shadow.camera.right = 400;
  shadowLight.shadow.camera.top = 400;
  shadowLight.shadow.camera.bottom = -400;
  shadowLight.shadow.camera.near = 1;
  shadowLight.shadow.camera.far = 1000;
  shadowLight.shadow.mapSize.width = 2048;
  shadowLight.shadow.mapSize.height = 2048;
  scene.add(hemisphereLight);
  scene.add(shadowLight);
  scene.add(ambientLight);
  scene.fog = new THREE.Fog(0xf7d9aa, 100, 950);

  const light = new THREE.DirectionalLight(0xffffff, 0.5);
  light.position.set(100, 100, 50);
  light.castShadow = true;
  const dLight = 200;
  const sLight = dLight * 0.25;
  light.shadow.camera.left = - sLight;
  light.shadow.camera.right = sLight;
  light.shadow.camera.top = sLight;
  light.shadow.camera.bottom = - sLight;
  light.shadow.camera.near = dLight / 30;
  light.shadow.camera.far = dLight;
  light.shadow.mapSize.x = 1024 * 2;
  light.shadow.mapSize.y = 1024 * 2;
  scene.add(light);

  // Renderer
  const renderer = new THREE.WebGLRenderer({
    alpha: true
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0xb4e0f1, 1)
  renderer.setPixelRatio(2)
  renderer.setSize(window.innerWidth, window.innerHeight)
  document.body.appendChild(renderer.domElement);

  // Camera
  const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 1, 80);
  const cameraCoords = new THREE.Vector3(19.36, 9.36, 11.61);
  camera.position.copy(cameraCoords);
  camera.lookAt(new THREE.Vector3(0, 0, 0));
  camera.rotation.x = -0.7;
  camera.rotation.y = 1;
  camera.rotation.z = 2.37;
  window.camera = camera;

  // Physics
  let time = new Time();

  const PhysicsWorld = new CANNON.World({
    gravity: new CANNON.Vec3(0, -9.83, 0)
  });

  // Floor and walls
  createWorld(scene, PhysicsWorld);

  // Keyboard States and Event Listeners
  const keysPressed = { w: false, a: false, s: false, d: false, space: false, shift: false };
  let isPaused = false;

  const updateKeysState = () => {
    if (isPaused || getState('gameState') === 'victory') return;
    myPlayer().setState('keys', keysPressed);
  };

  const clearKeys = () => {
    keysPressed.w = false;
    keysPressed.a = false;
    keysPressed.s = false;
    keysPressed.d = false;
    keysPressed.space = false;
    keysPressed.shift = false;
    myPlayer().setState('keys', keysPressed);
    document.querySelectorAll('.kbd-key').forEach(el => el.classList.remove('active'));
  };

  const updateKbdUI = (keyName, active) => {
    const el = document.getElementById(`key-${keyName}`);
    if (el) {
      if (active) el.classList.add('active');
      else el.classList.remove('active');
    }
  };

  window.addEventListener('keydown', (e) => {
    const gameState = getState('gameState') || 'collecting';
    if (isPaused || gameState === 'victory') {
      if (e.key === 'Escape' && isPaused) togglePause();
      return;
    }
    let changed = false;
    const key = e.key.toLowerCase();
    
    if (key === 'w' || e.key === 'ArrowUp') { keysPressed.w = true; changed = true; updateKbdUI('w', true); }
    if (key === 'a' || e.key === 'ArrowLeft') { keysPressed.a = true; changed = true; updateKbdUI('a', true); }
    if (key === 's' || e.key === 'ArrowDown') { keysPressed.s = true; changed = true; updateKbdUI('s', true); }
    if (key === 'd' || e.key === 'ArrowRight') { keysPressed.d = true; changed = true; updateKbdUI('d', true); }
    if (e.key === ' ' || key === 'spacebar') { keysPressed.space = true; changed = true; updateKbdUI('space', true); }
    if (e.key === 'Shift') { keysPressed.shift = true; changed = true; updateKbdUI('shift', true); }
    
    if (e.key === 'Escape') {
      togglePause();
    }

    if (changed) updateKeysState();
  });

  window.addEventListener('keyup', (e) => {
    let changed = false;
    const key = e.key.toLowerCase();
    
    if (key === 'w' || e.key === 'ArrowUp') { keysPressed.w = false; changed = true; updateKbdUI('w', false); }
    if (key === 'a' || e.key === 'ArrowLeft') { keysPressed.a = false; changed = true; updateKbdUI('a', false); }
    if (key === 's' || e.key === 'ArrowDown') { keysPressed.s = false; changed = true; updateKbdUI('s', false); }
    if (key === 'd' || e.key === 'ArrowRight') { keysPressed.d = false; changed = true; updateKbdUI('d', false); }
    if (e.key === ' ' || key === 'spacebar') { keysPressed.space = false; changed = true; updateKbdUI('space', false); }
    if (e.key === 'Shift') { keysPressed.shift = false; changed = true; updateKbdUI('shift', false); }

    if (changed) updateKeysState();
  });

  // UI Overlays handling
  const pauseMenu = document.getElementById('pause-menu');
  const howToModal = document.getElementById('how-to-play-modal');
  const pauseTrigger = document.getElementById('pause-trigger');
  const resetBtn = document.getElementById('btn-reset-scores');

  if (isHost()) {
    resetBtn?.classList.remove('hidden');
  }

  function togglePause() {
    isPaused = !isPaused;
    if (pauseMenu) {
      if (isPaused) {
        pauseMenu.classList.remove('hidden');
        pauseMenu.classList.add('overlay');
        clearKeys();
      } else {
        pauseMenu.classList.add('hidden');
        pauseMenu.classList.remove('overlay');
      }
    }
  }

  pauseTrigger?.addEventListener('click', togglePause);
  document.getElementById('btn-resume')?.addEventListener('click', togglePause);
  
  document.getElementById('btn-how-to')?.addEventListener('click', () => {
    howToModal?.classList.remove('hidden');
    howToModal?.classList.add('overlay');
  });

  document.getElementById('btn-close-how-to')?.addEventListener('click', () => {
    howToModal?.classList.add('hidden');
    howToModal?.classList.remove('overlay');
  });

  document.getElementById('btn-quit')?.addEventListener('click', () => {
    window.location.reload();
  });

  // Camera Shake
  let cameraShake = 0;
  window.addEventListener('car-crash', (e) => {
    const impact = e.detail.impact;
    cameraShake = Math.min(0.8, impact * 0.12);
  });

  // Drift Particles Helper
  const driftParticles = [];
  const driftGeometry = new THREE.BoxGeometry(0.12, 0.12, 0.12);
  const driftMaterial = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.4 });

  // Particle Explosions Helper
  const particles = [];
  const particleGeometry = new THREE.BoxGeometry(0.18, 0.18, 0.18);

  function createExplosion(pos, color, floatingTextStr = null) {
    const particleCount = 18;
    for (let i = 0; i < particleCount; i++) {
      const material = new THREE.MeshBasicMaterial({ 
        color: color, 
        transparent: true,
        opacity: 1
      });
      const mesh = new THREE.Mesh(particleGeometry, material);
      mesh.position.copy(pos);
      scene.add(mesh);
      
      const velocity = new THREE.Vector3(
        (Math.random() - 0.5) * 8,
        (Math.random() - 0.5) * 8,
        Math.random() * 8 + 3
      );
      
      particles.push({
        mesh,
        velocity,
        life: 1.2
      });
    }

    // Floating text indicator (Only if string provided)
    if (floatingTextStr) {
      const floatingText = document.createElement('div');
      floatingText.className = 'score-indicator';
      floatingText.innerText = floatingTextStr;
      if (floatingTextStr.startsWith('-')) {
        floatingText.style.color = '#ff3b30'; // Red for negative score
        floatingText.style.textShadow = '0 0 10px rgba(255, 59, 48, 0.6)';
      } else {
        floatingText.style.color = '#34c759'; // Green for positive score
        floatingText.style.textShadow = '0 0 10px rgba(52, 199, 89, 0.6)';
      }
      floatingText.style.left = `${window.innerWidth / 2 + (Math.random() - 0.5) * 140}px`;
      floatingText.style.top = `${window.innerHeight / 2 + (Math.random() - 0.5) * 140}px`;
      document.body.appendChild(floatingText);
      setTimeout(() => floatingText.remove(), 800);
    }
  }

  function createSparks(pos, color) {
    const particleCount = 18;
    for (let i = 0; i < particleCount; i++) {
      const material = new THREE.MeshBasicMaterial({ 
        color: color, 
        transparent: true,
        opacity: 1
      });
      const mesh = new THREE.Mesh(particleGeometry, material);
      mesh.position.copy(pos);
      scene.add(mesh);
      
      const velocity = new THREE.Vector3(
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 12,
        Math.random() * 6
      );
      
      particles.push({
        mesh,
        velocity,
        life: 0.8
      });
    }
  }

  // Handle players joining
  let playersAndCars = [];
  onPlayerJoin(async (player) => {
    const color = player.getProfile().color.hex;
    const { chassisObject, wheelObject } = await loadCar(color);
    let controls = new Joystick(player, {
      buttons: [
        {id: "down", icon: mobileRevTriangle}
      ],
    });
    const car = new Car({
      initialPos: new THREE.Vector3(Math.random() * 10, Math.random() * 10, 12),
      time: time,
      chassisObject: chassisObject,
      wheelObject: wheelObject,
      physicsWorld: PhysicsWorld,
      controls: controls,
      player: player // Pass player down to support keyboard states
    });
    scene.add(car.container);
    player.onQuit(() => {
      scene.remove(car.container);
      car.destroy();
    });
    playersAndCars.push({ player, car });
  });

  // Add some spheres
  const spherePos = getState('spherePos') || [
    { x: 0, y: 0, z: 40 },
    { x: 15, y: 10, z: 40 },
    { x: 0, y: -10, z: 30 },
    { x: -15, y: 10, z: 40 },
  ];
  const sphereColors = [0xff3300, 0xff00ff, 0x00ffff, 0x39ff14];
  const sphereRadii = [1, 0.7, 1, 0.7];
  const spheres = spherePos.map((pos, i) => {
    return addSphere(
      pos,
      sphereColors[i],
      sphereRadii[i],
      10 * sphereRadii[i]);
  });

  spheres.forEach(({ mesh, body }) => {
    scene.add(mesh);
    PhysicsWorld.addBody(body);
  });

  // Boss Container and Body
  let bossContainer = null;
  let bossBody = null;
  let bossShootTimer = 0;
  const projectilesList = [];

  // Boss AI state machine variables
  let bossAIState = 'chasing'; // 'chasing' | 'preparing' | 'charging' | 'recovering'
  let bossStateTimer = 0;
  let bossChargeCooldown = 0;
  let bossStunned = false;
  let chargeDirection = { x: 0, y: 0 };

  function spawnBossMesh() {
    if (bossContainer) return;
    bossContainer = new THREE.Group();

    // Dark crimson chaser chassis
    const chassisGeo = new THREE.BoxGeometry(2.4, 1.3, 1.1);
    const chassisMat = new THREE.MeshStandardMaterial({ 
      color: 0x0c0000, 
      emissive: 0x990000, 
      emissiveIntensity: 1.2,
      roughness: 0.1,
      metalness: 0.9
    });
    const chassisMesh = new THREE.Mesh(chassisGeo, chassisMat);
    chassisMesh.receiveShadow = true;
    chassisMesh.castShadow = true;
    bossContainer.add(chassisMesh);

    // Hazard spoiler
    const spoilerGeo = new THREE.BoxGeometry(0.3, 1.3, 0.2);
    const spoilerMat = new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0xff0000 });
    const spoiler = new THREE.Mesh(spoilerGeo, spoilerMat);
    spoiler.position.set(-1.1, 0, 0.6);
    bossContainer.add(spoiler);

    // Big neon wheels
    const wheelGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.35, 12);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0x440000 });
    const wheelOffsets = [
      { x: 0.8, y: 0.75, z: -0.4 },
      { x: 0.8, y: -0.75, z: -0.4 },
      { x: -0.8, y: 0.75, z: -0.4 },
      { x: -0.8, y: -0.75, z: -0.4 }
    ];
    wheelOffsets.forEach(p => {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.rotation.x = Math.PI / 2;
      w.position.set(p.x, p.y, p.z);
      bossContainer.add(w);
    });

    scene.add(bossContainer);
  }

  function spawnBoss() {
    if (bossBody) return;
    
    // Physics
    const shape = new CANNON.Box(new CANNON.Vec3(1.2, 0.65, 0.55));
    bossBody = new CANNON.Body({ mass: 35, shape: shape });
    bossBody.position.set(0, 0, 15);
    bossBody.linearDamping = 0.2;
    bossBody.angularDamping = 0.9;
    PhysicsWorld.addBody(bossBody);

    spawnBossMesh();

    // Damage on Ram / Hit
    bossBody.addEventListener('collide', (e) => {
      if (!isHost() || getState('gameState') !== 'boss') return;
      try {
        const impact = e.contact.getImpactVelocityAlongNormal();
        
        // If boss hits a wall while charging, it gets stunned!
        if (bossAIState === 'charging' && (!e.body || e.body.mass === 0)) {
          bossAIState = 'recovering';
          bossStateTimer = 2.5; // Stunned for 2.5 seconds
          bossStunned = true;
          bossBody.velocity.set(0, 0, 0);
          bossBody.angularVelocity.set(0, 0, 0);

          setState('bossStunEffect', {
            pos: { x: bossBody.position.x, y: bossBody.position.y, z: bossBody.position.z },
            time: Date.now()
          });
          return;
        }

        playersAndCars.forEach(({ player, car }) => {
          if (e.body === car.physics.car.chassis.body) {
            const requiredImpact = (bossAIState === 'recovering' && bossStunned) ? 0.8 : 1.8;
            if (impact > requiredImpact) {
              // Player hit boss: deal damage to boss
              damageBoss(player);
            }
          }
        });
      } catch (err) {}
    });
  }

  let bossFlashTime = 0;
  function damageBoss(player) {
    const hp = getState('bossHP') || 5;
    const newHP = Math.max(0, hp - 1);
    setState('bossHP', newHP);
    
    // Reward points for hit
    const currentScore = player.getState('score') || 0;
    player.setState('score', currentScore + 50);

    setState('bossHitEffect', {
      pos: { x: bossBody.position.x, y: bossBody.position.y, z: bossBody.position.z },
      time: Date.now()
    });

    if (newHP <= 0) {
      setState('gameState', 'victory');
      setState('bossDefeatEffect', {
        pos: { x: bossBody.position.x, y: bossBody.position.y, z: bossBody.position.z },
        time: Date.now()
      });
    }
  }

  function fireProjectile(targetPos) {
    if (!bossBody) return;
    const spawnPos = new THREE.Vector3(bossBody.position.x, bossBody.position.y, bossBody.position.z);
    
    const dx = targetPos.x - spawnPos.x;
    const dy = targetPos.y - spawnPos.y;
    const dz = targetPos.z - spawnPos.z;
    const len = Math.sqrt(dx*dx + dy*dy + dz*dz);
    if (len === 0) return;

    const dir = new THREE.Vector3(dx/len, dy/len, dz/len);

    const shape = new CANNON.Sphere(0.5);
    const body = new CANNON.Body({ mass: 4, shape: shape });
    body.position.set(spawnPos.x + dir.x * 2.2, spawnPos.y + dir.y * 2.2, spawnPos.z + dir.z * 1.5);
    
    const launchSpeed = 16.0;
    body.velocity.set(dir.x * launchSpeed, dir.y * launchSpeed, dir.z * launchSpeed + 1);
    PhysicsWorld.addBody(body);

    projectilesList.push({
      body: body,
      age: 0
    });

    setState('shootEffect', {
      pos: { x: body.position.x, y: body.position.y, z: body.position.z },
      time: Date.now()
    });
  }

  function resetGame() {
    setState('gameState', 'collecting');
    setState('spheresCollected', 0);
    setState('bossHP', 5);

    // Reset AI variables
    bossAIState = 'chasing';
    bossStateTimer = 0;
    bossChargeCooldown = 0;
    bossStunned = false;
    setState('bossAIState', 'chasing');
    setState('bossStunned', false);

    // Clean up boss
    if (bossBody) {
      PhysicsWorld.removeBody(bossBody);
      bossBody = null;
    }
    if (bossContainer) {
      scene.remove(bossContainer);
      bossContainer = null;
    }

    // Clean up projectiles
    projectilesList.forEach(p => {
      PhysicsWorld.removeBody(p.body);
    });
    projectilesList.length = 0;
    setState('projectilePos', []);

    // Reset players
    playersAndCars.forEach(({ player, car }) => {
      player.setState('score', 0);
      const startPos = new THREE.Vector3(Math.random() * 10, Math.random() * 10, 12);
      car.initCar(startPos);
    });

    // Reset collectible spheres
    const newSpherePos = [
      { x: 0, y: 0, z: 40 },
      { x: 15, y: 10, z: 40 },
      { x: 0, y: -10, z: 30 },
      { x: -15, y: 10, z: 40 },
    ];
    spheres.forEach((sphere, i) => {
      sphere.body.position.set(newSpherePos[i].x, newSpherePos[i].y, newSpherePos[i].z);
      sphere.body.velocity.set(0, 0, 0);
      sphere.body.angularVelocity.set(0, 0, 0);
      sphere.body.wakeUp();
    });
    setState('spherePos', spheres.map(s => s.body.position));

    // Clear UI key binds
    clearKeys();
  }

  if (isHost()) {
    resetBtn?.addEventListener('click', () => {
      resetGame();
      togglePause();
    });
    document.getElementById('btn-play-again')?.addEventListener('click', () => {
      resetGame();
    });
  }
  document.getElementById('btn-exit-lobby')?.addEventListener('click', () => {
    window.location.reload();
  });

  // Client projectile mesh pool
  const projectileMeshes = [];
  const fireballGeo = new THREE.SphereGeometry(0.5, 8, 8);
  const fireballMat = new THREE.MeshBasicMaterial({ color: 0xff3838 });

  function syncProjectileMeshes() {
    const positions = getState('projectilePos') || [];
    while (projectileMeshes.length < positions.length) {
      const mesh = new THREE.Mesh(fireballGeo, fireballMat.clone());
      scene.add(mesh);
      projectileMeshes.push(mesh);
    }
    while (projectileMeshes.length > positions.length) {
      const mesh = projectileMeshes.pop();
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    positions.forEach((pos, i) => {
      projectileMeshes[i].position.set(pos.x, pos.y, pos.z);
      projectileMeshes[i].scale.setScalar(1.0 + Math.sin(Date.now() * 0.02) * 0.15);
    });
  }

  // Main loop variables
  let lastCollectTime = 0;
  let lastBossHitTime = 0;
  let lastBossDefeatTime = 0;
  let lastGameState = 'collecting';
  let victoryActive = false;

  time.on('tick', (delta) => {
    const gameState = getState('gameState') || 'collecting';
    const spheresCollected = getState('spheresCollected') || 0;
    const bossHP = getState('bossHP') || 5;

    renderer.render(scene, camera);
    PhysicsWorld.step(1 / 60, delta, 3);

    // On host device, update all player and spheres pos
    if (isHost()) {
      playersAndCars.forEach(({ player, car }) => {
        player.setState('pos', car.pos());
        player.setState('quaternion', car.quaternion());

        // Check sphere collection proximity (Only in collecting stage)
        if (gameState === 'collecting') {
          spheres.forEach((sphere, index) => {
            const dx = car.physics.car.chassis.body.position.x - sphere.body.position.x;
            const dy = car.physics.car.chassis.body.position.y - sphere.body.position.y;
            const dz = car.physics.car.chassis.body.position.z - sphere.body.position.z;
            const dist = Math.sqrt(dx*dx + dy*dy + dz*dz);
            
            if (dist < 2.5) {
              // Relocate sphere
              const newPos = {
                x: (Math.random() - 0.5) * 36,
                y: (Math.random() - 0.5) * 36,
                z: 10 + Math.random() * 10
              };
              sphere.body.position.set(newPos.x, newPos.y, newPos.z);
              sphere.body.velocity.set(0, 0, 0);
              sphere.body.angularVelocity.set(0, 0, 0);
              sphere.body.wakeUp();

              // Increment count
              const newCount = spheresCollected + 1;
              setState('spheresCollected', newCount);

              // Add score
              const currentScore = player.getState('score') || 0;
              player.setState('score', currentScore + 10);

              // Sync spheres pos
              setState('spherePos', spheres.map(({ mesh }) => mesh.position));

              // Sync collect effect for all clients
              setState('collectEffect', {
                pos: { x: sphere.mesh.position.x, y: sphere.mesh.position.y, z: sphere.mesh.position.z },
                color: sphereColors[index],
                time: Date.now()
              });

              // Transition to Boss Phase
              if (newCount >= 10) {
                setState('gameState', 'boss');
                setState('bossHP', 5);
                
                // Hide spheres below floor
                spheres.forEach(s => {
                  s.body.position.set(0, 0, -100);
                  s.body.velocity.set(0, 0, 0);
                });
                setState('spherePos', spheres.map(s => s.body.position));

                // Spawn Boss
                spawnBoss();
              }
            }
          });
        }
      });

      // Update spheres pos (Only if collecting)
      if (gameState === 'collecting') {
        spheres.forEach(({ mesh, body }) => {
          mesh.position.copy(body.position);
        });
        setState('spherePos', spheres.map(({ mesh }) => mesh.position));
      }

      // Host Boss AI and Projectiles handling
      if (gameState === 'boss' && bossBody) {
        // Strictly keep boss inside the roof arena bounds (X: -18 to 18, Y: -18 to 18)
        const boundLimit = 18.0;
        if (bossBody.position.x > boundLimit) {
          bossBody.position.x = boundLimit;
          bossBody.velocity.x = -Math.abs(bossBody.velocity.x) * 0.5; // bounce back
        }
        if (bossBody.position.x < -boundLimit) {
          bossBody.position.x = -boundLimit;
          bossBody.velocity.x = Math.abs(bossBody.velocity.x) * 0.5;
        }
        if (bossBody.position.y > boundLimit) {
          bossBody.position.y = boundLimit;
          bossBody.velocity.y = -Math.abs(bossBody.velocity.y) * 0.5;
        }
        if (bossBody.position.y < -boundLimit) {
          bossBody.position.y = -boundLimit;
          bossBody.velocity.y = Math.abs(bossBody.velocity.y) * 0.5;
        }

        // Respawn fallback if boss somehow drops below
        if (bossBody.position.z < -5) {
          bossBody.position.set(0, 0, 15);
          bossBody.velocity.set(0, 0, 0);
        }

        // Chaser AI
        let targetCar = null;
        let minDistance = Infinity;

        playersAndCars.forEach(({ car }) => {
          const dx = car.physics.car.chassis.body.position.x - bossBody.position.x;
          const dy = car.physics.car.chassis.body.position.y - bossBody.position.y;
          const dz = car.physics.car.chassis.body.position.z - bossBody.position.z;
          const dist = Math.sqrt(dx*dx + dy*dy + dz*dz);
          if (dist < minDistance) {
            minDistance = dist;
            targetCar = car;
          }
        });

        if (targetCar) {
          const targetPos = targetCar.physics.car.chassis.body.position;
          const dx = targetPos.x - bossBody.position.x;
          const dy = targetPos.y - bossBody.position.y;
          const dist = Math.sqrt(dx*dx + dy*dy);

          // Update AI state machine timers
          bossStateTimer -= delta;

          if (bossAIState === 'chasing') {
            // Flee from target player using forces
            if (dist > 0.1) {
              const dirX = -dx / dist; // Pointing AWAY from player
              const dirY = -dy / dist;

              // Apply fleeing force (slow-to-medium speed limit)
              const speedLimit = 4.8;
              const speed = Math.sqrt(bossBody.velocity.x*bossBody.velocity.x + bossBody.velocity.y*bossBody.velocity.y);
              
              let forceX = dirX * 220;
              let forceY = dirY * 220;

              // Avoid roof boundaries (boundary width/depth are -20 to 20, so steer away at -15/15)
              if (bossBody.position.x > 15) forceX = -320;
              if (bossBody.position.x < -15) forceX = 320;
              if (bossBody.position.y > 15) forceY = -320;
              if (bossBody.position.y < -15) forceY = 320;

              if (speed < speedLimit) {
                bossBody.force.x = forceX;
                bossBody.force.y = forceY;
              }

              // Look in the direction of fleeing/velocity
              if (Math.abs(bossBody.velocity.x) > 0.2 || Math.abs(bossBody.velocity.y) > 0.2) {
                const angle = Math.atan2(bossBody.velocity.y, bossBody.velocity.x);
                bossBody.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 0, 1), angle);
              } else {
                const awayAngle = Math.atan2(dirY, dirX);
                bossBody.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 0, 1), awayAngle);
              }
            }

            // Charge transition trigger: if player gets close, do a dash escape!
            if (dist < 4.5 && bossChargeCooldown <= 0) {
              bossAIState = 'preparing';
              bossStateTimer = 0.6; // 0.6s tell
              bossBody.velocity.set(0, 0, 0);
              bossBody.angularVelocity.set(0, 0, 0);
              chargeDirection.x = -dx / dist; // Dash AWAY
              chargeDirection.y = -dy / dist;
            }
          } 
          else if (bossAIState === 'preparing') {
            // Lock and aim escape direction
            bossBody.velocity.set(0, 0, 0);
            bossBody.angularVelocity.set(0, 0, 0);
            const angle = Math.atan2(chargeDirection.y, chargeDirection.x);
            bossBody.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 0, 1), angle);

            if (bossStateTimer <= 0) {
              bossAIState = 'charging';
              bossStateTimer = 0.6; // Dash escape for 0.6s
            }
          } 
          else if (bossAIState === 'charging') {
            // Dash away at high velocity to escape
            const chargeSpeed = 14.0;
            bossBody.velocity.x = chargeDirection.x * chargeSpeed;
            bossBody.velocity.y = chargeDirection.y * chargeSpeed;
            
            const angle = Math.atan2(chargeDirection.y, chargeDirection.x);
            bossBody.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 0, 1), angle);

            if (bossStateTimer <= 0) {
              bossAIState = 'recovering';
              bossStateTimer = 1.2; // brief recovery
              bossStunned = false;
              bossChargeCooldown = 4.0; // 4s cooldown
            }
          } 
          else if (bossAIState === 'recovering') {
            if (bossStunned) {
              // Stunned: stand still
              bossBody.velocity.set(0, 0, 0);
              bossBody.angularVelocity.set(0, 0, 0);
            } else {
              // Flee slowly
              if (dist > 0.1) {
                const dirX = -dx / dist;
                const dirY = -dy / dist;
                bossBody.velocity.x = dirX * 1.8;
                bossBody.velocity.y = dirY * 1.8;
                const awayAngle = Math.atan2(dirY, dirX);
                bossBody.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 0, 1), awayAngle);
              }
            }

            if (bossStateTimer <= 0) {
              bossAIState = 'chasing';
              bossStunned = false;
            }
          }

          if (bossChargeCooldown > 0) {
            bossChargeCooldown -= delta;
          }
        }

        // Sync boss states
        setState('bossAIState', bossAIState);
        setState('bossStunned', bossStunned);
        setState('bossPos', { x: bossBody.position.x, y: bossBody.position.y, z: bossBody.position.z });
        setState('bossQuat', { x: bossBody.quaternion.x, y: bossBody.quaternion.y, z: bossBody.quaternion.z, w: bossBody.quaternion.w });
        setState('projectilePos', projectilesList.map(p => ({ x: p.body.position.x, y: p.body.position.y, z: p.body.position.z })));
      }
    }

    // On client, get everyone's pos and update locally
    else {
      playersAndCars.forEach(({ player, car }) => {
        const pos = player.getState('pos');
        if (pos) {
          car.setPos(pos);
        }
        const quaternion = player.getState('quaternion');
        if (quaternion) {
          car.setQuaternion(quaternion);
        }
      });

      // Update sphere pos (Only if collecting)
      if (gameState === 'collecting') {
        const spherePos = getState('spherePos');
        if (spherePos) {
          spheres.forEach(({ mesh }, i) => {
            if (spherePos[i]) {
              mesh.position.copy(spherePos[i]);
            }
          });
        }
      }
    }

    // Client-side Boss mesh synchronization
    if (gameState === 'boss') {
      const bossPos = getState('bossPos');
      const bossQuat = getState('bossQuat');
      
      if (!bossContainer) {
        spawnBossMesh();
      }
      if (bossContainer && bossPos) {
        bossContainer.position.set(bossPos.x, bossPos.y, bossPos.z);
      }
      if (bossContainer && bossQuat) {
        bossContainer.quaternion.set(bossQuat.x, bossQuat.y, bossQuat.z, bossQuat.w);
      }

      // Animate wheels
      if (bossContainer && bossPos) {
        const speed = bossBody ? bossBody.velocity.length() : 7.0;
        bossContainer.children.forEach(child => {
          if (child.geometry && child.geometry.type === 'CylinderGeometry') {
            child.rotation.y += speed * 0.05;
          }
        });
      }

      // Handle boss hit flash animation and status color styling
      const hitEffect = getState('bossHitEffect');
      if (hitEffect && hitEffect.time > lastBossHitTime) {
        lastBossHitTime = hitEffect.time;
        bossFlashTime = 0.35;
        createSparks(new THREE.Vector3(hitEffect.pos.x, hitEffect.pos.y, hitEffect.pos.z), 0xffcc00);
        createExplosion(new THREE.Vector3(hitEffect.pos.x, hitEffect.pos.y, hitEffect.pos.z), 0xffcc00, '+50 PTS');
      }

      const bossAIStateClient = getState('bossAIState') || 'chasing';
      
      // Spawn dizzy stun sparks above boss when stunned
      if (getState('bossStunned') && bossPos) {
        if (Math.random() < 0.15) {
          const dizzySparkPos = new THREE.Vector3(bossPos.x + (Math.random()-0.5)*0.5, bossPos.y + (Math.random()-0.5)*0.5, bossPos.z + 0.9);
          createSparks(dizzySparkPos, 0xffd700); // dizzy golden stun indicators
        }
      }

      if (bossContainer) {
        if (bossFlashTime > 0) {
          bossFlashTime -= delta;
          bossContainer.children[0].material.emissive.setHex(0xffffff);
          bossContainer.children[0].material.color.setHex(0xffffff);
        } else if (bossAIStateClient === 'preparing') {
          // Warning pulse when locking target
          const pulse = 1.0 + Math.abs(Math.sin(Date.now() * 0.015)) * 1.5;
          bossContainer.children[0].material.emissive.setHex(0xff0000);
          bossContainer.children[0].material.color.setHex(0x220000);
          bossContainer.children[0].material.emissiveIntensity = pulse;
        } else if (bossAIStateClient === 'recovering' && getState('bossStunned')) {
          // Stun status glowing yellow
          bossContainer.children[0].material.emissive.setHex(0xffaa00);
          bossContainer.children[0].material.color.setHex(0x111100);
          bossContainer.children[0].material.emissiveIntensity = 0.9;
        } else {
          // Normal chaser state
          bossContainer.children[0].material.emissive.setHex(0x990000);
          bossContainer.children[0].material.color.setHex(0x0c0000);
          bossContainer.children[0].material.emissiveIntensity = 1.2;
        }
      }
    } else {
      if (bossContainer) {
        scene.remove(bossContainer);
        bossContainer = null;
      }
    }

    // Projectile meshes sync for all clients
    syncProjectileMeshes();

    // Trigger projectile impact locally
    const impactEffect = getState('projectileImpact');
    if (impactEffect && impactEffect.time > lastCollectTime) {
      lastCollectTime = impactEffect.time;
      createExplosion(new THREE.Vector3(impactEffect.pos.x, impactEffect.pos.y, impactEffect.pos.z), 0xff3300, '-20 PTS');
      
      // If local player was hit, trigger camera shake
      if (impactEffect.playerId === myPlayer().id) {
        cameraShake = 0.6;
      }
    }

    // Trigger Boss defeat explosions
    const defeatEffect = getState('bossDefeatEffect');
    if (defeatEffect && defeatEffect.time > lastBossDefeatTime) {
      lastBossDefeatTime = defeatEffect.time;
      createExplosion(new THREE.Vector3(defeatEffect.pos.x, defeatEffect.pos.y, defeatEffect.pos.z), 0xff00ff);
      createExplosion(new THREE.Vector3(defeatEffect.pos.x + 0.5, defeatEffect.pos.y, defeatEffect.pos.z), 0x00ffff);
      createExplosion(new THREE.Vector3(defeatEffect.pos.x - 0.5, defeatEffect.pos.y, defeatEffect.pos.z), 0xffaa00);
      if (bossContainer) {
        scene.remove(bossContainer);
        bossContainer = null;
      }
    }

    // Warning alert banner handler
    if (gameState === 'boss' && lastGameState === 'collecting') {
      const banner = document.getElementById('boss-warning-banner');
      if (banner) {
        banner.classList.remove('hidden');
        setTimeout(() => { banner.classList.add('hidden'); }, 3500);
      }
    }
    lastGameState = gameState;

    // Spin spheres visually
    if (gameState === 'collecting') {
      spheres.forEach(({ mesh }) => {
        mesh.rotation.x += delta * 0.4;
        mesh.rotation.y += delta * 0.8;
      });
    } else {
      // hide spheres meshes locally
      spheres.forEach(({ mesh }) => {
        mesh.position.set(0, 0, -100);
      });
    }

    // Follow my car with camera
    const pos = myPlayer().getState('pos') ? myPlayer().getState('pos')[0] : null;
    if (pos && gameState !== 'victory') {
      camera.position.copy(pos);
      camera.position.add(cameraCoords);

      // Camera shake decay
      if (cameraShake > 0) {
        cameraShake = Math.max(0, cameraShake - delta * 2.5);
        camera.position.x += (Math.random() - 0.5) * cameraShake * 3;
        camera.position.y += (Math.random() - 0.5) * cameraShake * 3;
        camera.position.z += (Math.random() - 0.5) * cameraShake * 3;
      }
    }

    // Emit drift particles (tire smoke) when sliding or braking
    playersAndCars.forEach(({ player, car }) => {
      const keysState = player.getState('keys') || {};
      const currentSpeed = car.physics.car.speed;
      const steering = Math.abs(car.physics.car.steering);
      
      if (currentSpeed > 0.015 && (steering > 0.08 || keysState.space || car.physics.controls.isPressed('brake'))) {
        const wheelPosList = car.pos();
        if (wheelPosList && wheelPosList[3] && wheelPosList[4]) {
          const leftBackPos = new THREE.Vector3(wheelPosList[3].x, wheelPosList[3].y, wheelPosList[3].z);
          const rightBackPos = new THREE.Vector3(wheelPosList[4].x, wheelPosList[4].y, wheelPosList[4].z);
          
          // Spawn particle for left wheel
          const leftMesh = new THREE.Mesh(driftGeometry, driftMaterial.clone());
          leftMesh.position.copy(leftBackPos);
          scene.add(leftMesh);
          driftParticles.push({
            mesh: leftMesh,
            life: 0.4,
            velocity: new THREE.Vector3((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, Math.random() * 0.3)
          });
          
          // Spawn particle for right wheel
          const rightMesh = new THREE.Mesh(driftGeometry, driftMaterial.clone());
          rightMesh.position.copy(rightBackPos);
          scene.add(rightMesh);
          driftParticles.push({
            mesh: rightMesh,
            life: 0.4,
            velocity: new THREE.Vector3((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, Math.random() * 0.3)
          });
        }
      }
    });

    // Update drift particles
    for (let i = driftParticles.length - 1; i >= 0; i--) {
      const dp = driftParticles[i];
      dp.mesh.position.addScaledVector(dp.velocity, delta);
      dp.life -= delta * 1.8;
      dp.mesh.material.opacity = Math.max(0, dp.life * 0.6);
      if (dp.life <= 0) {
        scene.remove(dp.mesh);
        dp.mesh.geometry.dispose();
        dp.mesh.material.dispose();
        driftParticles.splice(i, 1);
      }
    }

    // Update particle lifetimes and positions
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.mesh.position.addScaledVector(p.velocity, delta);
      p.velocity.z -= 9.8 * delta; // apply gravity
      p.life -= delta * 1.5;
      p.mesh.material.opacity = Math.max(0, p.life);
      if (p.life <= 0) {
        scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
        particles.splice(i, 1);
      }
    }

    // Trigger sphere collection particles
    const collectEffect = getState('collectEffect');
    if (collectEffect && collectEffect.time > lastCollectTime) {
      lastCollectTime = collectEffect.time;
      createExplosion(
        new THREE.Vector3(collectEffect.pos.x, collectEffect.pos.y, collectEffect.pos.z),
        collectEffect.color,
        '+10 PTS'
      );
    }

    // Update Live Scoreboard Panel
    const listContainer = document.getElementById('leaderboard-list');
    if (listContainer) {
      const sortedPlayers = playersAndCars.map(p => p.player).sort((a, b) => (b.getState('score') || 0) - (a.getState('score') || 0));
      let html = '';
      sortedPlayers.forEach((player, index) => {
        const isMe = player.id === myPlayer().id;
        const score = player.getState('score') || 0;
        const profile = player.getProfile();
        const color = profile.color.hex;
        const name = profile.name;
        html += `
          <div class="leaderboard-item ${isMe ? 'me' : ''}">
            <span class="rank">#${index + 1}</span>
            <span class="player-avatar" style="color: ${color}; background-color: ${color}"></span>
            <span class="player-name">${name}</span>
            <span class="player-score">${score}</span>
          </div>
        `;
      });
      if (html) {
        listContainer.innerHTML = html;
      }
    }

    // Update HUD stage indicators
    const progressPanel = document.getElementById('phase-progress');
    const bossPanel = document.getElementById('boss-panel');
    
    if (gameState === 'collecting') {
      progressPanel?.classList.remove('hidden');
      bossPanel?.classList.add('hidden');
      
      const barFill = document.getElementById('progress-bar-fill');
      if (barFill) barFill.style.width = `${Math.min((spheresCollected / 10) * 100, 100)}%`;
      
      const valText = document.getElementById('progress-val-text');
      if (valText) valText.innerText = `${spheresCollected} / 10`;
    } 
    else if (gameState === 'boss') {
      progressPanel?.classList.add('hidden');
      bossPanel?.classList.remove('hidden');
      
      const bossBar = document.getElementById('boss-hp-bar');
      if (bossBar) bossBar.style.width = `${Math.min((bossHP / 5) * 100, 100)}%`;
      
      const bossHpText = document.getElementById('boss-hp-text');
      if (bossHpText) bossHpText.innerText = `${bossHP} / 5 HP`;
    } 
    else {
      progressPanel?.classList.add('hidden');
      bossPanel?.classList.add('hidden');
    }

    // Update Victory Screen overlay
    updateVictoryUI();

    // Update Live Speedometer
    const myCarPair = playersAndCars.find(p => p.player.id === myPlayer().id);
    if (myCarPair && myCarPair.car && myCarPair.car.physics && myCarPair.car.physics.car) {
      const currentSpeed = Math.round(myCarPair.car.physics.car.speed * 400);
      document.getElementById('speed-val').innerText = currentSpeed.toString().padStart(2, '0');
      
      const gaugeFill = document.getElementById('speed-gauge-fill');
      if (gaugeFill) {
        const maxVisualSpeed = 150;
        const percentage = Math.min(currentSpeed / maxVisualSpeed, 1);
        const offset = 283 - (283 * percentage * 0.75);
        gaugeFill.style.strokeDashoffset = offset;
      }

      const boostCharge = document.getElementById('boost-charge');
      if (boostCharge) {
        const keysState = myPlayer().getState('keys') || {};
        const hasBoost = keysState.shift || myCarPair.car.physics.controls.isPressed('boost');
        boostCharge.style.width = hasBoost ? '100%' : '20%';
        boostCharge.style.background = hasBoost ? 'var(--neon-pink)' : 'linear-gradient(90deg, var(--neon-blue), var(--neon-purple))';
      }
    }
  });

  function updateVictoryUI() {
    const gameState = getState('gameState') || 'collecting';
    const victoryScreen = document.getElementById('victory-screen');
    
    if (gameState === 'victory') {
      if (!victoryActive) {
        victoryActive = true;
        victoryScreen?.classList.remove('hidden');
        victoryScreen?.classList.add('overlay');

        // Extract ranks
        const finalRanking = playersAndCars.map(p => p.player).sort((a, b) => (b.getState('score') || 0) - (a.getState('score') || 0));
        
        // Winner card podium
        const winner = finalRanking[0];
        if (winner) {
          document.getElementById('winner-name').innerText = winner.getProfile().name;
          document.getElementById('winner-score').innerText = `${winner.getState('score') || 0} PTS`;
        }

        // Leaderboard listing
        const listContainer = document.getElementById('victory-leaderboard');
        if (listContainer) {
          let html = '';
          finalRanking.forEach((player, index) => {
            const isMe = player.id === myPlayer().id;
            const score = player.getState('score') || 0;
            const profile = player.getProfile();
            const color = profile.color.hex;
            const name = profile.name;
            html += `
              <div class="leaderboard-item ${isMe ? 'me' : ''}">
                <span class="rank">#${index + 1}</span>
                <span class="player-avatar" style="color: ${color}; background-color: ${color}"></span>
                <span class="player-name">${name}</span>
                <span class="player-score">${score}</span>
              </div>
            `;
          });
          listContainer.innerHTML = html;
        }

        // Show Play Again if host
        const playAgainBtn = document.getElementById('btn-play-again');
        if (isHost() && playAgainBtn) {
          playAgainBtn.classList.remove('hidden');
        }
      }
    } else {
      if (victoryActive) {
        victoryActive = false;
        victoryScreen?.classList.add('hidden');
        victoryScreen?.classList.remove('overlay');
      }
    }
  }
}

window._USETEMPSTORAGE = true;
// Start game
insertCoin({
  skipLobby: true,
}).then(() => {
  setupGame();
})
