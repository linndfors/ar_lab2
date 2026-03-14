import * as THREE from "three";
import { ARButton } from "three/addons/webxr/ARButton.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

let container, camera, scene, renderer, reticle, controller, directionalLight;
let models = [];
let baseModel = null;
let originalMaterials = new Map();

let currentMaterial = "realistic";
let isLightEnabled = true;
let lightIntensity = 3.0;
let isJumpEnabled = true;
let isRotationEnabled = true;

const materials = {
    gold: new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 1.0, roughness: 0.1 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1.0, roughness: 0.05 }),
    glass: new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.4, transmission: 0.9, roughness: 0.1 }),
    glow: new THREE.MeshStandardMaterial({ color: 0xadff2f, emissive: 0xadff2f, emissiveIntensity: 1 }) 
};

let hitTestSource = null;
let localSpace = null;
let hitTestSourceInitialized = false;

const modelUrl = "https://raw.githubusercontent.com/linndfors/ar_lab2/refs/heads/main/task4/scene.gltf"; 

init();
animate();

function init() {
    container = document.createElement("div");
    document.body.appendChild(container);

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.01, 20);

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.xr.enabled = true;
    container.appendChild(renderer.domElement);

    // Світло (важливо для реалістичних фруктів)
    directionalLight = new THREE.DirectionalLight(0xffffff, lightIntensity);
    directionalLight.position.set(2, 4, 2);
    scene.add(directionalLight);
    scene.add(new THREE.AmbientLight(0xffffff, 0.8));

    const loader = new GLTFLoader();
    loader.load(modelUrl, (gltf) => {
        baseModel = gltf.scene;
        
        // Авто-масштабування (робимо об'єкт розміром ~15см)
        const box = new THREE.Box3().setFromObject(baseModel);
        const size = box.getSize(new THREE.Vector3()).length();
        const scale = 0.15 / size;
        baseModel.scale.setScalar(scale);

        baseModel.traverse((child) => {
            if (child.isMesh) {
                originalMaterials.set(child.name || child.uuid, child.material);
            }
        });
        console.log("Fruit/Vegetable model preloaded!");
    });

    controller = renderer.xr.getController(0);
    controller.addEventListener("select", onSelect);
    scene.add(controller);

    addReticleToScene();

    const button = ARButton.createButton(renderer, {
        requiredFeatures: ["hit-test"],
        onSessionStarted: () => document.getElementById("controls").classList.remove("hidden")
    });
    document.body.appendChild(button);

    setupUI();
    window.addEventListener("resize", onWindowResize, false);
}

function addReticleToScene() {
    const geometry = new THREE.RingGeometry(0.12, 0.15, 32).rotateX(-Math.PI / 2);
    const material = new THREE.MeshBasicMaterial({ color: 0xadff2f }); 
    reticle = new THREE.Mesh(geometry, material);
    reticle.matrixAutoUpdate = false;
    reticle.visible = false;
    scene.add(reticle);
}

function onSelect() {
    if (reticle.visible && baseModel) {
        const newModel = baseModel.clone();
        newModel.position.setFromMatrixPosition(reticle.matrix);
        
        newModel.position.y += 0.05; 
        
        newModel.userData.baseY = newModel.position.y;
        newModel.userData.phase = Math.random() * Math.PI * 2;

        applyMaterialToModel(newModel, currentMaterial);
        models.push(newModel);
        scene.add(newModel);
    }
}

function applyMaterialToModel(obj, type) {
    obj.traverse((child) => {
        if (child.isMesh) {
            if (type === "realistic") {
                const m = originalMaterials.get(child.name || child.uuid);
                if (m) child.material = m;
            } else if (materials[type]) {
                child.material = materials[type].clone();
            }
        }
    });
}

function setupUI() {
    document.getElementById("toggleControlsBtn").onclick = () => document.getElementById("controls").classList.toggle("hidden");
    document.getElementById("materialSelect").onchange = (e) => {
        currentMaterial = e.target.value;
        models.forEach(m => applyMaterialToModel(m, currentMaterial));
    };
    document.getElementById("toggleLightBtn").onclick = (e) => {
        isLightEnabled = !isLightEnabled;
        directionalLight.visible = isLightEnabled;
        e.target.textContent = `Light: ${isLightEnabled ? "ON" : "OFF"}`;
    };
    document.getElementById("increaseLightBtn").onclick = () => {
        lightIntensity = Math.min(lightIntensity + 0.5, 10);
        directionalLight.intensity = lightIntensity;
        document.getElementById("intensityVal").textContent = lightIntensity.toFixed(1);
    };
    document.getElementById("decreaseLightBtn").onclick = () => {
        lightIntensity = Math.max(lightIntensity - 0.5, 0);
        directionalLight.intensity = lightIntensity;
        document.getElementById("intensityVal").textContent = lightIntensity.toFixed(1);
    };
    document.getElementById("lightColorSelect").onchange = (e) => directionalLight.color.setHex(parseInt(e.target.value));
    document.getElementById("toggleJumpBtn").onclick = (e) => {
        isJumpEnabled = !isJumpEnabled;
        e.target.textContent = `Jump: ${isJumpEnabled ? "ON" : "OFF"}`;
    };
    document.getElementById("toggleRotationBtn").onclick = (e) => {
        isRotationEnabled = !isRotationEnabled;
        e.target.textContent = `Rotation: ${isRotationEnabled ? "ON" : "OFF"}`;
    };
}

async function initializeHitTestSource() {
    const session = renderer.xr.getSession();
    const viewerSpace = await session.requestReferenceSpace("viewer");
    hitTestSource = await session.requestHitTestSource({ space: viewerSpace });
    localSpace = await session.requestReferenceSpace("local");
    hitTestSourceInitialized = true;
}

function render(timestamp, frame) {
    if (frame) {
        if (!hitTestSourceInitialized) initializeHitTestSource();
        if (hitTestSourceInitialized) {
            const results = frame.getHitTestResults(hitTestSource);
            if (results.length > 0) {
                reticle.visible = true;
                reticle.matrix.fromArray(results[0].getPose(localSpace).transform.matrix);
            } else {
                reticle.visible = false;
            }
        }
        models.forEach((m) => {
            if (isRotationEnabled) m.rotation.y += 0.02;
            if (isJumpEnabled) {
                m.position.y = m.userData.baseY + Math.abs(Math.sin(timestamp * 0.003 + m.userData.phase)) * 0.1;
            } else {
                m.position.y = m.userData.baseY;
            }
        });
        renderer.render(scene, camera);
    }
}

function animate() { renderer.setAnimationLoop(render); }
function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}