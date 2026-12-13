import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

const $ = (id) => document.getElementById(id);
const sceneHost = $('scene-container');
const video = $('webcam');
const leftCanvas = $('leftHandCanvas');
const rightCanvas = $('rightHandCanvas');
const leftCtx = leftCanvas.getContext('2d');
const rightCtx = rightCanvas.getContext('2d');

let selectedColor = '#38bdf8';
let mode = 'build';
let stream = null;
let landmarker = null;
let tracking = false;
let animationFrame = 0;
let lastVideoTime = -1;
let previousLeft = null;
let previousRightPinch = false;
let previousRightFist = false;
let twoHandGesture = false;
let twoHandBase = null;

// Three.js scene
const scene = new THREE.Scene();
scene.background = new THREE.Color('#091321');
scene.fog = new THREE.Fog('#091321', 20, 55);
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
camera.position.set(8, 7, 10);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
sceneHost.appendChild(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.target.set(0, 1, 0);
scene.add(new THREE.HemisphereLight(0xd8edff, 0x26344a, 2));
const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
keyLight.position.set(7, 12, 8);
keyLight.castShadow = true;
scene.add(keyLight);
const fillLight = new THREE.DirectionalLight(0x4aa9ff, 0.65);
fillLight.position.set(-7, 5, -5);
scene.add(fillLight);
const grid = new THREE.GridHelper(30, 30, '#315574', '#1b3047');
scene.add(grid);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ color: '#101c2c', roughness: 1 }));
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.035;
floor.receiveShadow = true;
scene.add(floor);
const voxelGroup = new THREE.Group();
scene.add(voxelGroup);
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const cubeGeometry = new THREE.BoxGeometry(1, 1, 1);

function resizeScene() {
  const width = Math.max(sceneHost.clientWidth, 1);
  const height = Math.max(sceneHost.clientHeight, 1);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}
new ResizeObserver(resizeScene).observe(sceneHost);
resizeScene();

function updateCount() { $('blockCount').textContent = String(voxelGroup.children.length); }
function addVoxel(x, y, z, color = selectedColor) {
  const mesh = new THREE.Mesh(cubeGeometry, new THREE.MeshStandardMaterial({ color, roughness: 0.72 }));
  mesh.position.set(Math.round(x), Math.round(y), Math.round(z));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.voxel = true;
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(cubeGeometry), new THREE.LineBasicMaterial({ color: '#07111f', transparent: true, opacity: 0.75 }));
  mesh.add(edges);
  voxelGroup.add(mesh);
  updateCount();
  return mesh;
}
function clearVoxels() {
  for (const mesh of [...voxelGroup.children]) {
    voxelGroup.remove(mesh);
    mesh.material.dispose();
    mesh.children.forEach((child) => { child.geometry?.dispose(); child.material?.dispose(); });
  }
  updateCount();
}
function resetWorld() {
  clearVoxels();
  const sample = [
    [-1,0,0,'#38bdf8'],[0,0,0,'#22c55e'],[1,0,0,'#f59e0b'],
    [-1,1,0,'#a78bfa'],[0,1,0,'#38bdf8'],[1,1,0,'#ef4444'],
    [0,2,0,'#f59e0b'],[0,0,1,'#22c55e'],[0,0,-1,'#a78bfa']
  ];
  sample.forEach(([x,y,z,c]) => addVoxel(x,y,z,c));
  voxelGroup.scale.setScalar(1);
  voxelGroup.rotation.set(0,0,0);
}
function screenRay(x, y) {
  pointer.set(x * 2 - 1, -(y * 2 - 1));
  raycaster.setFromCamera(pointer, camera);
  return raycaster.intersectObjects(voxelGroup.children, false);
}
function buildAtScreen(x = 0.5, y = 0.5) {
  const hits = screenRay(x, y);
  if (hits.length) {
    const hit = hits[0];
    const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    const target = hit.object.position.clone().add(normal);
    addVoxel(target.x, target.y, target.z);
  } else {
    addVoxel(Math.round((x - 0.5) * 6), 0, Math.round((y - 0.5) * 6));
  }
}
function deleteAtScreen(x, y) {
  const hits = screenRay(x, y);
  if (!hits.length) return false;
  const mesh = hits[0].object;
  voxelGroup.remove(mesh);
  mesh.material.dispose();
  mesh.children.forEach((child) => { child.geometry?.dispose(); child.material?.dispose(); });
  updateCount();
  return true;
}
function setMode(next) {
  mode = next;
  $('buildModeBtn').classList.toggle('active', mode === 'build');
  $('deleteModeBtn').classList.toggle('active', mode === 'delete');
}
$('buildModeBtn').addEventListener('click', () => setMode('build'));
$('deleteModeBtn').addEventListener('click', () => setMode('delete'));
$('resetViewBtn').addEventListener('click', () => {
  camera.position.set(8, 7, 10);
  controls.target.set(0, 1, 0);
  controls.update();
});
$('resetWorldBtn').addEventListener('click', resetWorld);
$('clearBtn').addEventListener('click', clearVoxels);
$('addBtn').addEventListener('click', () => addVoxel(Math.floor(Math.random() * 5) - 2, 0, Math.floor(Math.random() * 5) - 2));
document.querySelectorAll('.swatch').forEach((button) => button.addEventListener('click', () => {
  selectedColor = button.dataset.color;
  document.querySelectorAll('.swatch').forEach((item) => item.classList.toggle('selected', item === button));
}));
renderer.domElement.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  const rect = renderer.domElement.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width;
  const y = (event.clientY - rect.top) / rect.height;
  if (mode === 'build') buildAtScreen(x, y); else deleteAtScreen(x, y);
});

