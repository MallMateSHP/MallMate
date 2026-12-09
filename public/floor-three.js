import * as THREE from "three";
import {OrbitControls} from "./vendor/three/OrbitControls.js";
import {facilityKind, facilitySigns} from "./facilities.js";
import {floorColors, routeColors} from "./map-palette.js";
import {logoBacking} from "./store-logos.js";

export function createThreeFloor(host, {onSelect, schematicLabel}) {
  const renderer = new THREE.WebGLRenderer({antialias: true, alpha: false});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setClearColor(floorColors.surround);
  const canvas = renderer.domElement;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", host.getAttribute("aria-label"));
  canvas.tabIndex = 0;
  host.prepend(canvas);

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight("#f9fffc", "#7b8f87", 1.65));
  const sun = new THREE.DirectionalLight("#fff4df", 2);
  sun.position.set(-55, 105, -65);
  scene.add(sun);
  const camera = new THREE.OrthographicCamera(-65, 65, 65, -65, .1, 1000);
  camera.position.set(87, 123, 101);
  const controls = new OrbitControls(camera, canvas);
  controls.minPolarAngle = .08;
  controls.maxPolarAngle = 1.34;
  controls.minZoom = .7;
  controls.maxZoom = 4;
  controls.update();
  controls.saveState();
  camera.updateMatrixWorld();
  const referenceView = camera.matrixWorldInverse.clone();

  const tooltip = host.querySelector(".map-3d-tooltip");
  const ray = new THREE.Raycaster();
  const cursor = new THREE.Vector2();
  let content;
  let shops = [];
  let extentX = 54, extentY = 44;
  let down;
  let disposed = false;

  function render() {
    if (!disposed && host.clientWidth && host.clientHeight) renderer.render(scene, camera);
  }
  controls.addEventListener("change", render);

  function resize() {
    if (!host.clientWidth || !host.clientHeight) return;
    const aspect = host.clientWidth / host.clientHeight;
    const halfHeight = Math.max(extentY, extentX / aspect) * 1.14;
    camera.left = -halfHeight * aspect;
    camera.right = halfHeight * aspect;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    render();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);

  function disposeContent() {
    if (!content) return;
    const resources = new Set();
    content.traverse(object => {
      if (object.geometry) resources.add(object.geometry);
      if (object.material) {
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) {
          resources.add(material);
          if (material.map) resources.add(material.map);
        }
      }
      if (object.isInstancedMesh) resources.add(object);
    });
    scene.remove(content);
    for (const resource of resources) resource.dispose();
  }

  function setModel(model) {
    disposeContent();
    content = new THREE.Group();
    scene.add(content);
    shops = [];
    const corners = model.footprint?.outlines.flat() ?? model.tiles.flatMap(({left, top, w, h}) =>
      [[left, top], [left + w, top], [left, top + h], [left + w, top + h]]);
    const left = Math.min(...corners.map(([x]) => x));
    const top = Math.min(...corners.map(([, y]) => y));
    const width = Math.max(...corners.map(([x]) => x)) - left;
    const height = Math.max(...corners.map(([, y]) => y)) - top;
    const scale = 100 / Math.max(width, height, 1);
    const point = ([x, y], elevation = 0) =>
      new THREE.Vector3((x - left - width / 2) * scale, elevation, (y - top - height / 2) * scale);
    extentX = 0;
    extentY = 0;
    for (const location of corners) {
      for (const elevation of [-2.3, 4]) {
        const projected = point(location, elevation).applyMatrix4(referenceView);
        extentX = Math.max(extentX, Math.abs(projected.x));
        extentY = Math.max(extentY, Math.abs(projected.y));
      }
    }
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const materials = new Map();
    const material = (color, flat = false) => {
      const key = `${color}/${flat}`;
      if (!materials.has(key)) {
        const Material = flat ? THREE.MeshBasicMaterial : THREE.MeshStandardMaterial;
        materials.set(key, new Material({color}));
      }
      return materials.get(key);
    };
    function box(position, size, color) {
      const mesh = new THREE.Mesh(geometry, material(color));
      mesh.position.copy(position);
      mesh.scale.set(...size);
      content.add(mesh);
      return mesh;
    }
    function polygon(ring, height, depth, topMaterial, sideMaterial = topMaterial) {
      const shape = new THREE.Shape(ring.map(location => {
        const {x, z} = point(location);
        return new THREE.Vector2(x, z);
      }));
      const geometry = new THREE.ExtrudeGeometry(shape, {depth, bevelEnabled: false});
      const mesh = new THREE.Mesh(geometry, [topMaterial, sideMaterial]);
      mesh.rotation.x = Math.PI / 2;
      mesh.position.y = height;
      content.add(mesh);
      return mesh;
    }
    function surface(tiles, height, color) {
      const vertices = [];
      for (const {left, top, w, h} of tiles) {
        const corners = [[left, top], [left, top + h], [left + w, top + h], [left + w, top]];
        for (const i of [0, 1, 2, 0, 2, 3]) vertices.push(...point(corners[i], height).toArray());
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
      content.add(new THREE.Mesh(geometry, material(color, true)));
    }

    const dummy = new THREE.Object3D();
    if (model.footprint) {
      for (const outline of model.footprint.outlines) {
        polygon(outline, 0, 2.3, material(floorColors.surface, true), material(floorColors.outline));
      }
      for (const region of model.footprint.voids) polygon(region, .04, .02, material(floorColors.atrium, true));
      if (model.corridors) surface(model.corridors, .06, routeColors.corridor);
    } else {
      const slab = new THREE.InstancedMesh(geometry, material(floorColors.outline), model.tiles.length);
      slab.instanceMatrix.setUsage(THREE.StaticDrawUsage);
      model.tiles.forEach((tile, index) => {
        dummy.position.copy(point([tile.left + tile.w / 2, tile.top + tile.h / 2], -1.15));
        dummy.scale.set(tile.w * scale, 2.3, tile.h * scale);
        dummy.updateMatrix();
        slab.setMatrixAt(index, dummy.matrix);
      });
      content.add(slab);
      surface(model.tiles, .022, floorColors.surface);
    }

    const backdrop = new THREE.GridHelper(236, 32, "#8ca7aa", "#78969b");
    backdrop.position.y = -2.44;
    backdrop.material.transparent = true;
    backdrop.material.opacity = .36;
    content.add(backdrop);

    const walls = new THREE.InstancedMesh(geometry, material(floorColors.outline), model.walls.length);
    model.walls.forEach(([a, b], index) => {
      const from = point(a, .42), to = point(b, .42), vector = to.clone().sub(from);
      dummy.position.copy(from).lerp(to, .5);
      dummy.rotation.set(0, -Math.atan2(vector.z, vector.x), 0);
      dummy.scale.set(vector.length() + .16, .84, .29);
      dummy.updateMatrix();
      walls.setMatrixAt(index, dummy.matrix);
    });
    content.add(walls);

    function stripe(a, b, width, color, elevation = .05) {
      const vector = b.clone().sub(a);
      if (vector.lengthSq() < .0001) return;
      const position = a.clone().lerp(b, .5);
      position.y += elevation;
      const band = new THREE.Mesh(geometry, material(color, true));
      band.position.copy(position);
      band.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), vector.clone().normalize());
      band.scale.set(vector.length() + width * .13, .075, width);
      content.add(band);
    }

    for (const lane of model.lanes) stripe(point(lane.start), point(lane.end), lane.width * scale, routeColors.corridor);

    function labelTexture(label, image, crop, ink = "#184536", background = floorColors.logoLight) {
      const sheet = document.createElement("canvas");
      sheet.width = 256;
      sheet.height = 128;
      const ctx = sheet.getContext("2d");
      ctx.fillStyle = image?.naturalWidth ? logoBacking(image, crop) : background;
      ctx.fillRect(0, 0, sheet.width, sheet.height);
      if (image?.naturalWidth) {
        const [sx, sy, sw, sh] = crop ?? [0, 0, image.naturalWidth, image.naturalHeight];
        const fit = Math.min(223 / sw, 101 / sh);
        ctx.drawImage(image, sx, sy, sw, sh, (256 - sw * fit) / 2, (128 - sh * fit) / 2, sw * fit, sh * fit);
        ctx.lineWidth = 5;
        ctx.strokeStyle = floorColors.logoEdge;
        ctx.strokeRect(2.5, 2.5, 251, 123);
      } else {
        ctx.fillStyle = ink;
        ctx.font = "750 52px system-ui";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, 128, 65, 222);
      }
      const texture = new THREE.CanvasTexture(sheet);
      texture.colorSpace = THREE.SRGBColorSpace;
      return texture;
    }

    for (const block of model.shops) {
      const {place, x, y} = block;
      if (!place) {
        polygon(block.ring, .92, .92, material(block.roof), material(block.color));
        continue;
      }
      const w = block.w * scale, d = block.h * scale;
      const rise = Math.max(1.2, Math.min(3.75, Math.min(w, d) * .55)) + (block.chosen ? .45 : 0);
      const shop = block.ring ? polygon(block.ring, rise, rise, material(block.roof), material(block.color))
        : box(point([x, y], rise / 2), [w, rise, d], block.color);
      shop.userData.place = place;
      shops.push(shop);
      if (!block.ring) box(point([x, y], rise + .075), [w * .97, .15, d * .97], block.roof);
      if (!block.showLabel || Math.min(w, d) < 1.75) continue;
      const kind = place.facility ? facilitySigns[facilityKind(place)] : null;
      const label = kind?.[0] ?? place.name.trim().slice(0, block.w >= 22 ? 15 : 6);
      const texture = labelTexture(label, block.image, block.crop, kind?.[3]);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(w * .84, d * .69),
        new THREE.MeshBasicMaterial({map: texture}));
      sign.rotation.x = -Math.PI / 2;
      sign.position.copy(point([x, y], rise + .16));
      content.add(sign);
    }

    for (const track of model.tracks) {
      const nodes = track.points.map((node, i) => point(node,
        track.raised || (i === 0 && track.startRaised) || (i === track.points.length - 1 && track.endRaised) ? 4.25 : 0));
      const width = track.active ? 1.65 : .92;
      for (let i = 1; i < nodes.length; i++) {
        const a = nodes[i - 1], b = nodes[i];
        stripe(a, b, width + .5, "#fffdf2", .12);
        if (!track.dashed) {
          stripe(a, b, width, track.color, .22);
        } else {
          const distance = a.distanceTo(b);
          for (let offset = 0; offset < distance; offset += 2.85) {
            stripe(a.clone().lerp(b, offset / distance),
              a.clone().lerp(b, Math.min(1, (offset + 1.8) / distance)), width, track.color, .22);
          }
        }
      }
    }
    for (const arrow of model.arrows) {
      const height = arrow.raised ? 4.5 : .36;
      const from = point(arrow.from, height), to = point(arrow.to, height);
      const delta = to.clone().sub(from);
      if (delta.lengthSq() < .001) continue;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(1.28, 2.9, 3), material(arrow.color, true));
      tip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
      tip.position.copy(from).lerp(to, arrow.fraction);
      content.add(tip);
    }

    for (const marker of model.markers) {
      const base = point(marker.point, .34);
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(.72, 1.02, .7, 16), material(marker.color));
      pin.position.copy(base);
      content.add(pin);
      const mast = box(base.clone().setY(2.15), [.19, 3.3, .19], marker.color);
      mast.visible = marker.primary;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map: labelTexture(marker.label, null, null,
        marker.primary ? "#fff" : marker.color, marker.primary ? marker.color : undefined), depthTest: false}));
      sprite.position.copy(base).setY(marker.primary ? 5.1 : 1.75);
      sprite.scale.set(marker.primary ? 5.6 : 3.6, marker.primary ? 2.8 : 1.8, 1);
      sprite.renderOrder = 10;
      content.add(sprite);
    }

    resize();
  }

  function picked(event) {
    const bounds = canvas.getBoundingClientRect();
    cursor.set((event.clientX - bounds.left) / bounds.width * 2 - 1,
      -(event.clientY - bounds.top) / bounds.height * 2 + 1);
    ray.setFromCamera(cursor, camera);
    const hits = ray.intersectObjects(shops, false);
    return hits[0]?.object.userData.place;
  }
  canvas.addEventListener("pointerdown", event => { down = [event.clientX, event.clientY]; });
  canvas.addEventListener("pointermove", event => {
    if (down && event.buttons && Math.hypot(event.clientX - down[0], event.clientY - down[1]) >= 6) down = null;
    const place = event.pointerType === "mouse" && !event.buttons ? picked(event) : null;
    tooltip.hidden = !place;
    canvas.style.cursor = event.buttons ? "grabbing" : place && onSelect ? "pointer" : "grab";
    if (place) {
      const bounds = canvas.getBoundingClientRect();
      tooltip.textContent = [place.name, place.unit, place.schematic ? schematicLabel : ""].filter(Boolean).join(" · ");
      tooltip.style.left = `${Math.max(65, Math.min(bounds.width - 65, event.clientX - bounds.left))}px`;
      tooltip.style.top = `${Math.max(48, event.clientY - bounds.top)}px`;
    }
  });
  canvas.addEventListener("pointerleave", () => { tooltip.hidden = true; });
  canvas.addEventListener("pointerup", event => {
    if (onSelect && down && Math.hypot(event.clientX - down[0], event.clientY - down[1]) < 6) {
      const place = picked(event);
      if (place) onSelect(place);
    }
    down = null;
  });
  canvas.addEventListener("keydown", event => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    const view = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    view.theta += event.key === "ArrowLeft" ? -.14 : event.key === "ArrowRight" ? .14 : 0;
    view.phi = THREE.MathUtils.clamp(view.phi + (event.key === "ArrowUp" ? -.11 : event.key === "ArrowDown" ? .11 : 0),
      controls.minPolarAngle, controls.maxPolarAngle);
    camera.position.setFromSpherical(view).add(controls.target);
    controls.update();
  });

  return {
    setModel,
    resize,
    zoom(command) {
      if (command === "fit") controls.reset();
      else {
        camera.zoom = THREE.MathUtils.clamp(camera.zoom * (command === "in" ? 1.24 : 1 / 1.24),
          controls.minZoom, controls.maxZoom);
        camera.updateProjectionMatrix();
        render();
      }
    },
    dispose() {
      disposed = true;
      observer.disconnect();
      controls.dispose();
      disposeContent();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
