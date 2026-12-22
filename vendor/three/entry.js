// 重新產生 three.bundle.js：
//   npm i three@0.187.0 esbuild && npx esbuild vendor/three/entry.js --bundle --format=esm --minify --outfile=vendor/three/three.bundle.js
export {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, LineSegments, Color, Vector2, Vector3, Raycaster, Plane, Box3,
  BufferGeometry, Float32BufferAttribute, BoxGeometry, CylinderGeometry, SphereGeometry, CircleGeometry, ShapeGeometry, EdgesGeometry, Shape, Path,
  MeshStandardMaterial, MeshBasicMaterial, LineBasicMaterial, CanvasTexture,
  HemisphereLight, DirectionalLight, PointLight, Fog,
  RepeatWrapping, SRGBColorSpace, NeutralToneMapping, PCFShadowMap, DoubleSide, MOUSE, TOUCH,
} from 'three';
export { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
export { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
export { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
