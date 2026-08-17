import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const CARD_WIDTH = 3.4;
const CARD_HEIGHT = 2.2;
const CARD_DEPTH = 0.055;

const CARD_DEFINITIONS = [
  {
    id: "card1",
    label: "Tarjeta 1",
    images: { a: "./tarjeta 1 A.png", b: "./tarjeta 1 B.png" },
    position: [-1.85, 0.15, 0.08],
    rotation: [0, 0, 0],
    renderOrder: 20,
  },
  {
    id: "card2",
    label: "Tarjeta 2",
    images: { a: "./tarjeta 2 A.png", b: "./tarjeta 2 B.png" },
    position: [1.85, -0.15, 0],
    rotation: [0, 0, 0],
    renderOrder: 10,
  },
];

const container = document.querySelector("#scene");
const loading = document.querySelector("#loading");
const selectionLabel = document.querySelector("#selection-label");
const snapSelect = document.querySelector("#rotation-snap");
const toast = document.querySelector("#toast");

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0d10);
scene.fog = new THREE.Fog(0x0b0d10, 16, 28);

const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 80);
camera.position.set(0, 0, 10.5);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: false,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.append(renderer.domElement);

const orbit = new OrbitControls(camera, renderer.domElement);
orbit.enableDamping = true;
orbit.dampingFactor = 0.08;
orbit.screenSpacePanning = true;
orbit.enableRotate = false;
orbit.mouseButtons.LEFT = THREE.MOUSE.PAN;
orbit.mouseButtons.RIGHT = THREE.MOUSE.PAN;
orbit.touches.ONE = THREE.TOUCH.PAN;
orbit.touches.TWO = THREE.TOUCH.DOLLY_PAN;
orbit.minDistance = 3;
orbit.maxDistance = 24;
orbit.target.set(0, 0, 0);
orbit.update();

scene.add(new THREE.HemisphereLight(0xdce7f5, 0x252018, 1.5));
const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
keyLight.position.set(4, 7, 9);
scene.add(keyLight);

const grid = new THREE.GridHelper(18, 36, 0x414852, 0x252a31);
grid.rotation.x = Math.PI / 2;
grid.position.z = -0.45;
grid.material.transparent = true;
grid.material.opacity = 0.42;
scene.add(grid);

const backdrop = new THREE.Mesh(
  new THREE.PlaneGeometry(40, 30),
  new THREE.MeshBasicMaterial({ color: 0x101318 }),
);
backdrop.position.z = -0.5;
scene.add(backdrop);

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1));
const dragPoint = new THREE.Vector3();
const dragOffset = new THREE.Vector3();
const rotationAxis = new THREE.Vector3(0, 0, 1);
const cards = new Map();
const activeTouches = new Map();
let selectedCard = null;
let draggedCard = null;
let touchCard = null;
let rotatingCard = null;
let lastTouchAngle = 0;
let toastTimer = null;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.addEventListener("load", () => resolve(image), { once: true });
    image.addEventListener(
      "error",
      () => reject(new Error(`No se pudo cargar ${src}`)),
      { once: true },
    );
    image.src = src;
  });
}

function makeFaceTexture(image) {
  const texture = new THREE.Texture(image);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  texture.needsUpdate = true;
  return texture;
}

