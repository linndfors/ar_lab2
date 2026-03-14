import * as THREE from "three"
import { ARButton } from "three/addons/webxr/ARButton.js"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"
import './task1.css'


let camera, scene, renderer;
let controls;

let rotationEnabled = true;
let pulseEnabled = true;
let colorEnabled = false;
let texturesEnabled = true; 
let speedMode = "normal";
let specialEffect = false;

let models = []; 
let initialScales = new Map();
let modelGroup;

function createProceduralTexture(type) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const context = canvas.getContext('2d');

    if (type === 'checker') {
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, 256, 256);
        context.fillStyle = '#000000';
        for (let i = 0; i < 8; i++) {
            for (let j = 0; j < 8; j++) {
                if ((i + j) % 2 === 0) context.fillRect(i * 32, j * 32, 32, 32);
            }
        }
    } else if (type === 'stripes') {
        context.fillStyle = '#ff0000';
        context.fillRect(0, 0, 256, 256);
        context.fillStyle = '#ffffff';
        for (let i = 0; i < 256; i += 64) {
            context.fillRect(i, 0, 32, 256);
        }
    } else if (type === 'dots') {
        context.fillStyle = '#3357ff';
        context.fillRect(0, 0, 256, 256);
        context.fillStyle = '#ffffff';
        for (let i = 0; i < 4; i++) {
            for (let j = 0; j < 4; j++) {
                context.beginPath();
                context.arc(i * 64 + 32, j * 64 + 32, 15, 0, Math.PI * 2);
                context.fill();
            }
        }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(2, 1); 
    return texture;
}

function init() {
    const container = document.createElement('div');
    document.body.appendChild(container);

    scene = new THREE.Scene();

    camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.01, 40);

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.xr.enabled = true;
    container.appendChild(renderer.domElement);

    modelGroup = new THREE.Group();
    scene.add(modelGroup);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 3);
    directionalLight.position.set(3, 3, 3);
    scene.add(directionalLight);
    scene.add(new THREE.AmbientLight(0xffffff, 1.5));

    camera.position.set(0, 1.5, 3);

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;

    document.body.appendChild(ARButton.createButton(renderer));

    renderer.xr.addEventListener('sessionstart', () => {
        modelGroup.scale.set(0.1, 0.1, 0.1);
        modelGroup.position.set(0, 0, -1);
        controls.enabled = false;
    });

    renderer.xr.addEventListener('sessionend', () => {
        modelGroup.scale.set(1, 1, 1);
        modelGroup.position.set(0, 0, 0);
        controls.enabled = true;
    });

    function addGeometry(geometry, material, position) {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.copy(position);
        
        mesh.userData.originalMaterial = material;
        mesh.userData.originalColor = material.color.clone();
        
        modelGroup.add(mesh);
        models.push(mesh);
        initialScales.set(mesh, mesh.scale.clone());
    }

    addGeometry(
        new THREE.CylinderGeometry(0.4, 0.4, 1, 32),
        new THREE.MeshLambertMaterial({ 
            map: createProceduralTexture('checker'),
            color: 0x33ff57 
        }),
        new THREE.Vector3(-1.2, 0, -1)
    );

    addGeometry(
        new THREE.TorusKnotGeometry(0.3, 0.1, 100, 16),
        new THREE.MeshStandardMaterial({ 
            map: createProceduralTexture('stripes'),
            color: 0xffffff, 
            metalness: 0.6, 
            roughness: 0.4 
        }),
        new THREE.Vector3(0, 0, -1)
    );

    addGeometry(
        new THREE.RingGeometry(0.2, 0.5, 32),
        new THREE.MeshPhongMaterial({ 
            map: createProceduralTexture('dots'),
            color: 0xffffff, 
            side: THREE.DoubleSide 
        }),
        new THREE.Vector3(1.2, 0, -1)
    );

    window.addEventListener('resize', onWindowResize);

    document.getElementById("rotationBtn").addEventListener("click", () => {
        rotationEnabled = !rotationEnabled;
        document.getElementById("rotationBtn").textContent = rotationEnabled ? "Disable Rotation" : "Enable Rotation";
    });

    document.getElementById("pulseBtn").addEventListener("click", () => {
        pulseEnabled = !pulseEnabled;
        document.getElementById("pulseBtn").textContent = pulseEnabled ? "Disable Pulse" : "Enable Pulse";
    });

    document.getElementById("colorBtn").addEventListener("click", () => {
        colorEnabled = !colorEnabled;
        document.getElementById("colorBtn").textContent = colorEnabled ? "Disable Color" : "Enable Color";
        
        models.forEach(mesh => {
            if (!colorEnabled) {
                mesh.material.color.set(0x888888);
            } else {
                mesh.material.color.copy(mesh.userData.originalColor);
            }
        });
    });

    document.getElementById("textureBtn").addEventListener("click", () => {
        texturesEnabled = !texturesEnabled;
        document.getElementById("textureBtn").textContent = texturesEnabled ? "Original Materials" : "Gray Materials";
        models.forEach(mesh => {
            mesh.material = texturesEnabled ? mesh.userData.originalMaterial : new THREE.MeshStandardMaterial({ color: 0x888888 });
        });
    });

    document.getElementById("speedBtn").addEventListener("click", () => {
        speedMode = speedMode === "normal" ? "fast" : "normal";
        document.getElementById("speedBtn").textContent = "Speed: " + speedMode;
    });

    document.getElementById("effectBtn").addEventListener("click", () => {
        specialEffect = !specialEffect;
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

function render(timestamp) {
    controls.update();
    const speed = speedMode === "normal" ? 1 : 2.5;

    models.forEach(mesh => {
        if (rotationEnabled) {
            mesh.rotation.y += 0.01 * speed;
            mesh.rotation.x += 0.005 * speed;
        }

        if (pulseEnabled) {
            const scaleFactor = 1 + 0.15 * Math.sin(timestamp * 0.003 * speed);
            const initialScale = initialScales.get(mesh);
            mesh.scale.set(
                initialScale.x * scaleFactor,
                initialScale.y * scaleFactor,
                initialScale.z * scaleFactor
            );
        }
    });

    if (specialEffect) {
        scene.background = new THREE.Color(`hsl(${(timestamp * 0.05) % 360}, 60%, 20%)`);
    } else {
        scene.background = null;
    }
    renderer.render(scene, camera);
}

init();
animate();