// Camera devices: ask permission only after the user presses Activate.
async function refreshDevices() {
  const devices = await navigator.mediaDevices.enumerateDevices();
  const cameras = devices.filter((d) => d.kind === 'videoinput');
  const old = $('cameraSelect').value;
  $('cameraSelect').innerHTML = '<option value="">Choose camera device</option>';
  cameras.forEach((device, i) => {
    const option = document.createElement('option');
    option.value = device.deviceId;
    option.textContent = device.label || `Camera ${i + 1}`;
    $('cameraSelect').appendChild(option);
  });
  if (cameras.some((d) => d.deviceId === old)) $('cameraSelect').value = old;
  else {
    const iriun = cameras.find((d) => /iriun/i.test(d.label));
    if (iriun) $('cameraSelect').value = iriun.deviceId;
    else if (cameras[0]) $('cameraSelect').value = cameras[0].deviceId;
  }
}
async function stopCamera() {
  tracking = false;
  cancelAnimationFrame(animationFrame);
  if (stream) stream.getTracks().forEach((track) => track.stop());
  stream = null;
  video.srcObject = null;
  video.style.display = 'none';
  $('cameraPlaceholder').style.display = 'flex';
  $('cameraBtn').textContent = 'ACTIVATE CAMERA';
  $('cameraSystemStatus').textContent = 'OFFLINE';
  $('trackingStatus').textContent = 'WAITING';
  $('systemStatus').textContent = 'SYSTEM READY';
  $('systemDot').style.background = '#22c55e';
  clearHandUI();
}
async function initializeLandmarker() {
  if (landmarker) return;
  $('cameraStatus').textContent = 'Loading MediaPipe hand model…';
  const vision = await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
  landmarker = await HandLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
      delegate: 'CPU'
    },
    runningMode: 'VIDEO',
    numHands: 2,
    minHandDetectionConfidence: 0.55,
    minHandPresenceConfidence: 0.55,
    minTrackingConfidence: 0.55
  });
}
async function startCamera() {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera API tidak tersedia. Gunakan localhost atau HTTPS.');
  $('cameraBtn').disabled = true;
  $('cameraBtn').textContent = 'CONNECTING…';
  try {
    if (stream) await stopCamera();
    const deviceId = $('cameraSelect').value;
    const constraints = { audio: false, video: deviceId ? { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } } : { width: { ideal: 1280 }, height: { ideal: 720 } } };
    stream = await navigator.mediaDevices.getUserMedia(constraints);
    video.srcObject = stream;
    await video.play();
    video.style.display = 'block';
    $('cameraPlaceholder').style.display = 'none';
    await refreshDevices();
    await initializeLandmarker();
    tracking = true;
    $('cameraBtn').textContent = 'STOP CAMERA';
    $('cameraSystemStatus').textContent = 'ONLINE';
    $('trackingStatus').textContent = 'ACTIVE';
    $('cameraStatus').textContent = 'Camera connected. Hold hands clearly in frame; left/right labels use physical hand sides.';
    $('systemStatus').textContent = 'SYSTEM ACTIVE';
    $('systemDot').style.background = '#38bdf8';
    detectLoop();
  } catch (error) {
    console.error(error);
    $('cameraStatus').textContent = error.message || 'Camera initialization failed.';
    $('cameraSystemStatus').textContent = 'ERROR';
    if (stream) stream.getTracks().forEach((track) => track.stop());
    stream = null;
    video.srcObject = null;
    video.style.display = 'none';
    $('cameraPlaceholder').style.display = 'flex';
    $('cameraBtn').textContent = 'ACTIVATE CAMERA';
  } finally {
    $('cameraBtn').disabled = false;
  }
}
$('cameraBtn').addEventListener('click', async () => {
  if (tracking || stream) await stopCamera(); else await startCamera();
});
$('cameraSelect').addEventListener('change', async () => {
  if (tracking) await startCamera();
});

