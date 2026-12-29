(function () {
  var bar = document.querySelector(".progress");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var interludes = document.querySelectorAll(".interlude");
  var liftFrame = 0;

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
  }

  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  var clips = document.querySelectorAll(".interlude-video");
  var videos = document.querySelectorAll(".interlude video");
  var phone = window.matchMedia("(max-width: 800px)");
  var audioUnlocked = false;

  function setClip() {
    clips.forEach(function (clip) {
      var next = phone.matches ? clip.getAttribute("data-mobile") : clip.getAttribute("data-desktop");
      if (clip.getAttribute("src") === next) return;
      var resume = !clip.paused;
      clip.setAttribute("src", next);
      clip.muted = clip.getAttribute("data-audio") === "true" ? !audioUnlocked : true;
      clip.load();
      if (resume && !reduce) {
        var play = clip.play();
        if (play && play.catch) play.catch(function () {});
      }
    });
  }
  setClip();
  if (phone.addEventListener) phone.addEventListener("change", setClip);
  else if (phone.addListener) phone.addListener(setClip);

  function wantsAudio(video) {
    return video.getAttribute("data-audio") === "true";
  }

  function unlockAudio() {
    if (audioUnlocked) return;
    audioUnlocked = true;
    videos.forEach(function (video) {
      if (!wantsAudio(video)) return;
      video.muted = false;
      if (!video.paused) {
        var play = video.play();
        if (play && play.catch) play.catch(function () {});
      }
    });
  }

  ["pointerdown", "keydown", "touchstart"].forEach(function (evt) {
    window.addEventListener(evt, unlockAudio, { once: true, passive: true });
  });

  function setVideoPlaying(video, on) {
    if (on && !reduce) {
      if (wantsAudio(video)) {
        video.muted = !audioUnlocked;
      } else {
        video.muted = true;
      }
      var play = video.play();
      if (play && play.catch) {
        play.catch(function () {
          if (!wantsAudio(video)) return;
          video.muted = true;
          var fallback = video.play();
          if (fallback && fallback.catch) fallback.catch(function () {});
        });
      }
    } else {
      video.pause();
      if (wantsAudio(video)) video.currentTime = 0;
    }
  }

  if ("IntersectionObserver" in window) {
    var videoWatch = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var on = entry.isIntersecting && entry.intersectionRatio > 0.35;
        setVideoPlaying(entry.target, on);
      });
    }, { threshold: [0, 0.35, 0.7] });
    videos.forEach(function (video) { videoWatch.observe(video); });
  } else {
    videos.forEach(function (video) { setVideoPlaying(video, true); });
  }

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
