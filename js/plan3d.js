// Interactive 3D architectural floor plan renderer using perspective projection on <canvas>.
// Supports drag-to-orbit, zoom, click-to-select space, and zero external dependencies (works offline).

function shadeHex(hex, factor) {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  const r = Math.min(255, Math.max(0, Math.round(((num >> 16) & 0xff) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((num >> 8) & 0xff) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((num & 0xff) * factor)));
  return `rgb(${r}, ${g}, ${b})`;
}

export function mount3DPlan({ canvas, spaces, selectedSpaceId, onSelectSpace }) {
  if (!canvas) return () => {};
  const ctx = canvas.getContext('2d');

  let yaw = -0.58;
  let pitch = 0.56;
  let zoom = 1.0;
  let activeId = selectedSpaceId || (spaces[0] && spaces[0].id);
  let hoverId = null;

  let dragging = false;
  let dragMoved = false;
  let lastX = 0;
  let lastY = 0;
  let hitPolygons = [];

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(300, Math.floor(rect.width * dpr));
    canvas.height = Math.max(220, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  function project(x, y, z, width, height) {
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);

    // Rotate around Y (yaw)
    const rx = x * cosY - z * sinY;
    const rz1 = x * sinY + z * cosY;

    // Rotate around X (pitch)
    const ry = y * cosP - rz1 * sinP;
    const rz = y * sinP + rz1 * cosP;

    const cameraDist = 9.5 / zoom;
    const perspective = (Math.min(width, height) * 0.92) / (cameraDist + rz);
    return {
      sx: width / 2 + rx * perspective,
      sy: height / 2 - ry * perspective + 18,
      depth: rz
    };
  }

  function drawPolygon(pts, fill, stroke, lineWidth = 1) {
    ctx.beginPath();
    ctx.moveTo(pts[0].sx, pts[0].sy);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].sx, pts[i].sy);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  }

  function pointInPoly(px, py, pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i].sx, yi = pts[i].sy;
      const xj = pts[j].sx, yj = pts[j].sy;
      const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-7) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function draw() {
    const rect = canvas.getBoundingClientRect();
    const w = rect.width || 600;
    const h = rect.height || 340;

    ctx.clearRect(0, 0, w, h);

    // Architectural base plinth & subtle grid
    const basePts = [
      project(-4.2, -0.02, -3.2, w, h),
      project(4.2, -0.02, -3.2, w, h),
      project(4.2, -0.02, 3.2, w, h),
      project(-4.2, -0.02, 3.2, w, h)
    ];
    drawPolygon(basePts, 'rgba(255,255,255,0.04)', 'rgba(255,255,255,0.12)', 1);

    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let gx = -4; gx <= 4; gx += 1) {
      const a = project(gx, 0, -3.2, w, h);
      const b = project(gx, 0, 3.2, w, h);
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.stroke();
    }
    for (let gz = -3; gz <= 3; gz += 1) {
      const a = project(-4.2, 0, gz, w, h);
      const b = project(4.2, 0, gz, w, h);
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.stroke();
    }

    const faces = [];
    const labels = [];

    spaces.forEach((space) => {
      const b = space.box || { x: 0, z: 0, w: 2, d: 2, h: 1.0, color: '#b85032' };
      const isSelected = space.id === activeId;
      const isHover = space.id === hoverId;
      const lift = isSelected ? 0.14 : isHover ? 0.06 : 0;

      const x0 = b.x - b.w / 2;
      const x1 = b.x + b.w / 2;
      const z0 = b.z - b.d / 2;
      const z1 = b.z + b.d / 2;
      const y0 = lift;
      const y1 = b.h + lift;

      const v = [
        project(x0, y0, z0, w, h), // 0
        project(x1, y0, z0, w, h), // 1
        project(x1, y0, z1, w, h), // 2
        project(x0, y0, z1, w, h), // 3
        project(x0, y1, z0, w, h), // 4
        project(x1, y1, z0, w, h), // 5
        project(x1, y1, z1, w, h), // 6
        project(x0, y1, z1, w, h)  // 7
      ];

      const baseColor = b.color || '#b85032';
      const boost = isSelected ? 1.18 : isHover ? 1.08 : 0.92;
      const stroke = isSelected ? '#ffffff' : 'rgba(255,255,255,0.28)';
      const lineW = isSelected ? 2 : 1;

      const boxFaces = [
        { pts: [v[4], v[5], v[6], v[7]], shade: 1.12 * boost }, // top
        { pts: [v[0], v[1], v[5], v[4]], shade: 0.78 * boost }, // back
        { pts: [v[1], v[2], v[6], v[5]], shade: 0.88 * boost }, // right
        { pts: [v[2], v[3], v[7], v[6]], shade: 0.96 * boost }, // front
        { pts: [v[3], v[0], v[4], v[7]], shade: 0.72 * boost }  // left
      ];

      boxFaces.forEach((f) => {
        const avgDepth = f.pts.reduce((s, p) => s + p.depth, 0) / 4;
        faces.push({
          spaceId: space.id,
          pts: f.pts,
          fill: shadeHex(baseColor, f.shade),
          stroke,
          lineW,
          depth: avgDepth
        });
      });

      const centerTop = project(b.x, y1 + 0.16, b.z, w, h);
      labels.push({
        space,
        isSelected,
        sx: centerTop.sx,
        sy: centerTop.sy,
        depth: centerTop.depth
      });
    });

    faces.sort((a, b) => b.depth - a.depth);
    hitPolygons = faces;

    faces.forEach((f) => drawPolygon(f.pts, f.fill, f.stroke, f.lineW));

    labels.sort((a, b) => b.depth - a.depth);
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    labels.forEach(({ space, isSelected, sx, sy }) => {
      const text = space.name;
      const metrics = ctx.measureText(text);
      const pw = metrics.width + 16;
      const ph = 24;
      ctx.fillStyle = isSelected ? '#ffffff' : 'rgba(26, 22, 19, 0.85)';
      ctx.beginPath();
      ctx.roundRect(sx - pw / 2, sy - ph / 2, pw, ph, 12);
      ctx.fill();

      ctx.fillStyle = isSelected ? '#1e1915' : '#f7f3ed';
      ctx.fillText(text, sx, sy + 4);
    });
  }

  function findHitSpace(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    for (let i = hitPolygons.length - 1; i >= 0; i--) {
      if (pointInPoly(px, py, hitPolygons[i].pts)) {
        return hitPolygons[i].spaceId;
      }
    }
    return null;
  }

  function onPointerDown(e) {
    dragging = true;
    dragMoved = false;
    lastX = e.clientX;
    lastY = e.clientY;
  }

  function onPointerMove(e) {
    if (dragging) {
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) dragMoved = true;
      yaw += dx * 0.008;
      pitch = Math.min(1.15, Math.max(0.22, pitch + dy * 0.006));
      lastX = e.clientX;
      lastY = e.clientY;
      draw();
      return;
    }
    const hit = findHitSpace(e.clientX, e.clientY);
    if (hit !== hoverId) {
      hoverId = hit;
      canvas.style.cursor = hit ? 'pointer' : 'grab';
      draw();
    }
  }

  function onPointerUp(e) {
    if (dragging && !dragMoved) {
      const hit = findHitSpace(e.clientX, e.clientY);
      if (hit) {
        activeId = hit;
        draw();
        if (onSelectSpace) onSelectSpace(hit);
      }
    }
    dragging = false;
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('resize', resize);

  resize();

  return {
    setSelectedSpace(id) {
      activeId = id;
      draw();
    },
    zoomIn() {
      zoom = Math.min(1.55, zoom + 0.15);
      draw();
    },
    zoomOut() {
      zoom = Math.max(0.7, zoom - 0.15);
      draw();
    },
    resetView() {
      yaw = -0.58;
      pitch = 0.56;
      zoom = 1.0;
      draw();
    },
    destroy() {
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', resize);
    }
  };
}
