import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RotateCcw, Layers, PieChart, BarChart3, Award } from 'lucide-react';
import { AnalyticsSnapshot, DatasetMetadata, FilterState } from '../types/hr';

type SceneMode = 'departments' | 'donut' | 'salaryBands' | 'jobLevels';

interface ThreeAttritionCanvasProps {
  snapshot: AnalyticsSnapshot;
  metadata: DatasetMetadata;
  filters: FilterState;
  isDark: boolean;
  onSelectDepartment: (dept: string) => void;
}

interface HoveredItemInfo {
  title: string;
  rate: string;
  detail: string;
  extra?: string;
}

const _pointer = new THREE.Vector2();
const _targetScale = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function disposeGroupResources(group: THREE.Group) {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });
}

export function ThreeAttritionCanvas({
  snapshot,
  metadata,
  filters,
  isDark,
  onSelectDepartment,
}: ThreeAttritionCanvasProps) {
  const [mode, setMode] = useState<SceneMode>('departments');
  const [hovered, setHovered] = useState<HoveredItemInfo | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const onSelectDeptRef = useRef(onSelectDepartment);
  onSelectDeptRef.current = onSelectDepartment;

  const sceneStateRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    controls: OrbitControls;
    dataGroup: THREE.Group;
    stageGroup: THREE.Group;
    interactiveMeshes: THREE.Object3D[];
    animatedBars: Array<{ mesh: THREE.Object3D; targetY: number; currentY: number }>;
    animatedSegments: Array<{ group: THREE.Group; baseY: number; targetY: number }>;
    requestRender: () => void;
    resetCamera: () => void;
    isSoftwareGl: boolean;
  } | null>(null);

  // Initialize WebGL scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = Math.max(320, container.clientWidth);
    const height = Math.max(300, container.clientHeight);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 5.4, 9.8);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // 3-Point Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.0);
    keyLight.position.set(6, 10, 7);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 26;
      keyLight.shadow.camera.left = -8;
      keyLight.shadow.camera.right = 8;
      keyLight.shadow.camera.top = 8;
      keyLight.shadow.camera.bottom = -8;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x22d3ee, 1.15);
    rimLight.position.set(-7, 5, -6);
    scene.add(rimLight);

    const violetFill = new THREE.PointLight(0x8b5cf6, 2.2, 22);
    violetFill.position.set(4.5, 3.2, -4.5);
    scene.add(violetFill);

    // Stage Grounding Platform
    const stageGroup = new THREE.Group();
    const baseGeo = new THREE.CylinderGeometry(6.8, 7.1, 0.24, 64);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x0b1224,
      roughness: 0.45,
      metalness: 0.55,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.12;
    baseMesh.receiveShadow = !isSoftwareGl;
    stageGroup.add(baseMesh);

    const gridHelper = new THREE.GridHelper(12, 16, 0x1e3a8a, 0x172554);
    gridHelper.position.y = 0.01;
    stageGroup.add(gridHelper);

    const glowRingGeo = new THREE.TorusGeometry(6.85, 0.035, 12, 96);
    glowRingGeo.rotateX(Math.PI / 2);
    const glowRingMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.45,
    });
    const glowRing = new THREE.Mesh(glowRingGeo, glowRingMat);
    glowRing.position.y = 0.02;
    stageGroup.add(glowRing);
    scene.add(stageGroup);

    const dataGroup = new THREE.Group();
    scene.add(dataGroup);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 5.5;
    controls.maxDistance = 17;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.target.set(0, 1.2, 0);
    controls.update();

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    let prevTime = performance.now();

    function afterDraw(cb: () => void) {
      try {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (gl && typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) return;
            const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (state === gl.UNSIGNALED) {
              frameId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              frameId = window.setTimeout(cb, 80);
            }
          };
          frameId = window.setTimeout(poll, 5);
          return;
        }
      } catch {
        // fallback below
      }
      frameId = window.setTimeout(cb, 80);
    }

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        const now = performance.now();
        const delta = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
        prevTime = now;
        renderDirty = false;

        let needsFollowUp = false;
        const state = sceneStateRef.current;
        if (state) {
          for (const item of state.animatedBars) {
            const next = THREE.MathUtils.damp(item.currentY, item.targetY, 8, delta);
            if (Math.abs(next - item.targetY) > 0.004) needsFollowUp = true;
            item.currentY = next;
            item.mesh.scale.y = Math.max(0.05, next);
          }
          for (const seg of state.animatedSegments) {
            const nextY = THREE.MathUtils.damp(seg.group.position.y, seg.targetY, 9, delta);
            if (Math.abs(nextY - seg.targetY) > 0.004) needsFollowUp = true;
            seg.group.position.y = nextY;
          }
        }

        const controlsMoving = controls.update();
        if (controlsMoving && !isSoftwareGl) {
          needsFollowUp = true;
        }

        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsFollowUp) {
            requestRender();
          }
        };

        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    const resetCamera = () => {
      camera.position.set(0, 5.4, 9.8);
      controls.target.set(0, 1.2, 0);
      controls.update();
      requestRender();
    };

    sceneStateRef.current = {
      scene,
      camera,
      renderer,
      controls,
      dataGroup,
      stageGroup,
      interactiveMeshes: [],
      animatedBars: [],
      animatedSegments: [],
      requestRender,
      resetCamera,
      isSoftwareGl,
    };

    controls.addEventListener('change', requestRender);

    // Raycasting for hover & click
    const raycaster = new THREE.Raycaster();
    let hoveredMesh: THREE.Object3D | null = null;
    let lastMove = 0;

    const getHit = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_pointer, camera);
      const targets = sceneStateRef.current?.interactiveMeshes ?? [];
      return raycaster.intersectObjects(targets, false);
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastMove < 32) return;
      lastMove = now;

      const hits = getHit(e.clientX, e.clientY);
      const state = sceneStateRef.current;
      if (!state) return;

      if (hits.length > 0) {
        const hitObj = hits[0].object;
        if (hoveredMesh !== hitObj) {
          if (hoveredMesh && hoveredMesh instanceof THREE.Mesh) {
            const mat = hoveredMesh.material as THREE.MeshPhysicalMaterial;
            mat.emissiveIntensity = hoveredMesh.userData.baseEmissive ?? 0.25;
          }
          hoveredMesh = hitObj;
          if (hoveredMesh instanceof THREE.Mesh) {
            const mat = hoveredMesh.material as THREE.MeshPhysicalMaterial;
            mat.emissiveIntensity = 0.72;
          }
          renderer.domElement.style.cursor = 'pointer';
          setHovered(hitObj.userData.info as HoveredItemInfo);
          // Lift donut segment on hover
          state.animatedSegments.forEach((s) => {
            s.targetY = s.group === hitObj.parent ? 0.28 : s.baseY;
          });
          requestRender();
        }
      } else if (hoveredMesh) {
        if (hoveredMesh instanceof THREE.Mesh) {
          const mat = hoveredMesh.material as THREE.MeshPhysicalMaterial;
          mat.emissiveIntensity = hoveredMesh.userData.baseEmissive ?? 0.25;
        }
        hoveredMesh = null;
        renderer.domElement.style.cursor = 'grab';
        setHovered(null);
        state.animatedSegments.forEach((s) => {
          s.targetY = s.baseY;
        });
        requestRender();
      }
    };

    const onClick = (e: MouseEvent) => {
      const hits = getHit(e.clientX, e.clientY);
      if (hits.length > 0) {
        const deptName = hits[0].object.userData.departmentFilter as string | undefined;
        if (deptName) {
          onSelectDeptRef.current(deptName);
        }
      }
    };

    const onResize = () => {
      if (!container) return;
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(300, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('click', onClick);
    window.addEventListener('resize', onResize);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      controls.removeEventListener('change', requestRender);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('click', onClick);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      disposeGroupResources(dataGroup);
      disposeGroupResources(stageGroup);
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneStateRef.current = null;
    };
  }, []);

  // Update theme colors & fog
  useEffect(() => {
    const state = sceneStateRef.current;
    if (!state) return;
    const bgHex = isDark ? 0x050918 : 0xf1f5f9;
    state.scene.background = new THREE.Color(bgHex);
    state.scene.fog = new THREE.FogExp2(bgHex, 0.032);

    state.stageGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        (obj.material as THREE.MeshStandardMaterial).color.setHex(
          isDark ? 0x0b1224 : 0xe2e8f0
        );
      }
    });
    state.requestRender();
  }, [isDark]);

  // Rebuild 3D geometry when mode, snapshot, or filters change
  useEffect(() => {
    const state = sceneStateRef.current;
    if (!state) return;

    const { dataGroup, interactiveMeshes, animatedBars, animatedSegments, requestRender, isSoftwareGl } = state;
    disposeGroupResources(dataGroup);
    dataGroup.clear();
    interactiveMeshes.length = 0;
    animatedBars.length = 0;
    animatedSegments.length = 0;
    setHovered(null);

    if (snapshot.kpis.totalHeadcount === 0) {
      requestRender();
      return;
    }

    if (mode === 'departments' || mode === 'salaryBands' || mode === 'jobLevels') {
      const items =
        mode === 'departments'
          ? snapshot.byDepartment
          : mode === 'salaryBands'
          ? snapshot.payAnalysis.bands
          : snapshot.byJobLevel;
      if (items.length === 0) {
        requestRender();
        return;
      }

      const maxRate = Math.max(25, ...items.map((i) => i.attritionRate));
      const count = items.length;
      const spacing = Math.min(1.85, 9.2 / Math.max(1, count));
      const startX = -((count - 1) * spacing) / 2;

      items.forEach((item, idx) => {
        const towerGroup = new THREE.Group();
        const x = startX + idx * spacing;
        towerGroup.position.set(x, 0, 0);

        const isSelected = mode === 'departments' && filters.department === item.label;
        const isHigh = item.attritionRate > snapshot.kpis.attritionRate;
        const accentColor = isSelected
          ? 0x22d3ee
          : isHigh
          ? 0xf43f5e
          : mode === 'salaryBands'
          ? 0x8b5cf6
          : mode === 'jobLevels'
          ? 0x06b6d4
          : 0x3b82f6;

        // Part 1: Grounded metallic base plinth
        const plinthGeo = new THREE.BoxGeometry(0.95, 0.14, 0.95);
        const plinthMat = new THREE.MeshStandardMaterial({
          color: isDark ? 0x1e293b : 0x64748b,
          roughness: 0.35,
          metalness: 0.75,
        });
        const plinth = new THREE.Mesh(plinthGeo, plinthMat);
        plinth.position.y = 0.07;
        plinth.castShadow = !isSoftwareGl;
        plinth.receiveShadow = !isSoftwareGl;
        towerGroup.add(plinth);

        // Part 2: Scaled luminous data column (unit height 1, pivoted at bottom)
        const targetHeight = Math.max(0.35, (item.attritionRate / maxRate) * 3.8);
        const shaftGeo = new THREE.BoxGeometry(0.68, 1, 0.68);
        shaftGeo.translate(0, 0.5, 0); // bottom-center pivot!
        const shaftMat = new THREE.MeshPhysicalMaterial({
          color: accentColor,
          emissive: accentColor,
          emissiveIntensity: isSelected ? 0.48 : 0.24,
          roughness: 0.22,
          metalness: 0.35,
          clearcoat: 0.85,
          clearcoatRoughness: 0.15,
        });
        const shaft = new THREE.Mesh(shaftGeo, shaftMat);
        shaft.position.y = 0.14;
        shaft.scale.set(1, 0.1, 1);
        shaft.castShadow = !isSoftwareGl;
        shaft.userData = {
          baseEmissive: isSelected ? 0.48 : 0.24,
          departmentFilter: mode === 'departments' ? item.label : undefined,
          info: {
            title: item.label,
            rate: `${item.attritionRate.toFixed(1)}% Attrition`,
            detail: `${item.exits} exits out of ${item.headcount} employees`,
            extra:
              mode === 'departments'
                ? 'Click tower to filter department'
                : mode === 'jobLevels'
                ? `${item.voluntaryRate !== null ? `${item.voluntaryRate}% voluntary · ` : ''}Job level cohort`
                : `${item.voluntaryRate !== null ? `${item.voluntaryRate}% voluntary` : 'Annual CTC band'}`,
          } satisfies HoveredItemInfo,
        };
        towerGroup.add(shaft);
        interactiveMeshes.push(shaft);
        animatedBars.push({ mesh: shaft, targetY: targetHeight, currentY: 0.1 });

        // Part 3: Top beveled metallic collar cap
        const capGeo = new THREE.CylinderGeometry(0.46, 0.52, 0.1, 6);
        const capMat = new THREE.MeshStandardMaterial({
          color: isDark ? 0xe2e8f0 : 0x0f172a,
          roughness: 0.18,
          metalness: 0.88,
        });
        const cap = new THREE.Mesh(capGeo, capMat);
        cap.position.y = 0.14 + targetHeight + 0.05;
        towerGroup.add(cap);

        dataGroup.add(towerGroup);
      });
    } else {
      // 3D Exit Composition Donut Ring
      const { kpis } = snapshot;
      const total = Math.max(1, kpis.totalHeadcount);
      const active = Math.max(0, kpis.totalHeadcount - kpis.employeeExits);

      const rawSlices = metadata.availability.hasExitType
        ? [
            { label: 'Voluntary Exits', count: kpis.voluntaryExits, color: 0xf43f5e },
            { label: 'Involuntary Exits', count: kpis.involuntaryExits, color: 0xf59e0b },
            ...(kpis.unspecifiedExits > 0
              ? [{ label: 'Unspecified Exits', count: kpis.unspecifiedExits, color: 0x8b5cf6 }]
              : []),
            { label: 'Retained Workforce', count: active, color: 0x06b6d4 },
          ]
        : [
            { label: 'Employee Exits', count: kpis.employeeExits, color: 0xf43f5e },
            { label: 'Retained Workforce', count: active, color: 0x06b6d4 },
          ];

      const slices = rawSlices.filter((s) => s.count > 0);
      const outerR = 2.6;
      const innerR = 1.45;
      let startAngle = 0;

      // Pedestal Ring
      const pedGeo = new THREE.CylinderGeometry(2.85, 3.05, 0.14, 64);
      const pedMat = new THREE.MeshStandardMaterial({
        color: isDark ? 0x0f172a : 0xcbd5e1,
        roughness: 0.4,
        metalness: 0.65,
      });
      const ped = new THREE.Mesh(pedGeo, pedMat);
      ped.position.y = 0.07;
      ped.receiveShadow = !isSoftwareGl;
      dataGroup.add(ped);

      // Center Core Emblem
      const coreGeo = new THREE.CylinderGeometry(0.95, 1.05, 0.45, 36);
      const coreMat = new THREE.MeshPhysicalMaterial({
        color: 0x3b82f6,
        emissive: 0x1d4ed8,
        emissiveIntensity: 0.35,
        roughness: 0.2,
        metalness: 0.6,
        clearcoat: 1.0,
      });
      const core = new THREE.Mesh(coreGeo, coreMat);
      core.position.y = 0.36;
      dataGroup.add(core);

      const ringContainer = new THREE.Group();
      ringContainer.position.y = 0.45;
      ringContainer.rotation.x = 0.18;

      slices.forEach((slice) => {
        const angle = (slice.count / total) * Math.PI * 2;
        const gap = slices.length > 1 ? 0.04 : 0;
        const arcAngle = Math.max(0.06, angle - gap);
        const endAngle = startAngle + arcAngle;

        const shape = new THREE.Shape();
        shape.absarc(0, 0, outerR, startAngle, endAngle, false);
        shape.lineTo(Math.cos(endAngle) * innerR, Math.sin(endAngle) * innerR);
        shape.absarc(0, 0, innerR, endAngle, startAngle, true);
        shape.closePath();

        const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
          depth: slice.label === 'Retained Workforce' ? 0.48 : 0.72,
          bevelEnabled: true,
          bevelThickness: 0.06,
          bevelSize: 0.05,
          bevelSegments: 3,
          curveSegments: 32,
        });
        extrudeGeo.rotateX(-Math.PI / 2);

        const segGroup = new THREE.Group();
        const segMat = new THREE.MeshPhysicalMaterial({
          color: slice.color,
          emissive: slice.color,
          emissiveIntensity: 0.22,
          roughness: 0.24,
          metalness: 0.38,
          clearcoat: 0.9,
          clearcoatRoughness: 0.12,
        });
        const mesh = new THREE.Mesh(extrudeGeo, segMat);
        mesh.castShadow = !isSoftwareGl;
        mesh.userData = {
          baseEmissive: 0.22,
          info: {
            title: slice.label,
            rate: `${((slice.count / total) * 100).toFixed(1)}% Share`,
            detail: `${slice.count.toLocaleString('en-IN')} of ${total.toLocaleString('en-IN')} employees`,
            extra: 'Drag to orbit 3D ring · Scroll to zoom',
          } satisfies HoveredItemInfo,
        };
        segGroup.add(mesh);
        interactiveMeshes.push(mesh);
        animatedSegments.push({ group: segGroup, baseY: 0, targetY: 0 });
        ringContainer.add(segGroup);

        startAngle += angle;
      });

      dataGroup.add(ringContainer);
    }

    requestRender();
  }, [mode, snapshot, metadata.availability.hasExitType, filters.department, isDark]);

  // Suppress unused warning on _targetScale while keeping module-level vector reusable
  void _targetScale;

  const activeItems =
    mode === 'departments'
      ? snapshot.byDepartment
      : mode === 'salaryBands'
      ? snapshot.payAnalysis.bands
      : mode === 'jobLevels'
      ? snapshot.byJobLevel
      : [];

  return (
    <section
      id="three-analytics"
      aria-label="Interactive 3D HR Attrition Visualization Stage"
      className="glass-panel overflow-hidden"
    >
      {/* Top header strip outside WebGL canvas */}
      <div className="flex flex-col gap-2 border-b border-slate-200/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800/80">
        <div>
          <p className="text-xs font-medium text-cyan-700 dark:text-cyan-400">
            Interactive WebGL 3D Stage · {metadata.isDemo ? 'Illustrative Demo Data' : metadata.sourceName}
          </p>
          <h2 className="mt-0.5 font-display text-lg font-semibold text-slate-900 dark:text-slate-50">
            3D Workforce Attrition Explorer
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>Drag to orbit · Scroll to zoom · Hover or click 3D elements</span>
          <button
            type="button"
            onClick={() => sceneStateRef.current?.resetCamera()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset View
          </button>
        </div>
      </div>

      {/* Isolated 3D Canvas Viewport with Bottom Control Dock (no backdrop-blur over WebGL) */}
      <div className="relative h-[360px] sm:h-[420px] w-full bg-slate-100 dark:bg-[#050918]">
        <div ref={mountRef} className="h-full w-full" />

        {/* Minimal Top-Left Readout (Solid/semi-opaque, no backdrop-filter) */}
        <div className="pointer-events-none absolute top-3 left-3 right-3 flex flex-wrap items-start justify-between gap-2">
          <div className="rounded-lg border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-sm dark:border-slate-700/90 dark:bg-slate-950/92">
            {hovered ? (
              <div>
                <p className="font-semibold text-slate-900 dark:text-cyan-300">{hovered.title}</p>
                <p className="font-mono-tabular text-slate-700 dark:text-slate-100">
                  {hovered.rate} · {hovered.detail}
                </p>
                {hovered.extra && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{hovered.extra}</p>
                )}
              </div>
            ) : (
              <div>
                <p className="font-semibold text-slate-800 dark:text-slate-100">
                  {mode === 'departments'
                    ? '3D Department Attrition Towers'
                    : mode === 'donut'
                    ? '3D Exit Composition Ring'
                    : mode === 'jobLevels'
                    ? '3D Job Level Attrition Towers'
                    : '3D Salary Band Attrition Towers'}
                </p>
                <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                  Overall: {snapshot.kpis.attritionRate.toFixed(1)}% ({snapshot.kpis.employeeExits}/{snapshot.kpis.totalHeadcount})
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Collapsible Unified Bottom Control Dock (no backdrop-filter over WebGL) */}
        <div className="absolute bottom-3 left-1/2 flex w-[min(680px,94%)] -translate-x-1/2 flex-col items-center">
          <button
            type="button"
            onClick={() => setDockCollapsed((p) => !p)}
            className="mb-1.5 rounded-md border border-slate-300 bg-white/95 px-3 py-1 text-[11px] font-medium text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {dockCollapsed ? 'Show 3D Controls' : 'Hide 3D Controls'}
          </button>

          {!dockCollapsed && (
            <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white/95 p-1.5 shadow-lg dark:border-slate-700/90 dark:bg-slate-950/95">
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => setMode('departments')}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    mode === 'departments'
                      ? 'bg-blue-600 text-white dark:bg-cyan-500 dark:text-slate-950'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                  3D Department Bars
                </button>
                <button
                  type="button"
                  onClick={() => setMode('donut')}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    mode === 'donut'
                      ? 'bg-blue-600 text-white dark:bg-cyan-500 dark:text-slate-950'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <PieChart className="h-3.5 w-3.5" aria-hidden="true" />
                  3D Exit Donut
                </button>
                <button
                  type="button"
                  onClick={() => setMode('salaryBands')}
                  disabled={!snapshot.payAnalysis.available}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors disabled:opacity-40 whitespace-nowrap shrink-0 ${
                    mode === 'salaryBands'
                      ? 'bg-blue-600 text-white dark:bg-cyan-500 dark:text-slate-950'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  3D Salary Bands
                </button>
                <button
                  type="button"
                  onClick={() => setMode('jobLevels')}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    mode === 'jobLevels'
                      ? 'bg-blue-600 text-white dark:bg-cyan-500 dark:text-slate-950'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <Award className="h-3.5 w-3.5" aria-hidden="true" />
                  3D Job Levels
                </button>
              </div>

              {activeItems.length > 0 && (
                <span className="px-2 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                  {activeItems.length} cohorts rendered
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Crisp Synchronized Legend Strip below Canvas */}
      {mode !== 'donut' && activeItems.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-200/80 bg-slate-50/70 px-5 py-3 text-xs dark:border-slate-800/80 dark:bg-slate-950/60">
          {activeItems.map((item) => {
            const isSelected = mode === 'departments' && filters.department === item.label;
            return (
              <button
                key={item.label}
                type="button"
                disabled={mode !== 'departments'}
                onClick={() => mode === 'departments' && onSelectDepartment(item.label)}
                className={`inline-flex items-center gap-2 rounded-md px-2 py-1 transition-colors ${
                  mode === 'departments' ? 'hover:bg-slate-200/60 dark:hover:bg-slate-800/80' : 'cursor-default'
                } ${isSelected ? 'bg-blue-100/80 text-blue-900 dark:bg-cyan-500/20 dark:text-cyan-200' : 'text-slate-700 dark:text-slate-300'}`}
              >
                <span
                  className={`h-2 w-2 rounded-xs ${
                    isSelected
                      ? 'bg-cyan-400'
                      : item.attritionRate > snapshot.kpis.attritionRate
                      ? 'bg-rose-500'
                      : mode === 'salaryBands'
                      ? 'bg-violet-500'
                      : 'bg-blue-500'
                  }`}
                  aria-hidden="true"
                />
                <span className="font-medium">{item.label}</span>
                <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                  {item.attritionRate.toFixed(1)}%
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Key Takeaway Footer outside WebGL canvas */}
      <div className="border-t border-slate-200/80 bg-white/80 px-5 py-2.5 text-xs text-slate-700 dark:border-slate-800/80 dark:bg-slate-950/80 dark:text-slate-300">
        <strong className="font-semibold text-blue-700 dark:text-cyan-400">Key Takeaway:</strong>{' '}
        {(() => {
          if (snapshot.kpis.totalHeadcount === 0) return 'Reset filters to inspect 3D workforce cohorts.';
          if (mode === 'donut') {
            const volPct =
              snapshot.kpis.employeeExits > 0
                ? ((snapshot.kpis.voluntaryExits / snapshot.kpis.employeeExits) * 100).toFixed(1)
                : '0.0';
            return metadata.availability.hasExitType
              ? `${snapshot.kpis.voluntaryExits} of ${snapshot.kpis.employeeExits} exits are voluntary (${volPct}% share), vs ${snapshot.kpis.involuntaryExits} involuntary separations.`
              : `${snapshot.kpis.employeeExits} employee exits out of ${snapshot.kpis.totalHeadcount} total headcount (${snapshot.kpis.attritionRate.toFixed(1)}% attrition rate).`;
          }
          const sorted = [...activeItems].sort((a, b) => b.attritionRate - a.attritionRate);
          const hi = sorted[0];
          const lo = sorted[sorted.length - 1];
          if (!hi) return 'No cohorts available in current view.';
          return sorted.length > 1 && lo
            ? `${hi.label} records the tallest 3D risk column at ${hi.attritionRate.toFixed(1)}% (${hi.exits}/${hi.headcount}), compared with ${lo.attritionRate.toFixed(1)}% in ${lo.label}.`
            : `${hi.label} sits at ${hi.attritionRate.toFixed(1)}% attrition (${hi.exits}/${hi.headcount}).`;
        })()}
      </div>
    </section>
  );
}
