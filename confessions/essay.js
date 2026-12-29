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
  var audioRetry = typeof Map === "function" ? new Map() : null;

  function wantsAudio(video) {
    return video.getAttribute("data-audio") === "true";
  }

  function prepareVideo(video) {
    video.setAttribute("playsinline", "");
    video.setAttribute("webkit-playsinline", "");
    video.playsInline = true;
    video.setAttribute("preload", wantsAudio(video) ? "auto" : "metadata");
  }

  function clearAudioRetry(video) {
    if (!audioRetry) return;
    var id = audioRetry.get(video);
    if (id) {
      window.clearInterval(id);
      audioRetry.delete(video);
    }
  }

  function forcePlay(video) {
    prepareVideo(video);
    var audio = wantsAudio(video);
    video.muted = !audio;
    video.defaultMuted = !audio;
    if (audio) video.volume = 1;

    function attempt() {
      var play = video.play();
      if (!play || !play.catch) return;
      play.catch(function () {
        // iOS blocks unmuted autoplay; keep the picture alive muted.
        if (!audio || video.muted) return;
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

  function setClip() {
    clips.forEach(function (clip) {
      prepareVideo(clip);
      var next = phone.matches ? clip.getAttribute("data-mobile") : clip.getAttribute("data-desktop");
      if (!next || clip.getAttribute("src") === next) return;
      var resume = !clip.paused && !clip.ended;
      clearAudioRetry(clip);
      clip.muted = !wantsAudio(clip);
      clip.defaultMuted = !wantsAudio(clip);
      clip.src = next;
      clip.load();
      if (resume && !reduce) forcePlay(clip);
    });
  }
  setClip();
  if (phone.addEventListener) phone.addEventListener("change", setClip);
  else if (phone.addListener) phone.addListener(setClip);

  function setVideoPlaying(video, on) {
    clearAudioRetry(video);
    if (on && !reduce) {
      forcePlay(video);
      if (wantsAudio(video) && audioRetry) {
        audioRetry.set(video, window.setInterval(function () {
          if (video.paused) forcePlay(video);
        }, 800));
      }
    } else {
      video.pause();
      if (wantsAudio(video)) {
        try {
          video.currentTime = 0;
        } catch (err) {}
      }
    }
  }

  if ("IntersectionObserver" in window) {
    var videoWatch = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var on = entry.isIntersecting && entry.intersectionRatio > 0.2;
        setVideoPlaying(entry.target, on);
      });
    }, { threshold: [0, 0.2, 0.35, 0.7] });
    videos.forEach(function (video) {
      prepareVideo(video);
      videoWatch.observe(video);
    });
  } else {
    videos.forEach(function (video) {
      prepareVideo(video);
      setVideoPlaying(video, true);
    });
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
