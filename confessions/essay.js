(function () {
  var bar = document.querySelector(".progress");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var interludes = document.querySelectorAll(".interlude");
  var liftFrame = 0;
  var phone = window.matchMedia("(max-width: 800px)");

  function isPhone() {
    var screenW = Math.min(window.screen.width || 9999, window.screen.height || 9999);
    return phone.matches || screenW <= 850 || window.innerWidth <= 800;
  }

  function activeClip(plate) {
    if (!plate) return null;
    return plate.querySelector(isPhone() ? ".clip-mobile" : ".clip-desktop");
  }

  // 0 in the dark, 1 while the plate is held on screen, back to 0 as it leaves.
  function updateLift() {
    liftFrame = 0;
    if (reduce) return;
    var vh = window.innerHeight;
    var edge = 0.32;
    interludes.forEach(function (el) {
      var r = el.getBoundingClientRect();
      var travel = r.height - vh;
      var passed = Math.min(Math.max(-r.top, 0), Math.max(travel, 0));
      var p = travel > 0 ? passed / travel : 1;
      var lift = p < edge ? p / edge : p > 1 - edge ? (1 - p) / edge : 1;
      el.style.setProperty("--lift", String(Math.max(0, Math.min(1, lift))));
    });
  }

  function onScroll() {
    var doc = document.documentElement;
    var span = doc.scrollHeight - window.innerHeight;
    var progress = span > 0 ? window.scrollY / span : 0;
    if (bar) bar.style.transform = "scaleX(" + progress + ")";
    if (!liftFrame) liftFrame = window.requestAnimationFrame(updateLift);
    kickVisible();
  }

  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  var videos = document.querySelectorAll(".interlude video");

  function prepareVideo(video) {
    video.setAttribute("playsinline", "");
    video.setAttribute("webkit-playsinline", "");
    video.playsInline = true;
    video.muted = true;
    video.defaultMuted = true;
  }

  function forcePlay(video) {
    if (!video || reduce) return;
    prepareVideo(video);
    // In-app mobile browsers only autoplay when muted.
    var wantSound = video.getAttribute("data-audio") === "true" && !isPhone();
    video.muted = !wantSound;
    video.defaultMuted = !wantSound;
    if (wantSound) video.volume = 1;

    function attempt() {
      var play = video.play();
      if (!play || !play.catch) return;
      play.catch(function () {
        if (video.muted) return;
        video.muted = true;
        video.defaultMuted = true;
        var fallback = video.play();
        if (fallback && fallback.catch) fallback.catch(function () {});
      });
    }

    if (video.readyState >= 2) {
      attempt();
      return;
    }

    var onReady = function () {
      video.removeEventListener("loadeddata", onReady);
      video.removeEventListener("canplay", onReady);
      attempt();
    };
    video.addEventListener("loadeddata", onReady);
    video.addEventListener("canplay", onReady);
    try {
      video.load();
    } catch (err) {}
  }

  function pauseClip(video) {
    if (!video) return;
    video.pause();
    if (video.getAttribute("data-audio") === "true") {
      try {
        video.currentTime = 0;
      } catch (err) {}
    }
  }

  function kickVisible() {
    interludes.forEach(function (el) {
      var plate = el.querySelector(".interlude-plate");
      var live = activeClip(plate);
      var dead = plate
        ? plate.querySelector(isPhone() ? ".clip-desktop" : ".clip-mobile")
        : null;
      if (dead) pauseClip(dead);
      if (!live) return;
      var r = el.getBoundingClientRect();
      var vh = window.innerHeight || 1;
      var visible = r.bottom > vh * 0.15 && r.top < vh * 0.85;
      if (visible) forcePlay(live);
      else pauseClip(live);
    });
  }

  videos.forEach(prepareVideo);

  if ("IntersectionObserver" in window) {
    var videoWatch = new IntersectionObserver(function () {
      kickVisible();
    }, { threshold: [0, 0.1, 0.25, 0.5, 0.75] });
    interludes.forEach(function (el) { videoWatch.observe(el); });
  }

  ["pointerdown", "touchstart", "click"].forEach(function (evt) {
    window.addEventListener(evt, function () {
      kickVisible();
    }, { passive: true });
  });

  if (phone.addEventListener) phone.addEventListener("change", kickVisible);
  else if (phone.addListener) phone.addListener(kickVisible);
  window.addEventListener("resize", kickVisible, { passive: true });
  window.setTimeout(kickVisible, 50);
  window.setTimeout(kickVisible, 400);

  var pulls = document.querySelectorAll("[data-typewrite]");
  if (reduce) return;

  function type(el) {
    var text = el.textContent;
    var i = 0;
    el.textContent = "";
    var caret = document.createElement("span");
    caret.className = "caret";
    caret.setAttribute("aria-hidden", "true");
    el.appendChild(caret);

    function step() {
      if (i >= text.length) {
        caret.remove();
        return;
      }
      caret.before(text.charAt(i));
      i += 1;
      window.setTimeout(step, 16);
    }

    step();
  }

  if (!("IntersectionObserver" in window)) return;

  var seen = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      seen.unobserve(entry.target);
      type(entry.target);
    });
  }, { threshold: 0.7 });

  pulls.forEach(function (el) { seen.observe(el); });
})();
