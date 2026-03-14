import * as THREE from "three";
import { ARButton } from "three/addons/webxr/ARButton.js";

let container, camera, scene, renderer;
let reticle, controller;

let stars = []; 

let rotationEnabled = true;
let scaleAnimationEnabled = true;
let currentMaterialIndex = 0;
let currentColor = 0x00ffcc;
let currentScale = 1.0;

let materials = [];

let hitTestSource = null;
let localSpace = null;
let hitTestSourceInitialized = false;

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

    const dirLight = new THREE.DirectionalLight(0xffffff, 2);
    dirLight.position.set(5, 5, 5);
    scene.add(dirLight);

    const ambientLight = new THREE.AmbientLight(0xffffff, 1.5);
    scene.add(ambientLight);

    materials = [
        new THREE.MeshStandardMaterial({ color: currentColor, metalness: 0.3, roughness: 0.4 }), // Standard
        new THREE.MeshPhysicalMaterial({ color: currentColor, transparent: true, opacity: 0.6, transmission: 0.9, roughness: 0.1 }), // Glass
        new THREE.MeshStandardMaterial({ color: currentColor, emissive: currentColor, emissiveIntensity: 0.8 }) // Emissive
    ];

    controller = renderer.xr.getController(0);
    controller.addEventListener("select", onSelect);
    scene.add(controller);

    addReticleToScene();

    const button = ARButton.createButton(renderer, {
        requiredFeatures: ["hit-test"],
        onSessionStarted: () => {
            document.getElementById("ui-container").style.display = "block";
        }
    });
    document.body.appendChild(button);

    setupUI();

    window.addEventListener("resize", onWindowResize, false);
}

function setupUI() {
    document.getElementById("toggleControlsBtn").addEventListener("click", () => {
        document.getElementById("controls").classList.toggle("hidden");
    });

    document.getElementById("changeColorBtn").addEventListener("click", () => {
        currentColor = Math.random() * 0xffffff;
        const hexColor = `#${Math.floor(currentColor).toString(16).padStart(6, "0")}`;
        document.getElementById("colorIndicator").style.backgroundColor = hexColor;
        
        stars.forEach(star => {
            star.material.color.setHex(currentColor);
            if (star.material.emissive) star.material.emissive.setHex(currentColor);
        });
    });

    document.getElementById("changeSizeSlider").addEventListener("input", (e) => {
        currentScale = parseFloat(e.target.value);
        document.getElementById("scaleIndicator").textContent = `Scale: ${currentScale.toFixed(1)}`;
        
        stars.forEach(star => {
            star.scale.set(currentScale, currentScale, currentScale);
        });
    });

    document.getElementById("materialSelect").addEventListener("change", (e) => {
        currentMaterialIndex = parseInt(e.target.value);
        
        stars.forEach(star => {
            const oldColor = star.material.color.getHex();
            star.material = materials[currentMaterialIndex].clone();
            star.material.color.setHex(oldColor);
            if (star.material.emissive) star.material.emissive.setHex(oldColor);
        });
    });

    document.getElementById("toggleRotationBtn").addEventListener("click", (e) => {
        rotationEnabled = !rotationEnabled;
        e.target.textContent = rotationEnabled ? "Disable Rotation" : "Enable Rotation";
    });

    document.getElementById("toggleScaleAnimationBtn").addEventListener("click", (e) => {
        scaleAnimationEnabled = !scaleAnimationEnabled;
        e.target.textContent = scaleAnimationEnabled ? "Disable Pulsation" : "Enable Pulsation";
    });
}

function addReticleToScene() {
    const geometry = new THREE.RingGeometry(0.15, 0.2, 32).rotateX(-Math.PI / 2);
    const material = new THREE.MeshBasicMaterial({ color: 0x00ffcc, transparent: true, opacity: 0.7 });
    reticle = new THREE.Mesh(geometry, material);
    reticle.matrixAutoUpdate = false;
    reticle.visible = false;
    scene.add(reticle);
}

function createStarGeometry() {
    const shape = new THREE.Shape();
    const outerRadius = 0.08;
    const innerRadius = 0.04;
    const spikes = 5;

    for (let i = 0; i < spikes * 2; i++) {
        const radius = i % 2 === 0 ? outerRadius : innerRadius;
        const angle = (i / (spikes * 2)) * Math.PI * 2;
        if (i === 0) shape.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
        else shape.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    }
    shape.closePath();

    const extrudeSettings = { depth: 0.02, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: 0.005, bevelThickness: 0.005 };
    const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
    geometry.center(); 
    return geometry;
}

function onSelect() {
    if (reticle.visible) {
        const geometry = createStarGeometry();
        const material = materials[currentMaterialIndex].clone();
        material.color.setHex(currentColor);
        if (material.emissive) material.emissive.setHex(currentColor);

        const star = new THREE.Mesh(geometry, material);
        
        star.position.setFromMatrixPosition(reticle.matrix);
        star.quaternion.setFromRotationMatrix(reticle.matrix);
        
        star.rotateX(-Math.PI / 2);
        
        star.scale.set(currentScale, currentScale, currentScale);
        
        star.userData.phaseOffset = Math.random() * Math.PI * 2;

        stars.push(star);
        scene.add(star);
    }
}

async function initializeHitTestSource() {
    const session = renderer.xr.getSession();
    const viewerSpace = await session.requestReferenceSpace("viewer");
    hitTestSource = await session.requestHitTestSource({ space: viewerSpace });
    localSpace = await session.requestReferenceSpace("local");
    hitTestSourceInitialized = true;

    session.addEventListener("end", () => {
        hitTestSourceInitialized = false;
        hitTestSource = null;
    });
}

function render(timestamp, frame) {
    if (frame) {
        if (!hitTestSourceInitialized) initializeHitTestSource();

        if (hitTestSourceInitialized) {
            const hitTestResults = frame.getHitTestResults(hitTestSource);
            if (hitTestResults.length > 0) {
                const hit = hitTestResults[0];
                const pose = hit.getPose(localSpace);
                reticle.visible = true;
                reticle.matrix.fromArray(pose.transform.matrix);
                
                reticle.material.opacity = 0.5 + 0.5 * Math.sin(timestamp * 0.005);
            } else {
                reticle.visible = false;
            }
        }

        stars.forEach((star) => {
            if (rotationEnabled) {
                star.rotation.z += 0.02; 
            }
            if (scaleAnimationEnabled) {
                const pulse = 1 + 0.15 * Math.sin(timestamp * 0.003 + star.userData.phaseOffset);
                star.scale.setScalar(currentScale * pulse);
            } else {
                star.scale.setScalar(currentScale);
            }
        });

        renderer.render(scene, camera);
    }
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

function animate() {
    renderer.setAnimationLoop(render);
}