/* BookMyShowcase India Application Script
   - Indian Theatre & Showtime Schedule Controller
   - Dynamic JavaScript Cost Calculation (INR) & Redirect to confirmation.html
   - Interactive 3D CSS Ticket Prism (Drag-to-Tilt and 180-deg Flip)
   - Real-Time Shaded 3D Polygon Auditorium & Seat Sightline Renderer
*/

(function () {
  "use strict";

  const EVENT_CATALOG = {
    "Tamasha & Classical Theatre Night": {
      basePrice: 450,
      defaultTheatre: "Prithvi Theatre, Juhu, Mumbai",
      gate: "Gate 1 • Juhu Courtyard"
    },
    "Kannada Stage Premiere: Shakuntala": {
      basePrice: 550,
      defaultTheatre: "Ranga Shankara, JP Nagar, Bengaluru",
      gate: "Gate 2 • Main Foyer"
    },
    "Carnatic & Fusion Symphony": {
      basePrice: 650,
      defaultTheatre: "Kalakshetra Auditorium, Thiruvanmiyur, Chennai",
      gate: "Gate 1 • Koothambalam Entry"
    },
    "Deccan Stand-Up & Storytelling": {
      basePrice: 350,
      defaultTheatre: "Ravindra Bharathi, Saifabad, Hyderabad",
      gate: "Gate 3 • East Arcade"
    },
    "Independent Cinema & Director Q&A": {
      basePrice: 400,
      defaultTheatre: "Siri Fort Auditorium, Khel Gaon, New Delhi",
      gate: "Gate 4 • Auditorium I"
    }
  };

  const SECTION_CONFIG = {
    "Front Orchestra": { surcharge: 250, rowLabel: "Row A", gatePrefix: "Orchestra Entry", zoneKey: "orchestra" },
    "Standard Stalls": { surcharge: 0, rowLabel: "Row C", gatePrefix: "Main Stalls", zoneKey: "stalls" },
    "Dress Circle": { surcharge: 150, rowLabel: "Row F", gatePrefix: "Dress Circle Mezzanine", zoneKey: "dress" },
    "Balcony Royal Box": { surcharge: 350, rowLabel: "Balcony B", gatePrefix: "Upper Balcony", zoneKey: "balcony" }
  };

  const SERVICE_FEE_RATE = 0.05;

  function formatINR(value) {
    return "Rs. " + Number(value || 0).toFixed(2);
  }

  function generateBookingId() {
    const suffix = Math.floor(1000 + Math.random() * 9000);
    return "BMS-IN-" + suffix;
  }

  function formatAssignedSeats(sectionName, count) {
    const cfg = SECTION_CONFIG[sectionName] || SECTION_CONFIG["Standard Stalls"];
    const startSeat = 4;
    if (count <= 1) {
      return cfg.rowLabel + " • Seat " + startSeat;
    }
    return cfg.rowLabel + " • Seats " + startSeat + "-" + (startSeat + count - 1);
  }

  /* ----------------------------------------------------------------
     1. Interactive 3D CSS Ticket Pass Controller
     ---------------------------------------------------------------- */
  function init3DTicketController() {
    const stage = document.getElementById("ticket3dStage");
    const card = document.getElementById("ticket3dCard");
    const flipBtn = document.getElementById("flipPassBtn");

    if (!stage || !card) {
      return;
    }

    let isFlipped = false;
    let isDragging = false;
    let startX = 0;
    let startY = 0;
    let currentRotX = 7;
    let currentRotY = -10;

    function applyTransform() {
      const flipOffset = isFlipped ? 180 : 0;
      card.style.transform =
        "rotateX(" + currentRotX.toFixed(2) + "deg) rotateY(" + (currentRotY + flipOffset).toFixed(2) + "deg)";
    }

    if (flipBtn) {
      flipBtn.addEventListener("click", function () {
        isFlipped = !isFlipped;
        card.classList.remove("is-dragging");
        applyTransform();
      });
    }

    stage.addEventListener("pointerdown", function (event) {
      isDragging = true;
      startX = event.clientX;
      startY = event.clientY;
      card.classList.add("is-dragging");
      stage.setPointerCapture(event.pointerId);
    });

    stage.addEventListener("pointermove", function (event) {
      if (!isDragging) {
        return;
      }
      const deltaX = event.clientX - startX;
      const deltaY = event.clientY - startY;
      startX = event.clientX;
      startY = event.clientY;

      currentRotY = Math.max(-45, Math.min(45, currentRotY + deltaX * 0.35));
      currentRotX = Math.max(-30, Math.min(30, currentRotX - deltaY * 0.35));
      applyTransform();
    });

    function stopDrag(event) {
      if (!isDragging) {
        return;
      }
      isDragging = false;
      card.classList.remove("is-dragging");
      if (event && stage.hasPointerCapture && stage.hasPointerCapture(event.pointerId)) {
        stage.releasePointerCapture(event.pointerId);
      }
    }

    stage.addEventListener("pointerup", stopDrag);
    stage.addEventListener("pointercancel", stopDrag);

    applyTransform();
  }

  /* ----------------------------------------------------------------
     2. High-Detail Shaded 3D Polygon Auditorium & Seat Renderer
     ---------------------------------------------------------------- */
  function init3DAuditoriumCanvas() {
    const canvas = document.getElementById("venue3dCanvas");
    if (!canvas) {
      return null;
    }

    const ctx = canvas.getContext("2d");
    const toggleBtn = document.getElementById("toggleRotationBtn");
    const zoomInBtn = document.getElementById("zoomInBtn");
    const zoomOutBtn = document.getElementById("zoomOutBtn");
    const presetButtons = document.querySelectorAll("[data-cam]");

    const PRESETS = {
      iso: { yaw: 0.56, pitch: 0.44, dist: 575 },
      stage: { yaw: 0.0, pitch: 0.24, dist: 540 },
      balcony: { yaw: 3.14, pitch: 0.34, dist: 560 },
      orchestra: { yaw: 0.36, pitch: 0.32, dist: 410 }
    };

    let yaw = PRESETS.iso.yaw;
    let pitch = PRESETS.iso.pitch;
    let cameraDist = PRESETS.iso.dist;
    let targetYaw = yaw;
    let targetPitch = pitch;
    let targetDist = cameraDist;
    let autoOrbit = true;
    let useLerp = false;

    let reservedTickets = 2;
    let activeZoneKey = "stalls";
    let isDragging = false;
    let lastX = 0;
    let lastY = 0;

    // 3D Vector Math
    function normalize(v) {
      const len = Math.hypot(v.x, v.y, v.z) || 1;
      return { x: v.x / len, y: v.y / len, z: v.z / len };
    }

    function sub(a, b) {
      return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
    }

    function cross(a, b) {
      return {
        x: a.y * b.z - a.z * b.y,
        y: a.z * b.x - a.x * b.z,
        z: a.x * b.y - a.y * b.x
      };
    }

    function dot(a, b) {
      return a.x * b.x + a.y * b.y + a.z * b.z;
    }

    const LIGHT_DIR = normalize({ x: 0.42, y: -0.78, z: 0.46 });

    function hexToRgb(hex) {
      const clean = hex.replace("#", "");
      return {
        r: parseInt(clean.slice(0, 2), 16),
        g: parseInt(clean.slice(2, 4), 16),
        b: parseInt(clean.slice(4, 6), 16)
      };
    }

    function shadeColor(hex, intensity) {
      const rgb = hexToRgb(hex);
      const factor = Math.max(0.38, Math.min(1.08, intensity));
      const r = Math.min(255, Math.round(rgb.r * factor));
      const g = Math.min(255, Math.round(rgb.g * factor));
      const b = Math.min(255, Math.round(rgb.b * factor));
      return "rgb(" + r + "," + g + "," + b + ")";
    }

    function transformPoint(p) {
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);

      const x1 = p.x * cosY - p.z * sinY;
      const z1 = p.x * sinY + p.z * cosY;

      const y2 = p.y * cosP - z1 * sinP;
      const z2 = p.y * sinP + z1 * cosP;

      const focal = 520;
      const depth = cameraDist + z2;
      if (depth < 80) {
        return null;
      }
      const scale = focal / depth;

      return {
        sx: canvas.width * 0.5 + x1 * scale,
        sy: canvas.height * 0.53 + y2 * scale,
        rx: x1,
        ry: y2,
        rz: z2
      };
    }

    function pushBoxFaces(faces, cx, cy, cz, w, h, d, baseHex, strokeHex, skipTop) {
      const hw = w / 2;
      const hh = h / 2;
      const hd = d / 2;

      const v = [
        { x: cx - hw, y: cy - hh, z: cz - hd }, // 0: L T B
        { x: cx + hw, y: cy - hh, z: cz - hd }, // 1: R T B
        { x: cx + hw, y: cy + hh, z: cz - hd }, // 2: R B B
        { x: cx - hw, y: cy + hh, z: cz - hd }, // 3: L B B
        { x: cx - hw, y: cy - hh, z: cz + hd }, // 4: L T F
        { x: cx + hw, y: cy - hh, z: cz + hd }, // 5: R T F
        { x: cx + hw, y: cy + hh, z: cz + hd }, // 6: R B F
        { x: cx - hw, y: cy + hh, z: cz + hd }  // 7: L B F
      ];

      const quads = [
        { idx: [0, 3, 2, 1], normal: { x: 0, y: 0, z: -1 } }, // back
        { idx: [4, 5, 6, 7], normal: { x: 0, y: 0, z: 1 } },  // front
        { idx: [0, 4, 7, 3], normal: { x: -1, y: 0, z: 0 } }, // left
        { idx: [1, 2, 6, 5], normal: { x: 1, y: 0, z: 0 } },  // right
        { idx: [0, 1, 5, 4], normal: { x: 0, y: -1, z: 0 }, isTop: true }, // top
        { idx: [3, 7, 6, 2], normal: { x: 0, y: 1, z: 0 } }   // bottom
      ];

      quads.forEach(function (q) {
        if (skipTop && q.isTop) {
          return;
        }
        const pts = q.idx.map(function (i) {
          return transformPoint(v[i]);
        });
        if (pts.some(function (pt) { return pt === null; })) {
          return;
        }

        // View-space normal check
        const tv = pts;
        const e1 = sub({ x: tv[1].rx, y: tv[1].ry, z: tv[1].rz }, { x: tv[0].rx, y: tv[0].ry, z: tv[0].rz });
        const e2 = sub({ x: tv[2].rx, y: tv[2].ry, z: tv[2].rz }, { x: tv[0].rx, y: tv[0].ry, z: tv[0].rz });
        const viewNorm = cross(e1, e2);
        const toCenter = { x: tv[0].rx, y: tv[0].ry, z: tv[0].rz + cameraDist };
        if (dot(viewNorm, toCenter) > 0) {
          return;
        }

        const avgZ = (tv[0].rz + tv[1].rz + tv[2].rz + tv[3].rz) * 0.25;
        const lightAmt = 0.52 + 0.54 * Math.max(0, dot(q.normal, LIGHT_DIR));

        faces.push({
          pts: pts,
          z: avgZ,
          fill: shadeColor(baseHex, lightAmt),
          stroke: strokeHex || "#1C231F",
          lineWidth: 0.9
        });
      });
    }

    function pushQuad(faces, worldPts, baseHex, strokeHex, alpha) {
      const pts = worldPts.map(transformPoint);
      if (pts.some(function (pt) { return pt === null; })) {
        return;
      }
      const n = normalize(cross(sub(worldPts[1], worldPts[0]), sub(worldPts[2], worldPts[0])));
      const lightAmt = 0.56 + 0.44 * Math.abs(dot(n, LIGHT_DIR));
      const avgZ = (pts[0].rz + pts[1].rz + pts[2].rz + pts[3].rz) * 0.25;
      faces.push({
        pts: pts,
        z: avgZ,
        fill: shadeColor(baseHex, lightAmt),
        stroke: strokeHex || "#1C231F",
        lineWidth: 0.85,
        alpha: alpha || 1
      });
    }

    function addSeatCluster(faces, x, y, z, angleY, isReserved) {
      // Build angled 3D chair (seat cushion + backrest) rotated toward stage center
      const seatColor = isReserved ? "#B84A2D" : "#EAE2D2";
      const backColor = isReserved ? "#9E3B21" : "#D5CCB8";
      const strokeCol = isReserved ? "#1C231F" : "#4A544E";

      const cosA = Math.cos(angleY);
      const sinA = Math.sin(angleY);

      function localToWorld(lx, ly, lz) {
        return {
          x: x + lx * cosA - lz * sinA,
          y: y + ly,
          z: z + lx * sinA + lz * cosA
        };
      }

      // Seat cushion (11 x 4 x 10)
      const hw = 5.5, hh = 2, hd = 5;
      const topC = [
        localToWorld(-hw, -hh, -hd),
        localToWorld(hw, -hh, -hd),
        localToWorld(hw, -hh, hd),
        localToWorld(-hw, -hh, hd)
      ];
      const frontC = [
        localToWorld(-hw, -hh, -hd),
        localToWorld(-hw, hh, -hd),
        localToWorld(hw, hh, -hd),
        localToWorld(hw, -hh, -hd)
      ];
      pushQuad(faces, topC, seatColor, strokeCol);
      pushQuad(faces, frontC, seatColor, strokeCol);

      // Chair Backrest (11 x 11 x 2.5 at rear +hd)
      const backF = [
        localToWorld(-hw, -11, hd - 2),
        localToWorld(hw, -11, hd - 2),
        localToWorld(hw, -hh, hd - 2),
        localToWorld(-hw, -hh, hd - 2)
      ];
      const backR = [
        localToWorld(hw, -11, hd),
        localToWorld(-hw, -11, hd),
        localToWorld(-hw, -hh, hd),
        localToWorld(hw, -hh, hd)
      ];
      pushQuad(faces, backF, backColor, strokeCol);
      pushQuad(faces, backR, backColor, strokeCol);

      if (isReserved) {
        // Raised brass reservation marker pin above seat
        const pin = [
          localToWorld(-2, -16, 0),
          localToWorld(2, -16, 0),
          localToWorld(2, -12, 0),
          localToWorld(-2, -12, 0)
        ];
        pushQuad(faces, pin, "#9D7838", "#1C231F");
      }
    }

    function renderFrame() {
      if (useLerp) {
        yaw += (targetYaw - yaw) * 0.1;
        pitch += (targetPitch - pitch) * 0.1;
        cameraDist += (targetDist - cameraDist) * 0.1;
        if (Math.abs(targetYaw - yaw) < 0.004 && Math.abs(targetPitch - pitch) < 0.004 && Math.abs(targetDist - cameraDist) < 1) {
          useLerp = false;
        }
      } else if (autoOrbit && !isDragging) {
        yaw += 0.0045;
      }

      ctx.fillStyle = "#242E28";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const faces = [];

      // 1. Auditorium Timber Base & Architectural Side Ribs
      pushBoxFaces(faces, 0, 88, 10, 390, 14, 430, "#4E463B", "#1C231F");

      for (let i = -3; i <= 3; i++) {
        const rz = i * 54;
        pushBoxFaces(faces, -188, 15, rz, 10, 132, 14, "#6C6152", "#1C231F");
        pushBoxFaces(faces, 188, 15, rz, 10, 132, 14, "#6C6152", "#1C231F");
      }

      // 2. Main Raised Theatre Stage + Front Apron + Orchestra Step
      pushBoxFaces(faces, 0, 62, -142, 290, 38, 118, "#8A6830", "#1C231F");
      pushBoxFaces(faces, 0, 74, -76, 250, 14, 18, "#6E5326", "#1C231F");

      // Recessed Stage Footlights
      for (let f = -4; f <= 4; f++) {
        pushBoxFaces(faces, f * 24, 42, -85, 6, 4, 4, "#F4EFE6", "#1C231F");
      }

      // 3. Proscenium Arch Columns, Top Pelmet, and Cinema / Stage Backdrop Screen
      pushBoxFaces(faces, -124, -18, -146, 22, 128, 22, "#EAE2D2", "#1C231F");
      pushBoxFaces(faces, 124, -18, -146, 22, 128, 22, "#EAE2D2", "#1C231F");
      pushBoxFaces(faces, 0, -78, -146, 270, 18, 24, "#9D7838", "#1C231F");

      // Stage Backdrop Screen
      pushBoxFaces(faces, 0, -16, -186, 200, 98, 6, "#F4EFE6", "#1C231F");

      // Pleated Velvet Theatre Curtains (Left & Right Wings)
      for (let p = 0; p < 4; p++) {
        const offset = p * 7;
        pushBoxFaces(faces, -104 + offset, -14, -158 + (p % 2) * 3, 6, 114, 8, "#B84A2D", "#1C231F");
        pushBoxFaces(faces, 104 - offset, -14, -158 + (p % 2) * 3, 6, 114, 8, "#B84A2D", "#1C231F");
      }

      // Overhead Lighting Truss & Spotlight Housings
      pushBoxFaces(faces, 0, -92, -45, 290, 8, 12, "#7C867F", "#1C231F");
      [-80, -30, 30, 80].forEach(function (lx) {
        pushBoxFaces(faces, lx, -84, -45, 10, 10, 12, "#1C231F", "#9D7838");
      });

      // 4. Raked Seating Tiers & Individual 3D Seats
      const rows = [
        { zone: "orchestra", radius: 112, y: 70, count: 10 },
        { zone: "orchestra", radius: 136, y: 63, count: 12 },
        { zone: "stalls", radius: 164, y: 54, count: 14 },
        { zone: "stalls", radius: 192, y: 44, count: 14 },
        { zone: "dress", radius: 222, y: 33, count: 16 },
        { zone: "dress", radius: 252, y: 21, count: 16 }
      ];

      // Stepped Riser Slabs under rows
      pushBoxFaces(faces, 0, 74, 40, 290, 12, 110, "#454E48", "#1C231F");
      pushBoxFaces(faces, 0, 58, 112, 310, 26, 84, "#3A423D", "#1C231F");

      // Cantilevered Upper Balcony Deck + Support Columns
      pushBoxFaces(faces, -110, 22, 140, 12, 118, 12, "#C5BBA6", "#1C231F");
      pushBoxFaces(faces, 110, 22, 140, 12, 118, 12, "#C5BBA6", "#1C231F");
      pushBoxFaces(faces, 0, -34, 152, 336, 14, 96, "#9D7838", "#1C231F");

      const balconyRows = [
        { zone: "balcony", radius: 245, y: -44, count: 14 },
        { zone: "balcony", radius: 274, y: -56, count: 14 }
      ];

      let zoneSeatCounters = { orchestra: 0, stalls: 0, dress: 0, balcony: 0 };

      function placeCurvedRow(rowDef) {
        const half = rowDef.count / 2;
        for (let s = 0; s < rowDef.count; s++) {
          // Leave a crisp central walking aisle
          const sideOffset = s < half ? -0.06 : 0.06;
          const t = (s + 0.5) / rowDef.count;
          const angle = -0.92 + t * 1.84 + sideOffset;

          const sx = Math.sin(angle) * rowDef.radius;
          const sz = Math.cos(angle) * rowDef.radius - 85;

          const isInActiveZone = rowDef.zone === activeZoneKey;
          let isReserved = false;
          if (isInActiveZone) {
            const seatIdx = zoneSeatCounters[rowDef.zone];
            // Reserve center-left block of seats matching ticket quantity
            const startIdx = Math.floor(rowDef.count * 0.35);
            if (seatIdx >= startIdx && seatIdx < startIdx + reservedTickets) {
              isReserved = true;
            }
            zoneSeatCounters[rowDef.zone]++;
          }

          addSeatCluster(faces, sx, rowDef.y, sz, -angle, isReserved);
        }
      }

      rows.forEach(placeCurvedRow);
      balconyRows.forEach(placeCurvedRow);

      // Depth Sort Back-to-Front
      faces.sort(function (a, b) {
        return b.z - a.z;
      });

      // Draw Shaded Polygons
      faces.forEach(function (face) {
        ctx.save();
        if (face.alpha < 1) {
          ctx.globalAlpha = face.alpha;
        }
        ctx.beginPath();
        ctx.moveTo(face.pts[0].sx, face.pts[0].sy);
        for (let i = 1; i < face.pts.length; i++) {
          ctx.lineTo(face.pts[i].sx, face.pts[i].sy);
        }
        ctx.closePath();
        ctx.fillStyle = face.fill;
        ctx.fill();
        ctx.strokeStyle = face.stroke;
        ctx.lineWidth = face.lineWidth;
        ctx.stroke();
        ctx.restore();
      });

      // Subtle Stage Spotlight Rays (Architectural Sightline Guides)
      const spotOrigins = [
        transformPoint({ x: -80, y: -79, z: -45 }),
        transformPoint({ x: 80, y: -79, z: -45 })
      ];
      const stageTarget = transformPoint({ x: 0, y: 42, z: -135 });
      if (spotOrigins[0] && spotOrigins[1] && stageTarget) {
        ctx.save();
        ctx.globalAlpha = 0.08;
        ctx.fillStyle = "#F4EFE6";
        spotOrigins.forEach(function (origin) {
          ctx.beginPath();
          ctx.moveTo(origin.sx, origin.sy);
          ctx.lineTo(stageTarget.sx - 68, stageTarget.sy);
          ctx.lineTo(stageTarget.sx + 68, stageTarget.sy);
          ctx.closePath();
          ctx.fill();
        });
        ctx.restore();
      }

      // HUD Readout Inside Canvas
      ctx.fillStyle = "#F4EFE6";
      ctx.font = "11px 'IBM Plex Mono', monospace";
      ctx.fillText("3D SHADED AUDITORIUM MODEL", 16, 24);
      ctx.fillStyle = "#C7C2B4";
      ctx.fillText("ZONE: " + activeZoneKey.toUpperCase() + "  |  SEATS: " + reservedTickets, 16, 42);

      window.requestAnimationFrame(renderFrame);
    }

    // Pointer Orbit
    canvas.addEventListener("pointerdown", function (event) {
      isDragging = true;
      useLerp = false;
      lastX = event.clientX;
      lastY = event.clientY;
      canvas.setPointerCapture(event.pointerId);
    });

    canvas.addEventListener("pointermove", function (event) {
      if (!isDragging) {
        return;
      }
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;

      yaw += dx * 0.0085;
      pitch = Math.max(0.12, Math.min(1.18, pitch + dy * 0.007));
    });

    function releaseCanvas(event) {
      isDragging = false;
      if (event && canvas.hasPointerCapture && canvas.hasPointerCapture(event.pointerId)) {
        canvas.releasePointerCapture(event.pointerId);
      }
    }

    canvas.addEventListener("pointerup", releaseCanvas);
    canvas.addEventListener("pointercancel", releaseCanvas);

    // Wheel Zoom
    canvas.addEventListener("wheel", function (event) {
      event.preventDefault();
      useLerp = false;
      cameraDist = Math.max(340, Math.min(760, cameraDist + event.deltaY * 0.3));
    }, { passive: false });

    if (zoomInBtn) {
      zoomInBtn.addEventListener("click", function () {
        useLerp = false;
        cameraDist = Math.max(340, cameraDist - 45);
      });
    }

    if (zoomOutBtn) {
      zoomOutBtn.addEventListener("click", function () {
        useLerp = false;
        cameraDist = Math.min(760, cameraDist + 45);
      });
    }

    if (toggleBtn) {
      toggleBtn.addEventListener("click", function () {
        autoOrbit = !autoOrbit;
        toggleBtn.textContent = autoOrbit ? "Pause Auto-Orbit" : "Resume Auto-Orbit";
      });
    }

    presetButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        const key = btn.getAttribute("data-cam");
        const preset = PRESETS[key];
        if (!preset) {
          return;
        }
        presetButtons.forEach(function (b) { b.classList.remove("is-active"); });
        btn.classList.add("is-active");
        targetYaw = preset.yaw;
        targetPitch = preset.pitch;
        targetDist = preset.dist;
        useLerp = true;
      });
    });

    window.requestAnimationFrame(renderFrame);

    return {
      updateHighlight: function (count, zoneKey) {
        reservedTickets = Math.max(1, Math.min(12, count));
        activeZoneKey = zoneKey || "stalls";
      }
    };
  }

  /* ----------------------------------------------------------------
     3. Schedule City Filter & Booking Form Logic
     ---------------------------------------------------------------- */
  function initCityFilters() {
    const cityTabs = document.querySelectorAll(".city-tab");
    const rows = document.querySelectorAll("#theatreScheduleTable tbody tr");

    cityTabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        const city = tab.getAttribute("data-city");
        cityTabs.forEach(function (t) { t.classList.remove("is-active"); });
        tab.classList.add("is-active");

        rows.forEach(function (row) {
          if (city === "all" || row.getAttribute("data-city") === city) {
            row.classList.remove("is-hidden-row");
          } else {
            row.classList.add("is-hidden-row");
          }
        });
      });
    });
  }

  function initBookingForm(stageController) {
    const form = document.getElementById("booking-form");
    if (!form) {
      return;
    }

    const nameInput = document.getElementById("customerName");
    const eventSelect = document.getElementById("eventType");
    const theatreSelect = document.getElementById("theatreSelect");
    const showtimeSelect = document.getElementById("showtimeSelect");
    const seatSectionSelect = document.getElementById("seatSection");
    const ticketInput = document.getElementById("ticketCount");
    const decreaseBtn = document.getElementById("decreaseQty");
    const increaseBtn = document.getElementById("increaseQty");

    const nameError = document.getElementById("nameError");
    const eventError = document.getElementById("eventError");
    const ticketError = document.getElementById("ticketError");

    const summaryName = document.getElementById("summaryName");
    const summaryEvent = document.getElementById("summaryEvent");
    const summaryTheatre = document.getElementById("summaryTheatre");
    const summarySection = document.getElementById("summarySection");
    const summarySeats = document.getElementById("summarySeats");
    const summaryUnitPrice = document.getElementById("summaryUnitPrice");
    const summaryQty = document.getElementById("summaryQty");
    const summarySubtotal = document.getElementById("summarySubtotal");
    const summaryFee = document.getElementById("summaryFee");
    const summaryTotal = document.getElementById("summaryTotal");

    const passPreviewName = document.getElementById("passPreviewName");
    const passPreviewEvent = document.getElementById("passPreviewEvent");
    const passPreviewVenue = document.getElementById("passPreviewVenue");
    const passPreviewSeats = document.getElementById("passPreviewSeats");
    const passPreviewQty = document.getElementById("passPreviewQty");
    const passPreviewTotal = document.getElementById("passPreviewTotal");
    const passPreviewClass = document.getElementById("passPreviewClass");
    const passBackShowtime = document.getElementById("passBackShowtime");
    const passBackGate = document.getElementById("passBackGate");

    const stageVenueLabel = document.getElementById("stageVenueLabel");
    const stageSeatsLabel = document.getElementById("stageSeatsLabel");

    const showtimeButtons = document.querySelectorAll(".btn-showtime");

    function calculateBooking() {
      const rawName = nameInput.value.trim();
      const displayName = rawName || "Guest Attendee";
      const selectedEvent = eventSelect.value;
      const catalogItem = EVENT_CATALOG[selectedEvent] || { basePrice: 0, gate: "Gate 1 • Main Foyer" };

      const selectedTheatre = theatreSelect ? theatreSelect.value : catalogItem.defaultTheatre;
      const selectedShowtime = showtimeSelect ? showtimeSelect.value : "19:15 IST";
      const selectedSection = seatSectionSelect ? seatSectionSelect.value : "Standard Stalls";
      const sectionCfg = SECTION_CONFIG[selectedSection] || SECTION_CONFIG["Standard Stalls"];

      let qty = parseInt(ticketInput.value, 10);
      if (isNaN(qty) || qty < 1) {
        qty = 0;
      }

      const unitPrice = catalogItem.basePrice > 0 ? catalogItem.basePrice + sectionCfg.surcharge : 0;
      const subtotal = unitPrice * qty;
      const fee = subtotal * SERVICE_FEE_RATE;
      const total = subtotal + fee;
      const assignedSeats = formatAssignedSeats(selectedSection, Math.max(1, qty));

      // Update Cost Ledger
      summaryName.textContent = displayName;
      summaryEvent.textContent = selectedEvent || "Select an event";
      summaryTheatre.textContent = selectedTheatre;
      summarySection.textContent = selectedShowtime + " • " + selectedSection;
      summarySeats.textContent = assignedSeats;
      summaryUnitPrice.textContent = formatINR(unitPrice);
      summaryQty.textContent = String(qty);
      summarySubtotal.textContent = formatINR(subtotal);
      summaryFee.textContent = formatINR(fee);
      summaryTotal.textContent = formatINR(total);

      // Update 3D Ticket Stub
      if (passPreviewName) passPreviewName.textContent = displayName;
      if (passPreviewEvent) passPreviewEvent.textContent = selectedEvent || "Select Showcase";
      if (passPreviewVenue) passPreviewVenue.textContent = selectedTheatre + " • " + selectedShowtime;
      if (passPreviewSeats) passPreviewSeats.textContent = assignedSeats;
      if (passPreviewQty) passPreviewQty.textContent = qty + (qty === 1 ? " Pass" : " Passes");
      if (passPreviewTotal) passPreviewTotal.textContent = formatINR(total);
      if (passPreviewClass) passPreviewClass.textContent = selectedSection.toUpperCase();
      if (passBackShowtime) passBackShowtime.textContent = "SHOWTIME " + selectedShowtime;
      if (passBackGate) passBackGate.textContent = catalogItem.gate;

      // Update 3D Auditorium HUD & Highlighted Seats
      if (stageVenueLabel) stageVenueLabel.textContent = selectedTheatre;
      if (stageSeatsLabel) stageSeatsLabel.textContent = selectedSection + " • " + assignedSeats;
      if (stageController && qty > 0) {
        stageController.updateHighlight(qty, sectionCfg.zoneKey);
      }

      return {
        name: rawName,
        event: selectedEvent,
        theatre: selectedTheatre,
        showtime: selectedShowtime,
        section: selectedSection,
        seats: assignedSeats,
        gate: catalogItem.gate,
        tickets: qty,
        unitPrice: unitPrice,
        subtotal: subtotal,
        fee: fee,
        total: total
      };
    }

    function clearErrors() {
      nameError.textContent = "";
      eventError.textContent = "";
      ticketError.textContent = "";
    }

    nameInput.addEventListener("input", function () {
      nameError.textContent = "";
      calculateBooking();
    });

    eventSelect.addEventListener("change", function () {
      eventError.textContent = "";
      const item = EVENT_CATALOG[eventSelect.value];
      if (item && theatreSelect) {
        theatreSelect.value = item.defaultTheatre;
      }
      calculateBooking();
    });

    if (theatreSelect) {
      theatreSelect.addEventListener("change", calculateBooking);
    }
    if (showtimeSelect) {
      showtimeSelect.addEventListener("change", calculateBooking);
    }
    if (seatSectionSelect) {
      seatSectionSelect.addEventListener("change", calculateBooking);
    }

    ticketInput.addEventListener("input", function () {
      ticketError.textContent = "";
      calculateBooking();
    });

    if (decreaseBtn) {
      decreaseBtn.addEventListener("click", function () {
        const current = parseInt(ticketInput.value, 10) || 1;
        ticketInput.value = String(Math.max(1, current - 1));
        ticketError.textContent = "";
        calculateBooking();
      });
    }

    if (increaseBtn) {
      increaseBtn.addEventListener("click", function () {
        const current = parseInt(ticketInput.value, 10) || 1;
        ticketInput.value = String(Math.min(12, current + 1));
        ticketError.textContent = "";
        calculateBooking();
      });
    }

    showtimeButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        showtimeButtons.forEach(function (b) { b.classList.remove("is-selected-showtime"); });
        btn.classList.add("is-selected-showtime");

        const ev = btn.getAttribute("data-event");
        const th = btn.getAttribute("data-theatre");
        const tm = btn.getAttribute("data-time");

        if (ev) eventSelect.value = ev;
        if (th && theatreSelect) theatreSelect.value = th;
        if (tm && showtimeSelect) {
          // Match option value or add if custom showtime
          let exists = false;
          for (let i = 0; i < showtimeSelect.options.length; i++) {
            if (showtimeSelect.options[i].value === tm) {
              exists = true;
              break;
            }
          }
          if (!exists) {
            const opt = document.createElement("option");
            opt.value = tm;
            opt.textContent = tm;
            showtimeSelect.appendChild(opt);
          }
          showtimeSelect.value = tm;
        }

        clearErrors();
        calculateBooking();
        document.getElementById("booking").scrollIntoView({ behavior: "smooth" });
      });
    });

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      clearErrors();

      const data = calculateBooking();
      let isValid = true;

      if (!data.name || data.name.length < 2) {
        nameError.textContent = "Please enter your full name (at least 2 characters).";
        isValid = false;
      }

      if (!data.event || data.unitPrice <= 0) {
        eventError.textContent = "Please select a showcase event.";
        isValid = false;
      }

      const rawQty = parseInt(ticketInput.value, 10);
      if (isNaN(rawQty) || rawQty < 1 || rawQty > 12) {
        ticketError.textContent = "Please select between 1 and 12 tickets.";
        isValid = false;
      }

      if (!isValid) {
        return;
      }

      const bookingId = generateBookingId();
      const bookingPayload = {
        bookingId: bookingId,
        name: data.name,
        event: data.event,
        theatre: data.theatre,
        showtime: data.showtime,
        section: data.section,
        seats: data.seats,
        gate: data.gate,
        tickets: data.tickets,
        unitPrice: data.unitPrice.toFixed(2),
        subtotal: data.subtotal.toFixed(2),
        fee: data.fee.toFixed(2),
        total: data.total.toFixed(2),
        timestamp: new Date().toLocaleDateString("en-IN", {
          year: "numeric",
          month: "short",
          day: "numeric"
        })
      };

      try {
        window.sessionStorage.setItem("bookmyshowcase_last_booking", JSON.stringify(bookingPayload));
      } catch (storageErr) {
        // Fallback smoothly to URL query parameters
      }

      const params = new URLSearchParams(bookingPayload);
      window.location.href = "confirmation.html?" + params.toString();
    });

    calculateBooking();
  }

  /* ----------------------------------------------------------------
     4. Confirmation Page Hydration
     ---------------------------------------------------------------- */
  function initConfirmationPage() {
    const confName = document.getElementById("confName");
    if (!confName) {
      return;
    }

    const params = new URLSearchParams(window.location.search);
    let stored = null;
    try {
      const rawStored = window.sessionStorage.getItem("bookmyshowcase_last_booking");
      if (rawStored) {
        stored = JSON.parse(rawStored);
      }
    } catch (storageErr) {
      stored = null;
    }

    const bookingId = params.get("bookingId") || (stored && stored.bookingId) || "BMS-IN-0001";
    const name = params.get("name") || (stored && stored.name) || "Guest Attendee";
    const eventName = params.get("event") || (stored && stored.event) || "Tamasha & Classical Theatre Night";
    const theatre = params.get("theatre") || (stored && stored.theatre) || "Prithvi Theatre, Juhu, Mumbai";
    const showtime = params.get("showtime") || (stored && stored.showtime) || "19:15 IST";
    const section = params.get("section") || (stored && stored.section) || "Standard Stalls";
    const tickets = parseInt(params.get("tickets") || (stored && stored.tickets) || "2", 10);
    const seats = params.get("seats") || (stored && stored.seats) || formatAssignedSeats(section, tickets);
    const gate = params.get("gate") || (stored && stored.gate) || "Gate 1 • Juhu Courtyard";

    const fallbackBase = (EVENT_CATALOG[eventName] && EVENT_CATALOG[eventName].basePrice) || 450;
    const unitPrice = parseFloat(params.get("unitPrice") || (stored && stored.unitPrice) || fallbackBase);
    const subtotal = parseFloat(params.get("subtotal") || (stored && stored.subtotal) || (unitPrice * tickets));
    const fee = parseFloat(params.get("fee") || (stored && stored.fee) || (subtotal * SERVICE_FEE_RATE));
    const total = parseFloat(params.get("total") || (stored && stored.total) || (subtotal + fee));
    const timestamp = params.get("timestamp") || (stored && stored.timestamp) || "May 2026";

    document.getElementById("confBookingId").textContent = bookingId;
    document.getElementById("confBookingIdInline").textContent = bookingId;
    document.getElementById("confTheatreInline").textContent = theatre;
    confName.textContent = name;
    document.getElementById("confEvent").textContent = eventName;
    document.getElementById("confTheatre").textContent = theatre;
    document.getElementById("confSection").textContent = showtime + " • " + section;
    document.getElementById("confSeats").textContent = seats;
    document.getElementById("confTickets").textContent = String(tickets);
    document.getElementById("confUnitPrice").textContent = formatINR(unitPrice);
    document.getElementById("confSubtotal").textContent = formatINR(subtotal);
    document.getElementById("confFee").textContent = formatINR(fee);
    document.getElementById("confTotal").textContent = formatINR(total);

    const passCode = document.getElementById("passPreviewCode");
    const passEvent = document.getElementById("passPreviewEvent");
    const passVenue = document.getElementById("passPreviewVenue");
    const passName = document.getElementById("passPreviewName");
    const passSeats = document.getElementById("passPreviewSeats");
    const passQty = document.getElementById("passPreviewQty");
    const passTotal = document.getElementById("passPreviewTotal");
    const passClass = document.getElementById("passPreviewClass");
    const passTimestamp = document.getElementById("passBackTimestamp");
    const passGate = document.getElementById("passBackGate");

    if (passCode) passCode.textContent = bookingId;
    if (passEvent) passEvent.textContent = eventName;
    if (passVenue) passVenue.textContent = theatre + " • " + showtime;
    if (passName) passName.textContent = name;
    if (passSeats) passSeats.textContent = seats;
    if (passQty) passQty.textContent = tickets + (tickets === 1 ? " Pass" : " Passes");
    if (passTotal) passTotal.textContent = formatINR(total);
    if (passClass) passClass.textContent = section.toUpperCase();
    if (passTimestamp) passTimestamp.textContent = timestamp;
    if (passGate) passGate.textContent = gate;

    const printBtn = document.getElementById("printPassBtn");
    if (printBtn) {
      printBtn.addEventListener("click", function () {
        window.print();
      });
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    init3DTicketController();
    initCityFilters();
    const stageController = init3DAuditoriumCanvas();
    initBookingForm(stageController);
    initConfirmationPage();
  });
})();
