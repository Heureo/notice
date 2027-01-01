# Credits and licences

## 3D hand, arm and back
- **Source:** original work for Notice. `models/shapes.js` describes all three shapes in numbers, and `models/bake.js` turns them into the files in `public/models/`.
- **Licence:** MIT, the same as this repository ([LICENSE](LICENSE)).
- No scanned, downloaded, traced or converted anatomy model or texture was used, including BodyParts3D and Z-Anatomy.
- They are simplified shapes with muscle areas placed by hand from general anatomy knowledge. They are not anatomically exact and not a medical model.

## Three.js
- **Source:** [three](https://www.npmjs.com/package/three) 0.188.0, https://threejs.org
- **Licence:** MIT, © 2010–2026 three.js authors. Full text: `public/vendor/three.LICENSE.txt`
- `public/vendor/three.min.js` holds only the parts Notice uses. To rebuild it, in an empty folder:

```bash
npm init -y && npm i three@0.188.0 esbuild
echo 'export { WebGLRenderer, Scene, PerspectiveCamera, BufferGeometry, BufferAttribute, Mesh, MeshStandardMaterial, HemisphereLight, DirectionalLight, Raycaster, Vector2, Color, Group } from "three";' > entry.js
npx esbuild entry.js --bundle --minify --format=esm --legal-comments=inline --outfile=three.min.js
```
