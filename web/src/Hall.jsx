import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'

// Texturas y modelos de ./pbr: Poly Haven, CC0.

/** Reparte la textura según el tamaño real (en metros), para que la piedra no se estire. */
function worldUV(geometry, meters) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry
  g.computeVertexNormals()
  const p = g.attributes.position
  const n = g.attributes.normal
  const uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i))
    const ay = Math.abs(n.getY(i))
    const az = Math.abs(n.getZ(i))
    const [u, v] =
      ay > ax && ay > az ? [p.getX(i), p.getZ(i)] : ax > az ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)]
    uv.set([u / meters, v / meters], i * 2)
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return g
}

function canvasTexture(width, height, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  paint(canvas.getContext('2d'), width, height)
  const texture = new THREE.CanvasTexture(canvas)
  texture.anisotropy = 8
  return texture
}

// Llama: ruido que sube y se afina hacia la punta.
const FLAME = {
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform float time;
    uniform float seed;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
    }
    void main() {
      float t = time * 2.2 + seed;
      float n = noise(vec2(vUv.x * 4.0 + seed, vUv.y * 3.0 - t)) * 0.65 + noise(vec2(vUv.x * 9.0, vUv.y * 7.0 - t * 1.8)) * 0.35;
      float x = (vUv.x - 0.5) * 2.0 + (n - 0.5) * 0.9 * vUv.y;
      float width = mix(0.75, 0.02, vUv.y) * smoothstep(0.0, 0.2, vUv.y);
      float body = smoothstep(width, width * 0.2, abs(x)) * smoothstep(1.0, 0.35, vUv.y + (0.5 - n) * 0.6);
      vec3 color = mix(vec3(0.9, 0.16, 0.02), vec3(1.0, 0.62, 0.12), body);
      color = mix(color, vec3(1.0, 0.95, 0.75), smoothstep(0.75, 1.0, body) * (1.0 - vUv.y));
      gl_FragColor = vec4(color * body * 2.6, body);
    }`,
}

/** El gran salón del Castillo, sin nadie dentro. */
export default function Hall() {
  const ref = useRef(null)

  useEffect(() => {
    const host = ref.current
    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance' })
    } catch {
      return // Sin WebGL queda el fondo oscuro.
    }
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const small = matchMedia('(max-width: 700px)').matches
    const ratio = Math.min(devicePixelRatio, small ? 1.25 : 1.5)
    renderer.setPixelRatio(ratio)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.shadowMap.enabled = true
    // La sala no se mueve: las sombras se calculan solo cuando termina de cargar algo.
    renderer.shadowMap.autoUpdate = false
    renderer.domElement.style.cssText = 'width:100%;height:100%;display:block'
    host.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0x0b0607)
    scene.fog = new THREE.FogExp2(0x0b0607, 0.027)
    const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 120)
    const pmrem = new THREE.PMREMGenerator(renderer)
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environmentIntensity = 0.06
    scene.add(new THREE.HemisphereLight(0x8c94b3, 0x140806, 0.35))

    const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }))
    composer.setPixelRatio(ratio)
    composer.addPass(new RenderPass(scene, camera))
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(512, 512), 0.55, 0.5, 0.85))
    composer.addPass(new OutputPass())
    const draw = () => composer.render()

    let alive = true
    const manager = new THREE.LoadingManager()
    const refresh = () => {
      if (!alive) return
      renderer.shadowMap.needsUpdate = true
      draw()
    }
    manager.onLoad = refresh
    const loader = new THREE.TextureLoader(manager)

    const pbr = (name, settings) => {
      const load = (kind, color) => {
        const t = loader.load(`./pbr/${name}_${kind}.jpg`)
        t.wrapS = t.wrapT = THREE.RepeatWrapping
        t.anisotropy = 8
        if (color) t.colorSpace = THREE.SRGBColorSpace
        return t
      }
      return new THREE.MeshStandardMaterial({
        map: load('diff', true),
        normalMap: load('nor'),
        roughnessMap: load('rough'),
        ...settings,
      })
    }
    const add = (geometry, material, x, y, z) => {
      const mesh = new THREE.Mesh(geometry, material)
      mesh.position.set(x, y, z)
      mesh.castShadow = mesh.receiveShadow = true
      scene.add(mesh)
      return mesh
    }
    const stoneBox = (w, h, d, material, x, y, z, meters = 2.5) =>
      add(worldUV(new THREE.BoxGeometry(w, h, d), meters), material, x, y, z)

    const wall = pbr('wall', { color: 0xc9bcae, normalScale: new THREE.Vector2(1.4, 1.4) })
    const column = pbr('column', { color: 0xd2c4b4, normalScale: new THREE.Vector2(1.3, 1.3) })
    const floorStone = pbr('floor', { color: 0xa89b8e, roughness: 0.75, normalScale: new THREE.Vector2(1.5, 1.5) })
    const iron = new THREE.MeshStandardMaterial({ color: 0x2a2624, metalness: 0.85, roughness: 0.45 })
    const gold = new THREE.MeshStandardMaterial({ color: 0xd4a545, metalness: 1, roughness: 0.3 })

    const floorShape = new THREE.PlaneGeometry(40, 60)
    floorShape.rotateX(-Math.PI / 2)
    add(worldUV(floorShape, 3), floorStone, 0, 0, -22)

    // Alfombra tejida, con ribetes y rombos dorados.
    const carpetMap = canvasTexture(512, 512, (c, w, h) => {
      c.fillStyle = '#4c0b0c'
      c.fillRect(0, 0, w, h)
      for (let i = 0; i < 26000; i++) {
        c.fillStyle = Math.random() > 0.5 ? 'rgba(255,120,90,0.07)' : 'rgba(0,0,0,0.22)'
        c.fillRect(Math.random() * w, Math.random() * h, 2, 4)
      }
      c.fillStyle = '#b68a35'
      for (const x of [34, 62, w - 74, w - 46]) c.fillRect(x, 0, 12, h)
      c.strokeStyle = '#8f6b2a'
      c.lineWidth = 7
      for (let y = 64; y < h; y += 128) {
        for (const x of [112, w - 112]) {
          c.beginPath()
          c.moveTo(x, y - 30)
          c.lineTo(x + 20, y)
          c.lineTo(x, y + 30)
          c.lineTo(x - 20, y)
          c.closePath()
          c.stroke()
        }
      }
    })
    carpetMap.colorSpace = THREE.SRGBColorSpace
    carpetMap.wrapT = THREE.RepeatWrapping
    carpetMap.repeat.set(1, 14)
    const weave = loader.load('./pbr/floor_nor.jpg')
    weave.wrapS = weave.wrapT = THREE.RepeatWrapping
    weave.repeat.set(8, 120)
    const carpet = add(
      new THREE.PlaneGeometry(3.6, 56),
      new THREE.MeshStandardMaterial({ map: carpetMap, normalMap: weave, normalScale: new THREE.Vector2(0.35, 0.35), roughness: 0.95 }),
      0,
      0.02,
      -22,
    )
    carpet.rotation.x = -Math.PI / 2
    carpet.castShadow = false

    // Estandarte de tela con pliegues y punta.
    const bannerMap = canvasTexture(256, 512, (c, w, h) => {
      c.beginPath()
      c.moveTo(0, 0)
      c.lineTo(w, 0)
      c.lineTo(w, h - 80)
      c.lineTo(w / 2, h)
      c.lineTo(0, h - 80)
      c.closePath()
      c.fillStyle = '#8a1410'
      c.fill()
      c.lineWidth = 22
      c.strokeStyle = '#c29238'
      c.stroke()
      c.fillStyle = '#d8aa48'
      c.beginPath()
      c.moveTo(w / 2, 130)
      c.lineTo(w / 2 + 60, 220)
      c.lineTo(w / 2, 310)
      c.lineTo(w / 2 - 60, 220)
      c.fill()
    })
    bannerMap.colorSpace = THREE.SRGBColorSpace
    const bannerShape = new THREE.PlaneGeometry(1.5, 3, 24, 1)
    const folds = bannerShape.attributes.position
    for (let i = 0; i < folds.count; i++) folds.setZ(i, Math.sin(folds.getX(i) * 11) * 0.06)
    bannerShape.computeVertexNormals()
    const cloth = new THREE.MeshStandardMaterial({ map: bannerMap, alphaTest: 0.5, roughness: 0.9, side: THREE.DoubleSide })

    const flames = []
    const flame = (x, y, z, size) => {
      const material = new THREE.ShaderMaterial({
        ...FLAME,
        uniforms: { time: { value: 0 }, seed: { value: Math.random() * 20 } },
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
      })
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size * 0.8, size * 1.4), material)
      mesh.position.set(x, y + size * 0.5, z)
      scene.add(mesh)
      flames.push(material)
    }
    const lights = []
    const light = (x, y, z, power, shadow) => {
      const l = new THREE.PointLight(0xffa152, power, 18, 1.7)
      l.position.set(x, y, z)
      // Pocas luces con sombra: cada una gasta una textura de la tarjeta gráfica.
      if (shadow && !small) {
        l.castShadow = true
        l.shadow.mapSize.set(512, 512)
        l.shadow.bias = -0.004
        l.shadow.normalBias = 0.04
        l.shadow.radius = 4
      }
      scene.add(l)
      lights.push({ l, power, seed: Math.random() * 10 })
    }

    // Columnas ochavadas con basa y capitel, unidas por arcos.
    const shaft = worldUV(new THREE.CylinderGeometry(0.58, 0.66, 5.4, 8), 2)
    const ring = worldUV(new THREE.CylinderGeometry(0.82, 0.72, 0.22, 8), 1.5)
    const capital = worldUV(new THREE.CylinderGeometry(0.95, 0.62, 0.5, 8), 1.5)
    const arch = worldUV(new THREE.TorusGeometry(5.6, 0.38, 8, 40, Math.PI), 1.6)
    for (let i = 0; i < 6; i++) {
      const z = -3 - i * 6.5
      add(arch, column, 0, 6.3, z)
      for (const side of [-1, 1]) {
        const x = side * 5.6
        stoneBox(1.7, 0.4, 1.7, column, x, 0.2, z, 1.5)
        add(ring, column, x, 0.55, z)
        add(shaft, column, x, 3.3, z)
        add(capital, column, x, 6.05, z)
        stoneBox(1.8, 0.3, 1.8, column, x, 6.45, z, 1.5)
        stoneBox(1, 7, 6.5, wall, side * 9, 3.5, z - 3.25)
        // Antorcha de hierro en la columna.
        const stick = add(new THREE.CylinderGeometry(0.07, 0.045, 0.7, 10), iron, side * 4.8, 2.75, z)
        stick.rotation.z = side * 0.3
        add(new THREE.CylinderGeometry(0.15, 0.08, 0.2, 10, 1, true), iron, side * 4.69, 3.1, z)
        flame(side * 4.69, 3.08, z, 0.75)
        if (i < 4) light(side * 4.3, 3.6, z, 17, i === 1 || i === 2)
        const banner = add(bannerShape, cloth, side * 8.4, 3.9, z - 3.25)
        banner.rotation.y = (-side * Math.PI) / 2
        banner.castShadow = false
      }
    }

    // Braseros: copa torneada sobre tres patas.
    const bowl = new THREE.LatheGeometry(
      [[0.05, 0], [0.3, 0.05], [0.5, 0.25], [0.55, 0.42], [0.49, 0.42], [0.42, 0.27], [0.05, 0.14]].map(
        ([x, y]) => new THREE.Vector2(x, y),
      ),
      24,
    )
    const coal = new THREE.MeshStandardMaterial({ color: 0x1a0c06, emissive: 0xff4a0a, emissiveIntensity: 1.6 })
    for (const z of [-4.5, -17.5]) {
      for (const side of [-1, 1]) {
        const x = side * 3
        add(bowl, iron, x, 0.85, z)
        add(new THREE.DodecahedronGeometry(0.3, 0), coal, x, 1.08, z).scale.y = 0.45
        for (let leg = 0; leg < 3; leg++) {
          const angle = (leg * Math.PI * 2) / 3
          const rod = add(new THREE.CylinderGeometry(0.035, 0.045, 1.05, 8), iron, x + Math.sin(angle) * 0.24, 0.48, z + Math.cos(angle) * 0.24)
          rod.rotation.set(-Math.cos(angle) * 0.25, 0, Math.sin(angle) * 0.25)
        }
        flame(x, 1.1, z, 1.15)
        light(x, 2, z, 13, z > -10)
      }
    }

    // Fondo: muro, portón y su luz.
    stoneBox(20, 12, 1, wall, 0, 6, -40)
    light(0, 4.5, -35, 40, false)

    const gltf = new GLTFLoader(manager)
    /** Carga un modelo, lo ajusta a la altura pedida y lo apoya en el suelo. */
    const model = (name, height, place) =>
      gltf.load(`./pbr/${name}/${name}_2k.gltf`, ({ scene: object }) => {
        if (!alive) return
        object.traverse((o) => {
          if (o.isMesh) o.castShadow = o.receiveShadow = true
        })
        const bounds = new THREE.Box3().setFromObject(object)
        object.scale.setScalar(height / (bounds.max.y - bounds.min.y))
        object.position.y = -bounds.min.y * object.scale.y
        place(object)
      })
    model('large_castle_door', 6, (door) => {
      door.position.z = -39.3
      scene.add(door)
    })
    model('gothic_statue', 2.8, (statue) => {
      for (const z of [-11, -24]) {
        for (const side of [-1, 1]) {
          const copy = statue.clone()
          copy.position.x = side * 4.1
          copy.position.z = z
          copy.position.y += 0.5
          copy.rotation.y = (-side * Math.PI) / 2
          scene.add(copy)
          stoneBox(1.1, 0.5, 1.1, column, side * 4.1, 0.25, z, 1.2)
        }
      }
    })

    // Relleno cálido desde delante, para que las primeras columnas no queden negras.
    const fill = new THREE.PointLight(0xffb070, 28, 22, 1.6)
    fill.position.set(0, 3.5, 3)
    scene.add(fill)

    // Brasas que flotan por toda la sala.
    const glow = canvasTexture(64, 64, (c) => {
      const gradient = c.createRadialGradient(32, 32, 0, 32, 32, 32)
      gradient.addColorStop(0, 'rgba(255,255,255,1)')
      gradient.addColorStop(0.35, 'rgba(255,255,255,0.55)')
      gradient.addColorStop(1, 'rgba(255,255,255,0)')
      c.fillStyle = gradient
      c.fillRect(0, 0, 64, 64)
    })
    const count = 380
    const spots = new Float32Array(count * 3)
    const reset = (i, y) => spots.set([(Math.random() - 0.5) * 14, y, 5 - Math.random() * 30], i * 3)
    for (let i = 0; i < count; i++) reset(i, Math.random() * 7)
    const embers = new THREE.BufferGeometry()
    embers.setAttribute('position', new THREE.BufferAttribute(spots, 3))
    const sparks = new THREE.PointsMaterial({
      map: glow,
      color: 0xffa53c,
      size: 0.11,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    })
    scene.add(new THREE.Points(embers, sparks))

    const pointer = { x: 0, y: 0 }
    const look = (e) => {
      pointer.x = e.clientX / innerWidth - 0.5
      pointer.y = e.clientY / innerHeight - 0.5
    }
    const resize = () => {
      renderer.setSize(host.clientWidth, host.clientHeight, false)
      composer.setSize(host.clientWidth, host.clientHeight)
      camera.aspect = host.clientWidth / host.clientHeight
      camera.updateProjectionMatrix()
      draw()
    }

    const timer = new THREE.Timer()
    let x = 0
    let y = 0
    const frame = (now) => {
      timer.update(now)
      const dt = Math.min(timer.getDelta(), 0.05)
      const t = timer.getElapsed()
      for (const f of flames) f.uniforms.time.value = t
      for (const { l, power, seed } of lights) l.intensity = power * (1 + Math.sin(t * 11 + seed) * 0.07 + Math.sin(t * 27 + seed) * 0.04)
      for (let i = 0; i < count; i++) {
        spots[i * 3] += Math.sin(t + i) * 0.12 * dt
        spots[i * 3 + 1] += (0.25 + (i % 5) * 0.09) * dt
        if (spots[i * 3 + 1] > 7) reset(i, 0)
      }
      embers.attributes.position.needsUpdate = true
      x += (pointer.x - x) * 0.03
      y += (pointer.y - y) * 0.03
      camera.position.set(Math.sin(t * 0.2) * 0.25 + x * 1.2, 2.7 - y * 0.5, 6 + Math.sin(t * 0.13) * 0.5)
      camera.lookAt(0, 2.3, -12)
      draw()
    }

    camera.position.set(0, 2.7, 6)
    camera.lookAt(0, 2.3, -12)
    resize()
    addEventListener('resize', resize)
    addEventListener('pointermove', look)
    if (!still) renderer.setAnimationLoop(frame)

    return () => {
      alive = false
      renderer.setAnimationLoop(null)
      removeEventListener('resize', resize)
      removeEventListener('pointermove', look)
      composer.dispose()
      pmrem.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [])

  return <div ref={ref} aria-hidden className="absolute inset-0" />
}