async function createCard(definition) {
  const [imageA, imageB] = await Promise.all([
    loadImage(definition.images.a),
    loadImage(definition.images.b),
  ]);
  const faceA = makeFaceTexture(imageA);
  const faceB = makeFaceTexture(imageB);
  const group = new THREE.Group();
  group.name = definition.label;
  group.userData.cardId = definition.id;
  group.userData.label = definition.label;
  group.userData.lockedZ = definition.position[2];

  const faceGeometry = new THREE.PlaneGeometry(CARD_WIDTH, CARD_HEIGHT);
  const front = new THREE.Mesh(
    faceGeometry,
    new THREE.MeshBasicMaterial({
      map: faceA,
      transparent: true,
      alphaTest: 0.01,
      depthTest: false,
      depthWrite: false,
      side: THREE.FrontSide,
    }),
  );
  front.renderOrder = definition.renderOrder;
  front.position.z = CARD_DEPTH / 2 + 0.001;
  front.userData.card = group;
  group.add(front);

  const back = new THREE.Mesh(
    faceGeometry,
    new THREE.MeshBasicMaterial({
      map: faceB,
      transparent: true,
      alphaTest: 0.01,
      depthTest: false,
      depthWrite: false,
      side: THREE.FrontSide,
    }),
  );
  back.renderOrder = definition.renderOrder;
  back.position.z = -(CARD_DEPTH / 2 + 0.001);
  back.rotation.y = Math.PI;
  back.userData.card = group;
  group.add(back);

  const outline = new THREE.LineSegments(
    new THREE.EdgesGeometry(
      new THREE.BoxGeometry(CARD_WIDTH + 0.035, CARD_HEIGHT + 0.035, CARD_DEPTH + 0.025),
    ),
    new THREE.LineBasicMaterial({
      color: 0xf2c94c,
      transparent: true,
      opacity: 0.95,
      depthTest: false,
    }),
  );
  outline.visible = false;
  outline.renderOrder = definition.renderOrder + 2;
  group.userData.outline = outline;
  group.add(outline);

  applyInitialTransform(group, definition);
  scene.add(group);
  cards.set(definition.id, group);
  return group;
}

function applyInitialTransform(card, definition) {
  card.position.fromArray(definition.position);
  card.rotation.fromArray(definition.rotation);
}

function selectCard(card) {
  if (selectedCard === card) return;

  if (selectedCard) selectedCard.userData.outline.visible = false;
  selectedCard = card;
  document.querySelectorAll("[data-select]").forEach((button) => {
    button.classList.toggle("active", button.dataset.select === card?.userData.cardId);
  });

  if (!card) {
    selectionLabel.textContent = "Ninguna";
    return;
  }

  card.userData.outline.visible = true;
  selectionLabel.textContent = card.userData.label;
}

function runCardAction(action) {
  if (!selectedCard) {
    showToast("Selecciona una tarjeta");
    return;
  }

  switch (action) {
    case "flip":
      selectedCard.rotateY(Math.PI);
      break;
    case "center":
      selectedCard.position.x = 0;
      selectedCard.position.y = 0;
      break;
    case "rotate-left":
      selectedCard.rotateOnWorldAxis(
        rotationAxis,
        THREE.MathUtils.degToRad(Number(snapSelect.value)),
      );
      break;
    case "rotate-right":
      selectedCard.rotateOnWorldAxis(
        rotationAxis,
        -THREE.MathUtils.degToRad(Number(snapSelect.value)),
      );
      break;
    default:
      break;
  }
}

function showToast(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add("visible");
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 1700);
}

function updatePointer(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
}

function getCardMeshes() {
  return [...cards.values()].flatMap((card) =>
    card.children.filter((child) => child.isMesh),
  );
}

function getTouchAngle() {
  const [first, second] = [...activeTouches.values()];
  return Math.atan2(second.y - first.y, second.x - first.x);
}

function handlePointerDown(event) {
  if (event.button !== 0) return;
  if (event.pointerType === "touch") {
    activeTouches.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (touchCard && activeTouches.size >= 2) {
      event.preventDefault();
      draggedCard = null;
      orbit.enabled = false;
      if (activeTouches.size === 2) {
        rotatingCard = touchCard;
        lastTouchAngle = getTouchAngle();
      }
      renderer.domElement.setPointerCapture(event.pointerId);
      return;
    }
  }

  updatePointer(event);
  const hit = raycaster.intersectObjects(getCardMeshes(), false)[0];
  const card = hit?.object.userData.card;
  if (!card) return;

  event.preventDefault();
  selectCard(card);
  draggedCard = card;
  if (event.pointerType === "touch") touchCard = card;
  orbit.enabled = false;
  dragPlane.constant = -card.userData.lockedZ;
  if (raycaster.ray.intersectPlane(dragPlane, dragPoint)) {
    dragOffset.copy(dragPoint).sub(card.position);
  }
  renderer.domElement.setPointerCapture(event.pointerId);
}

