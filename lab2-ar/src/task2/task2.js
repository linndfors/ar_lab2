import './style2.css'
import * as THREE from "three"
import { ARButton } from "three/addons/webxr/ARButton.js"
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

let camera, scene, renderer, model;
let sceneAmbientLight, modelLight;

let degrees = 0;
let rotationEnabled = true;
let rotationAxis = "y";
let originalMaterials = new Map();
let materials = {};

const magicPurpleMaterial = new THREE.MeshStandardMaterial({
    color: 0x4b0082, 
    metalness: 0.7,
    roughness: 0.3,
    emissive: 0x220044 
});

// ЧЕКАЄМО ЗАВАНТАЖЕННЯ HTML, ПЕРШ НІЖ ЗАПУСКАТИ JS
window.onload = () => {
    init();
    animate();
};

function init() {
    const container = document.createElement('div');
    document.body.appendChild(container);

    scene = new THREE.Scene();
    
    // ВСТАНОВЛЮЄМО КАМЕРУ (трохи відсуваємо назад і вгору)
    camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.01, 40);
    camera.position.set(0, 1.5, 4); 

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace; 
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.xr.enabled = true; 
    container.appendChild(renderer.domElement);

    sceneAmbientLight = new THREE.AmbientLight(0xffffff, 1.2); 
    scene.add(sceneAmbientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 2); 
    directionalLight.position.set(2, 5, 2);
    scene.add(directionalLight);

    modelLight = new THREE.PointLight(0xffffff, 5, 10);
    modelLight.position.set(0, 2, 0);
    scene.add(modelLight);
    
    const modelUrl = "https://raw.githubusercontent.com/linndfors/ar_lab2/main/task2/scene.gltf";

    const loader = new GLTFLoader();
    loader.load(modelUrl, function (gltf) {
        model = gltf.scene;
        model.position.set(0, 0, -2); 
        model.scale.set(0.4, 0.4, 0.4); 
        scene.add(model);

        model.traverse((child) => {
            if (child.isMesh) {
                originalMaterials.set(child, child.material);
                child.material = magicPurpleMaterial;
            }
        });

        materials.gold = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 1, roughness: 0.1 });
        materials.silver = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 1, roughness: 0.2 });
        materials.glass = magicPurpleMaterial;

        console.log("Model Loaded");
    }, undefined, (err) => console.error("Error loading model:", err));

    document.body.appendChild(ARButton.createButton(renderer));
    
    setupUI();

    window.addEventListener('resize', onWindowResize, false);
}

function setupUI() {
    const toggleBtn = document.getElementById("toggleControlsBtn");
    const controlsDiv = document.getElementById("controls");

    // Перевіряємо чи існують елементи, щоб не було помилки
    if (toggleBtn && controlsDiv) {
        toggleBtn.addEventListener("click", () => {
            const isHidden = controlsDiv.classList.toggle("hidden");
            toggleBtn.textContent = isHidden ? "Show Controls" : "Hide Controls";
        });
    }

    const rotBtn = document.getElementById("toggleRotationBtn");
    if (rotBtn) {
        rotBtn.addEventListener("click", (e) => {
            rotationEnabled = !rotationEnabled;
            e.target.textContent = rotationEnabled ? "Disable Rotation" : "Enable Rotation";
        });
    }

    document.getElementById("rotationAxis")?.addEventListener("change", (e) => {
        rotationAxis = e.target.value;
    });

    document.getElementById("materialSelect")?.addEventListener("change", (e) => {
        const type = e.target.value;
        if (!model) return;
        model.traverse((child) => {
            if (child.isMesh) {
                child.material = (type === "original") ? originalMaterials.get(child) : materials[type];
            }
        });
    });

    document.getElementById("toggleSceneLightBtn")?.addEventListener("click", (e) => {
        sceneAmbientLight.visible = !sceneAmbientLight.visible;
        e.target.textContent = `Scene Light: ${sceneAmbientLight.visible ? "ON" : "OFF"}`;
    });

    document.getElementById("toggleModelLightBtn")?.addEventListener("click", (e) => {
        modelLight.visible = !modelLight.visible;
        e.target.textContent = `Model Light: ${modelLight.visible ? "ON" : "OFF"}`;
    });

    document.getElementById("modelLightIntensity")?.addEventListener("input", (e) => {
        modelLight.intensity = parseFloat(e.target.value);
    });

    document.getElementById("modelLightColor")?.addEventListener("input", (e) => {
        modelLight.color.set(e.target.value);
    });
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

function animate() {
    renderer.setAnimationLoop(render);
}

function render() {
    if (model) {
        if (rotationEnabled) {
            degrees += 0.5;
            const rad = THREE.MathUtils.degToRad(degrees);
            model.rotation.set(0, 0, 0); 
            model.rotation[rotationAxis] = rad;
        }
        model.position.y = Math.sin(THREE.MathUtils.degToRad(degrees * 2)) * 0.1;
    }
    renderer.render(scene, camera);
}