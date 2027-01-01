# Credits and licences

## 3D hand
- **Source:** original work for Notice. `public/hand-mesh.js` generates the shape from code when the page opens.
- **Licence:** MIT, the same as this repository ([LICENSE](LICENSE)).
- No scanned, downloaded, traced or converted anatomy model was used, including BodyParts3D and Z-Anatomy.
- It is a simplified hand with area names written for this app. It is not anatomically exact and not a medical model.

## Three.js
- **Source:** [three](https://www.npmjs.com/package/three) 0.188.0, https://threejs.org
- **Licence:** MIT, © 2010–2026 three.js authors. Full text: `public/vendor/three.LICENSE.txt`
- `public/vendor/three.min.js` holds only the parts Notice uses. To rebuild it, in an empty folder:

```bash
npm init -y && npm i three@0.188.0 esbuild
echo 'export { WebGLRenderer, Scene, PerspectiveCamera, BufferGeometry, BufferAttribute, Mesh, MeshStandardMaterial, HemisphereLight, DirectionalLight, Raycaster, Vector2, Color, Group } from "three";' > entry.js
npx esbuild entry.js --bundle --minify --format=esm --legal-comments=inline --outfile=three.min.js
```