function handlePointerMove(event) {
  if (event.pointerType === "touch" && activeTouches.has(event.pointerId)) {
    activeTouches.set(event.pointerId, { x: event.clientX, y: event.clientY });
  }

  if (rotatingCard && activeTouches.size >= 2) {
    event.preventDefault();
    const angle = getTouchAngle();
    const delta = Math.atan2(
      Math.sin(angle - lastTouchAngle),
      Math.cos(angle - lastTouchAngle),
    );
    rotatingCard.rotateOnWorldAxis(rotationAxis, -delta);
    lastTouchAngle = angle;
    return;
  }

  if (!draggedCard) {
    if (touchCard) event.preventDefault();
    return;
  }
  event.preventDefault();
  updatePointer(event);
  if (raycaster.ray.intersectPlane(dragPlane, dragPoint)) {
    draggedCard.position.x = dragPoint.x - dragOffset.x;
    draggedCard.position.y = dragPoint.y - dragOffset.y;
    draggedCard.position.z = draggedCard.userData.lockedZ;
  }
}

function handlePointerUp(event) {
  if (event.pointerType === "touch") {
    activeTouches.delete(event.pointerId);
  }
  if (renderer.domElement.hasPointerCapture(event.pointerId)) {
    renderer.domElement.releasePointerCapture(event.pointerId);
  }

  if (touchCard) {
    if (activeTouches.size < 2) rotatingCard = null;
    if (activeTouches.size > 0) return;
    touchCard = null;
    draggedCard = null;
    queueMicrotask(() => {
      orbit.enabled = true;
    });
    return;
  }

  if (!draggedCard) return;
  draggedCard = null;
  queueMicrotask(() => {
    orbit.enabled = true;
  });
}

function handleKeyboard(event) {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) {
    return;
  }

  const key = event.key.toLowerCase();
  const actions = {
    "1": () => selectCard(cards.get("card1")),
    "2": () => selectCard(cards.get("card2")),
    f: () => runCardAction("flip"),
    arrowleft: () => runCardAction("rotate-left"),
    arrowright: () => runCardAction("rotate-right"),
    escape: () => selectCard(null),
  };

  if (actions[key]) {
    event.preventDefault();
    actions[key]();
  }
}

function bindUi() {
  document.querySelectorAll("[data-select]").forEach((button) => {
    button.addEventListener("click", () => selectCard(cards.get(button.dataset.select)));
  });
  document.querySelectorAll("[data-action]").forEach((button) => {
    button.addEventListener("click", () => runCardAction(button.dataset.action));
  });
  renderer.domElement.addEventListener("pointerdown", handlePointerDown, true);
  renderer.domElement.addEventListener("pointermove", handlePointerMove, true);
  renderer.domElement.addEventListener("pointerup", handlePointerUp, true);
  renderer.domElement.addEventListener("pointercancel", handlePointerUp, true);
  document.addEventListener("dblclick", (event) => event.preventDefault());
  window.addEventListener("keydown", handleKeyboard);
  window.addEventListener("resize", resize);
}

function resize() {
  const width = container.clientWidth;
  const height = container.clientHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}

function animate() {
  orbit.update();
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

async function init() {
  try {
    await Promise.all(CARD_DEFINITIONS.map(createCard));
    bindUi();
    resize();
    selectCard(cards.get("card1"));
    loading.classList.add("hidden");
    setTimeout(() => {
      document.querySelector("#hint").style.opacity = "0";
    }, 6500);
    animate();
  } catch (error) {
    console.error(error);
    loading.innerHTML = `<strong>No se pudieron cargar las imágenes.</strong><span>Abre la app desde un servidor HTTP local.</span>`;
    loading.classList.add("error");
  }
}

init();