// MediaPipe helpers. Input video is mirrored visually only; coordinates remain camera-space.
function pointDistance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function pinch(landmarks) { return pointDistance(landmarks[4], landmarks[8]) < 0.065; }
function fist(landmarks) {
  // Compare fingertip-to-wrist and PIP-to-wrist distances. This is more
  // orientation-tolerant than checking image Y alone.
  const wrist = landmarks[0];
  const pairs = [[8,6],[12,10],[16,14],[20,18]];
  const folded = pairs.filter(([tip,pip]) =>
    pointDistance(landmarks[tip], wrist) < pointDistance(landmarks[pip], wrist) * 1.12
  ).length;
  return folded >= 3;
}
function gestureName(points) { return pinch(points) ? 'Pinch' : fist(points) ? 'Fist' : 'Open hand'; }
// MediaPipe handedness assumes a mirrored selfie image. The app sends the
// unmirrored camera frame to the model (only the preview is CSS-mirrored),
// therefore swap MediaPipe's labels to match the user's physical left/right.
const SWAP_MEDIAPIPE_HAND_LABELS = true;
function handedness(result, index) {
  const name = result.handednesses?.[index]?.[0]?.categoryName;
  if (name !== 'Left' && name !== 'Right') return index === 0 ? 'Left' : 'Right';
  if (!SWAP_MEDIAPIPE_HAND_LABELS) return name;
  return name === 'Left' ? 'Right' : 'Left';
}
const links = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
function drawSkeleton(ctx, canvas, points, color) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#101e31'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (!points) { ctx.fillStyle = '#71839b'; ctx.font = '11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('NO HAND DETECTED', canvas.width / 2, canvas.height / 2); return; }
  ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.lineCap = 'round';
  links.forEach(([a,b]) => { ctx.beginPath(); ctx.moveTo(points[a].x * canvas.width, points[a].y * canvas.height); ctx.lineTo(points[b].x * canvas.width, points[b].y * canvas.height); ctx.stroke(); });
  points.forEach((p) => { ctx.beginPath(); ctx.arc(p.x * canvas.width, p.y * canvas.height, 3.2, 0, Math.PI * 2); ctx.fillStyle = '#e6f7ff'; ctx.fill(); });
}
function clearHandUI() {
  drawSkeleton(leftCtx, leftCanvas, null, '#38bdf8');
  drawSkeleton(rightCtx, rightCanvas, null, '#22c55e');
  $('leftStatus').textContent = 'NOT FOUND'; $('rightStatus').textContent = 'NOT FOUND';
  $('leftGesture').textContent = 'None'; $('rightGesture').textContent = 'None';
  $('leftAction').textContent = 'Idle'; $('rightAction').textContent = 'Idle';
  $('handCount').innerHTML = '0 <em>/ 2</em>'; $('landmarkCount').textContent = '0';
  $('bimanualAction').textContent = 'Waiting for both hands'; $('handDistance').textContent = '—'; $('handSystemStatus').textContent = 'Standby';
  previousLeft = null; previousRightPinch = false; previousRightFist = false; twoHandGesture = false; twoHandBase = null;
}
function processLeft(points) {
  if (pinch(points)) {
    if (previousLeft) {
      voxelGroup.rotation.y += (points[8].x - previousLeft.x) * 3.2;
      voxelGroup.rotation.x += (points[8].y - previousLeft.y) * 2.0;
      voxelGroup.rotation.x = THREE.MathUtils.clamp(voxelGroup.rotation.x, -0.8, 0.8);
    }
    $('leftAction').textContent = 'Orbiting group';
  } else $('leftAction').textContent = 'Idle';
  previousLeft = { x: points[8].x, y: points[8].y };
}
function processRight(points) {
  const isPinch = pinch(points);
  const isFist = fist(points);
  if (isPinch && !previousRightPinch) {
    if (mode === 'build') { buildAtScreen(points[8].x, points[8].y); $('rightAction').textContent = 'Block added'; }
  } else if (isFist && !previousRightFist) {
    const removed = deleteAtScreen(points[8].x, points[8].y);
    $('rightAction').textContent = removed ? 'Block deleted' : 'No block targeted';
  } else if (!isPinch && !isFist) $('rightAction').textContent = 'Idle';
  previousRightPinch = isPinch;
  previousRightFist = isFist;
}
function processTwoHands(left, right) {
  const bothPinch = pinch(left) && pinch(right);
  if (!bothPinch) {
    twoHandGesture = false;
    twoHandBase = null;
    $('bimanualAction').textContent = 'Waiting for both hands';
    $('handSystemStatus').textContent = 'Tracking active';
    $('handDistance').textContent = '—';
    return false;
  }
  const a = left[8], b = right[8];
  const dist = Math.max(pointDistance(a, b), 0.01);
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  if (!twoHandGesture) {
    twoHandGesture = true;
    twoHandBase = { dist, angle, scale: voxelGroup.scale.x, rotation: voxelGroup.rotation.y };
  } else {
    voxelGroup.scale.setScalar(THREE.MathUtils.clamp(twoHandBase.scale * dist / twoHandBase.dist, 0.45, 3));
    let delta = angle - twoHandBase.angle;
    if (delta > Math.PI) delta -= Math.PI * 2;
    if (delta < -Math.PI) delta += Math.PI * 2;
    voxelGroup.rotation.y = twoHandBase.rotation + delta;
  }
  $('bimanualAction').textContent = 'Scaling / rotating';
  $('handSystemStatus').textContent = 'Bimanual active';
  $('handDistance').textContent = dist.toFixed(3);
  return true;
}
function detectLoop() {
  if (!tracking || !landmarker) return;
  if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    const result = landmarker.detectForVideo(video, performance.now());
    let left = null, right = null;
    result.landmarks.forEach((points, index) => { if (handedness(result, index) === 'Left') left = points; else right = points; });
    drawSkeleton(leftCtx, leftCanvas, left, '#38bdf8');
    drawSkeleton(rightCtx, rightCanvas, right, '#22c55e');
    $('leftStatus').textContent = left ? 'DETECTED' : 'NOT FOUND';
    $('rightStatus').textContent = right ? 'DETECTED' : 'NOT FOUND';
    $('leftGesture').textContent = left ? gestureName(left) : 'None';
    $('rightGesture').textContent = right ? gestureName(right) : 'None';
    $('leftAction').textContent = left ? (pinch(left) ? 'Move to rotate' : 'Ready') : 'Idle';
    $('rightAction').textContent = right ? (pinch(right) ? 'Pinch to add' : fist(right) ? 'Fist to delete' : 'Ready') : 'Idle';
    $('handCount').innerHTML = `${Number(!!left) + Number(!!right)} <em>/ 2</em>`;
    $('landmarkCount').textContent = String((left ? 21 : 0) + (right ? 21 : 0));
    const bothActive = left && right && processTwoHands(left, right);
    if (!left) { previousLeft = null; $('leftAction').textContent = 'Idle'; }
    if (!right) { previousRightPinch = false; previousRightFist = false; $('rightAction').textContent = 'Idle'; }
    if (left && !bothActive) processLeft(left);
    if (right && !bothActive) processRight(right);
  }
  animationFrame = requestAnimationFrame(detectLoop);
}

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
resetWorld();
clearHandUI();
animate();
refreshDevices().catch((error) => { console.warn('Camera enumeration:', error); $('cameraStatus').textContent = 'Camera device list will load after permission is granted.'; });
console.info('Hand Voxel Studio initialized.');
