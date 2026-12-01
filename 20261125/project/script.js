/* script.js — Three.js 장면, 섭취 애니메이션, 게이지, 상태 관리, 모달 제어 */
(function () {
  "use strict";
  var MATERIALS = window.MATERIALS || [];
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- 상태 ---------- */
  var state = { screen: "select", index: 0, value: 0, simMinutes: 0, peak: 0, locked: false };

  /* ---------- 절차적 머티리얼 ---------- */
  function mat(color, opts) {
    return new THREE.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.6, flatShading: true }, opts || {}));
  }
  function speckleTexture(base, dot, n) {
    var c = document.createElement("canvas"); c.width = c.height = 128;
    var g = c.getContext("2d"); g.fillStyle = base; g.fillRect(0, 0, 128, 128); g.fillStyle = dot;
    for (var i = 0; i < n; i++) { g.globalAlpha = Math.random() * 0.6; g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2); }
    var t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }

  /* ---------- 소재별 모델 생성 (data.js의 animation 키와 연결) ---------- */
  var MODEL_BUILDERS = {
    apple: function () {
      var g = new THREE.Group();
      var body = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), mat(0xd9363e, { map: speckleTexture("#ffffff", "#ffd27a", 300) }));
      body.scale.set(1, 0.9, 1); g.add(body);
      var stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.45, 6), mat(0x6b4226)); stem.position.y = 1; g.add(stem);
      var leaf = new THREE.Mesh(new THREE.SphereGeometry(0.25, 6, 4), mat(0x4caf50)); leaf.scale.set(1.4, 0.2, 0.6);
      leaf.position.set(0.28, 1.08, 0); leaf.rotation.z = -0.5; g.add(leaf);
      g.userData = { body: body, particleColor: 0x3b2314, particleShape: "seed" };
      return g;
    },
    nutmeg: function () {
      var g = new THREE.Group();
      var jar = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 1.2, 10), mat(0xe9d7b8, { transparent: true, opacity: 0.55 }));
      jar.position.set(-0.6, -0.2, 0); g.add(jar);
      var powder = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.8, 10), mat(0x9c5d2e, { map: speckleTexture("#ffffff", "#3a1e0c", 500) }));
      powder.position.set(-0.6, -0.4, 0); g.add(powder);
      var nut = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 1), mat(0x7a4a26, { map: speckleTexture("#ffffff", "#c58a52", 400) }));
      nut.scale.set(1, 1.25, 1); nut.position.set(0.9, -0.5, 0.4); g.add(nut);
      var spoon = new THREE.Group();
      var bowl = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat(0xc0c6cc, { metalness: 0.6, roughness: 0.3, side: THREE.DoubleSide }));
      bowl.scale.set(1, 0.5, 1.3); spoon.add(bowl);
      var heap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 5), mat(0x9c5d2e)); heap.scale.y = 0.35; heap.position.y = -0.02; spoon.add(heap);
      var handle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 1.3), mat(0xc0c6cc, { metalness: 0.6, roughness: 0.3 }));
      handle.position.z = 1; spoon.add(handle);
      spoon.position.set(0.4, 0.5, 0); spoon.rotation.y = -0.6; g.add(spoon);
      g.userData = { body: spoon, particleColor: 0x9c5d2e, particleShape: "dust", heap: heap };
      return g;
    },
    water: function () {
      var g = new THREE.Group();
      var pts = [[0, -1.2], [0.55, -1.2], [0.6, -1], [0.6, 0.3], [0.3, 0.8], [0.22, 1.1], [0.22, 1.3], [0, 1.3]].map(function (p) { return new THREE.Vector2(p[0], p[1]); });
      var bottle = new THREE.Mesh(new THREE.LatheGeometry(pts, 12), mat(0x8fd3f4, { transparent: true, opacity: 0.45, roughness: 0.15 }));
      bottle.position.x = -0.7; g.add(bottle);
      var cap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.2, 10), mat(0x2f7dd1)); cap.position.set(-0.7, 1.38, 0); g.add(cap);
      var cup = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.38, 1, 12, 1, true), mat(0xdff3ff, { transparent: true, opacity: 0.4, side: THREE.DoubleSide }));
      cup.position.set(0.7, -0.5, 0); g.add(cup);
      var water = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.38, 0.75, 12), mat(0x3fa9f5, { transparent: true, opacity: 0.7 }));
      water.position.set(0.7, -0.62, 0); g.add(water);
      g.userData = { body: cup, particleColor: 0x3fa9f5, particleShape: "drop", water: water };
      return g;
    }
  };

  /* ---------- Three.js 장면 ---------- */
  var renderer, scene, camera, model, rafId, wrap = $("canvas-wrap");
  var rot = { x: 0.15, y: 0.1, vx: 0, vy: 0 }, dist = 7, anim = null, person = null, particles = [], clock = null;

  function initScene() {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputEncoding = THREE.sRGBEncoding;
    wrap.appendChild(renderer.domElement);
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    scene.add(new THREE.HemisphereLight(0xfff4e8, 0x8a6a5a, 0.9));
    var sun = new THREE.DirectionalLight(0xffffff, 0.9); sun.position.set(3, 5, 4); scene.add(sun);
    var plate = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.4, 0.15, 24), mat(0xf6efe6, { map: speckleTexture("#ffffff", "#d8c8b8", 200) }));
    plate.position.y = -1.35; scene.add(plate);
    person = buildPerson(); scene.add(person);
    clock = new THREE.Clock();
    bindPointer(); resize(); loop();
  }

  function setModel(key) {
    if (model) { scene.remove(model); disposeObject(model); }
    var build = MODEL_BUILDERS[key] || MODEL_BUILDERS.apple;
    model = build(); model.position.x = 1.1; model.scale.setScalar(0.75); scene.add(model);
    if (person) person.userData.bite.material.color.setHex(model.userData.particleColor);
  }

  /* ---------- 먹는 사람 캐릭터 (흰 몸, 동그란 얼굴, 웃는 입) ---------- */
  function buildPerson() {
    var g = new THREE.Group(), white = 0xfafafa, black = 0x1d1d1d;
    var torso = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.85, 0.4), mat(white)); torso.position.y = -0.1; g.add(torso);
    var collar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 6, 16, Math.PI), mat(black)); collar.position.set(0, 0.28, 0.2); collar.rotation.z = Math.PI; g.add(collar);
    [-0.18, 0.18].forEach(function (x) {
      var leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.75, 0.3), mat(white)); leg.position.set(x, -0.9, 0); g.add(leg);
    });
    var head = new THREE.Group(); head.position.y = 0.72; g.add(head);
    head.add(new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 14), mat(white)));
    [-0.43, 0.43].forEach(function (x) { var ear = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), mat(white)); ear.position.set(x, 0, 0); head.add(ear); });
    [-0.14, 0.14].forEach(function (x) { var eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), mat(black)); eye.position.set(x, 0.08, 0.38); head.add(eye); });
    var smile = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.022, 6, 16, Math.PI), mat(black)); smile.position.set(0, -0.06, 0.39); smile.rotation.z = Math.PI; head.add(smile);
    var mouth = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), mat(black)); mouth.position.set(0, -0.14, 0.36); mouth.scale.set(1, 0.01, 0.4); head.add(mouth);
    function arm(x) {
      var pivot = new THREE.Group(); pivot.position.set(x, 0.25, 0); g.add(pivot);
      var a = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.7, 0.2), mat(white)); a.position.y = -0.35; pivot.add(a);
      var hand = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), mat(white)); hand.position.y = -0.72; pivot.add(hand);
      return pivot;
    }
    var left = arm(-0.45), right = arm(0.45);
    var bite = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), mat(0xd9363e)); bite.position.set(0, -0.8, 0.12); bite.visible = false; right.add(bite);
    g.position.set(-1.1, 0.05, 0); g.rotation.y = 0.35;
    g.userData = { head: head, right: right, left: left, smile: smile, mouth: mouth, bite: bite };
    return g;
  }

  function animatePerson(t, time) {
    var u = person.userData;
    // 0~0.35 손 올리기, 0.35~0.7 입에 넣고 씹기, 0.7~1 손 내리기
    var lift = t == null ? 0 : t < 0.35 ? t / 0.35 : t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
    lift = lift * lift * (3 - 2 * lift);
    u.right.rotation.x = -2.5 * lift; u.right.rotation.z = -0.55 * lift;
    u.bite.visible = t != null && t < 0.5;
    var chew = t != null && t > 0.35 && t < 0.95 ? Math.abs(Math.sin((t - 0.35) * 28)) : 0;
    u.mouth.scale.y = 0.01 + chew * 0.7; u.smile.visible = chew < 0.05;
    u.head.rotation.x = t == null ? Math.sin(time * 1.5) * 0.03 : -0.12 * lift + chew * 0.05;
    u.left.rotation.z = -0.08 + Math.sin(time * 1.5) * 0.03;
  }

  function resize() {
    if (!renderer) return;
    var w = wrap.clientWidth || 1, h = wrap.clientHeight || 1;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }

  function spawnParticles(color, shape) {
    var n = reduceMotion ? 3 : 10;
    for (var i = 0; i < n; i++) {
      var geo = shape === "seed" ? new THREE.SphereGeometry(0.06, 5, 4) : shape === "drop" ? new THREE.SphereGeometry(0.05, 5, 4) : new THREE.TetrahedronGeometry(0.04);
      var m = new THREE.Mesh(geo, mat(color)); if (shape === "seed") m.scale.set(1, 1.6, 0.6);
      m.position.set((Math.random() - 0.5) * 0.6, 0.6, 0.8);
      m.userData.v = new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * 2 + 1, Math.random() * 1.5);
      m.userData.life = 1; scene.add(m); particles.push(m);
    }
  }

  function playEatAnimation() {
    var d = model.userData; anim = { t: 0 };
    spawnParticles(d.particleColor, d.particleShape);
  }

  function loop() {
    rafId = requestAnimationFrame(loop);
    var dt = Math.min(clock.getDelta(), 0.05);
    if (state.screen === "play" && !state.locked) tick(dt);
    if (!dragging) { rot.y += rot.vy; rot.x += rot.vx; rot.vy *= Math.exp(-4 * dt); rot.vx *= Math.exp(-4 * dt); }
    rot.x = Math.max(-1, Math.min(1.2, rot.x));
    camera.position.set(Math.sin(rot.y) * Math.cos(rot.x) * dist, Math.sin(rot.x) * dist + 0.3, Math.cos(rot.y) * Math.cos(rot.x) * dist);
    camera.lookAt(0, 0, 0);
    if (model) {
      var body = model.userData.body;
      if (anim) {
        anim.t += dt / 1.1; var k = Math.sin(Math.min(anim.t, 1) * Math.PI);
        body.position.y = (body.userData.baseY = body.userData.baseY == null ? body.position.y : body.userData.baseY) + k * 0.4;
        body.scale.setScalar ? null : 0;
        model.scale.setScalar(0.75 * (1 + k * 0.06));
        if (anim.t >= 1) { anim = null; body.position.y = body.userData.baseY; model.scale.setScalar(0.75); }
      }
      updateModelFromValue();
    }
    if (person) animatePerson(anim ? Math.min(anim.t, 1) : null, clock.elapsedTime);
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i]; p.userData.v.y -= 6 * dt; p.position.addScaledVector(p.userData.v, dt); p.userData.life -= dt;
      if (p.userData.life <= 0) { scene.remove(p); p.geometry.dispose(); p.material.dispose(); particles.splice(i, 1); }
    }
    renderer.render(scene, camera);
  }

  function updateModelFromValue() {
    var m = current(), d = model.userData, ratio = Math.min(state.value / m.maxValue, 1);
    if (m.animation === "apple") { var s = 1 - ((state.value / m.perAction) % 1 === 0 && state.value > 0 ? 0 : 0); d.body.scale.set(s, 0.9 * s, s); }
    if (m.animation === "water" && d.water) { d.water.scale.y = Math.max(0.1, 1 - ratio * 0.8); }
  }

  /* ---------- 드래그 회전 / 확대 (OrbitControls 없이) ---------- */
  var dragging = false, last = null, pointers = {}, pinchStart = 0;
  function bindPointer() {
    wrap.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    wrap.addEventListener("wheel", onWheel, { passive: false });
  }
  function onDown(e) { pointers[e.pointerId] = { x: e.clientX, y: e.clientY }; dragging = true; last = { x: e.clientX, y: e.clientY };
    var ids = Object.keys(pointers); if (ids.length === 2) pinchStart = pinchDist(); }
  function pinchDist() { var p = Object.values(pointers); return Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y); }
  function onMove(e) {
    if (!pointers[e.pointerId]) return; pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (Object.keys(pointers).length === 2) { var d = pinchDist(); dist = clampDist(dist * pinchStart / d); pinchStart = d; return; }
    var dx = e.clientX - last.x, dy = e.clientY - last.y; last = { x: e.clientX, y: e.clientY };
    rot.y -= dx * 0.01; rot.x += dy * 0.01; rot.vy = -dx * 0.002; rot.vx = dy * 0.002;
  }
  function onUp(e) { delete pointers[e.pointerId]; if (!Object.keys(pointers).length) dragging = false; }
  function onWheel(e) { e.preventDefault(); dist = clampDist(dist + e.deltaY * 0.005); }
  function clampDist(d) { return Math.max(2.8, Math.min(9, d)); }

  /* ---------- 게이지 ---------- */
  function current() { return MATERIALS[state.index]; }
  function levelOf(m, v) { var t = m.thresholds[0]; m.thresholds.forEach(function (x) { if (v >= x.value) t = x; }); return t; }
  function fmt(m, v) { return (m.unit === "L" ? v.toFixed(2) : m.unit === "g" ? v.toFixed(1) : Math.round(v)) + " " + m.unit; }
  function dangerValue(m) { var d = m.thresholds.filter(function (t) { return t.level === "danger"; })[0]; return d ? d.value : m.maxValue; }

  function renderGauge() {
    var m = current(), v = state.value, t = levelOf(m, v), g = $("gauge");
    $("gauge-fill").style.width = Math.min(v / m.maxValue, 1) * 100 + "%";
    g.dataset.level = t.level; g.setAttribute("aria-valuemax", m.maxValue); g.setAttribute("aria-valuenow", v.toFixed(2));
    g.setAttribute("aria-valuetext", fmt(m, v) + ", " + t.label);
    $("gauge-value").textContent = fmt(m, v) + " · " + t.label;
    $("symptom").textContent = t.symptom; $("symptom").dataset.level = t.level;
    $("gauge-extra").textContent = m.convert ? m.convert(v, state.simMinutes) : "";
  }

  function tick(dt) {
    var m = current();
    if (m.simMinutesPerSecond) { state.simMinutes += dt * m.simMinutesPerSecond; }
    if (m.decayPerSecond && state.value > 0) { state.value = Math.max(0, state.value - m.decayPerSecond * dt); }
    if (m.simMinutesPerSecond || m.decayPerSecond) renderGauge();
  }

  function consume() {
    if (state.locked || state.screen !== "play") return;
    var m = current();
    state.value = Math.min(m.maxValue, state.value + m.perAction); state.peak = Math.max(state.peak, state.value);
    playEatAnimation(); renderGauge();
    if (state.value >= dangerValue(m)) triggerDanger();
  }

  /* ---------- 섭취 버튼: 클릭 + 길게 누르기 ---------- */
  var eatBtn = $("eat-btn"), holdTimer = null, repeatTimer = null, didRepeat = false;
  function startHold(e) {
    if (e.button && e.button !== 0) return; e.preventDefault(); didRepeat = false; consume();
    holdTimer = setTimeout(function () { repeatTimer = setInterval(function () { didRepeat = true; consume(); if (state.locked) stopHold(); }, 280); }, 450);
  }
  function stopHold() { clearTimeout(holdTimer); clearInterval(repeatTimer); holdTimer = repeatTimer = null; }
  eatBtn.addEventListener("pointerdown", startHold);
  ["pointerup", "pointerleave", "pointercancel"].forEach(function (ev) { eatBtn.addEventListener(ev, stopHold); });
  eatBtn.addEventListener("keydown", function (e) { if (e.key === " " || e.key === "Enter") { e.preventDefault(); consume(); } });
  eatBtn.addEventListener("contextmenu", function (e) { e.preventDefault(); });

  /* ---------- 모달 ---------- */
  var modal = $("modal"), lastFocus = null;
  function triggerDanger() {
    state.locked = true; stopHold(); eatBtn.disabled = true;
    document.body.classList.add("alert");
    var m = current();
    $("modal-amount").textContent = m.unitLabel + " " + fmt(m, state.value) + (m.convert ? " — " + m.convert(state.value, state.simMinutes) : "");
    $("modal-why").textContent = m.explanation; $("modal-dose").textContent = m.dangerDose; $("modal-safe").textContent = m.safeTip;
    var ul = $("modal-sources"); ul.innerHTML = "";
    m.sources.forEach(function (s) { var li = document.createElement("li"); li.textContent = s; ul.appendChild(li); });
    lastFocus = document.activeElement; modal.hidden = false;
    modal.querySelector(".modal-box").focus();
  }
  function closeModal() { modal.hidden = true; document.body.classList.remove("alert"); }
  modal.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { e.preventDefault(); closeModal(); showScreen("result"); return; }
    if (e.key === "Tab") {
      var f = modal.querySelectorAll("button"); var first = f[0], lastB = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === modal.querySelector(".modal-box"))) { e.preventDefault(); lastB.focus(); }
      else if (!e.shiftKey && document.activeElement === lastB) { e.preventDefault(); first.focus(); }
    }
  });

  /* ---------- 화면 전환 ---------- */
  function showScreen(name) {
    state.screen = name;
    ["select", "play", "result"].forEach(function (s) { $(s + "-screen").hidden = s !== name; });
    if (name === "play") { resize(); }
    if (name === "result") renderResult();
    var h = $(name + "-screen").querySelector("h2"); if (h) { h.tabIndex = -1; h.focus(); }
  }
  function startMaterial(i) {
    state.index = (i + MATERIALS.length) % MATERIALS.length; state.value = 0; state.peak = 0; state.simMinutes = 0; state.locked = false;
    var m = current(); closeModal(); eatBtn.disabled = false;
    $("play-title").textContent = m.emoji + " " + m.name;
    $("gauge-name").textContent = m.unitLabel;
    eatBtn.textContent = m.verb + " (+" + m.actionLabel + ")";
    $("gauge-marks").innerHTML = m.thresholds.filter(function (t) { return t.value > 0; })
      .map(function (t) { return '<span style="left:' + (t.value / m.maxValue * 100) + '%"></span>'; }).join("");
    setModel(m.animation); rot = { x: 0.15, y: 0.1, vx: 0, vy: 0 }; dist = 7;
    showScreen("play"); renderGauge();
  }
  function renderResult() {
    var m = current(), el = $("result-body"); el.innerHTML = "";
    var add = function (tag, txt) { var n = document.createElement(tag); n.textContent = txt; el.appendChild(n); return n; };
    add("h3", m.emoji + " " + m.name);
    add("p", "도달한 양: " + fmt(m, state.peak) + " (위험 기준 약 " + fmt(m, dangerValue(m)) + ")");
    add("p", "안전하게 즐기기: " + m.safeTip);
    add("p", "위 수치는 대략적인 값이며 개인차가 있습니다. 교육·흥미 목적이며 의학적 조언이 아닙니다. 증상이 있으면 병원/응급(119)에 연락하세요.").className = "disclaimer";
  }

  document.addEventListener("click", function (e) {
    var a = e.target.closest("[data-action]"); if (!a) return;
    var act = a.dataset.action;
    if (act === "retry") startMaterial(state.index);
    if (act === "next") startMaterial(state.index + 1);
    if (act === "result") { closeModal(); showScreen("result"); }
  });
  $("back-btn").addEventListener("click", function () { stopHold(); closeModal(); showScreen("select"); });

  /* ---------- 소재 목록 ---------- */
  var list = $("material-list");
  MATERIALS.forEach(function (m, i) {
    var li = document.createElement("li"), b = document.createElement("button"); b.type = "button";
    b.innerHTML = '<span class="emo" aria-hidden="true"></span><span><strong></strong><small></small></span>';
    b.querySelector(".emo").textContent = m.emoji; b.querySelector("strong").textContent = m.name;
    b.querySelector("small").textContent = m.unitLabel + " 체험";
    b.addEventListener("click", function () { startMaterial(i); });
    li.appendChild(b); list.appendChild(li);
  });

  /* ---------- 리사이즈 / 정리 ---------- */
  function disposeObject(o) {
    o.traverse(function (c) {
      if (c.geometry) c.geometry.dispose();
      if (c.material) [].concat(c.material).forEach(function (mm) { if (mm.map) mm.map.dispose(); mm.dispose(); });
    });
  }
  function cleanup() {
    cancelAnimationFrame(rafId); stopHold();
    if (scene) disposeObject(scene);
    if (renderer) { renderer.dispose(); renderer.forceContextLoss && renderer.forceContextLoss(); }
  }
  window.addEventListener("resize", resize);
  if (window.ResizeObserver) new ResizeObserver(resize).observe(wrap);
  window.addEventListener("pagehide", cleanup);

  if (typeof THREE === "undefined") { $("select-title").textContent = "3D 라이브러리를 불러오지 못했어요. 인터넷 연결을 확인해 주세요."; return; }
  initScene();
})();
