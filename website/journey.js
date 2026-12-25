export function journey($, t, cities, paths) {
  let city = 0,
    path = 0,
    view,
    progress = 0,
    frame,
    start,
    playing = false;
  const play = $("#play"),
    buttons = document.querySelectorAll(".cities button");
  function render() {
    view?.move(progress);
    $("#play span:last-child").textContent = playing
      ? t("Pause", "إيقاف مؤقت")
      : progress === 1
        ? t("Replay journey", "إعادة الرحلة")
        : progress
          ? t("Resume", "متابعة")
          : t("Play the journey", "ابدأ الرحلة");
    $("#play svg").style.visibility = playing ? "hidden" : "visible";
    $("#play .circle").classList.toggle("paused", playing);
    const status =
      progress === 1
        ? t("Receipt confirmed", "تم تأكيد الاستلام")
        : progress > 0.7
          ? paths[path]
          : progress > 0.24
            ? t("On the way", "في الطريق")
            : progress > 0
              ? t("Collection approved", "تمت الموافقة على الاستلام")
              : t("Hotel kitchen", "مطبخ الفندق");
    const text = cities[city] + " · " + status;
    if ($("#stage").textContent !== text) $("#stage").textContent = text;
  }
  function change() {
    cancelAnimationFrame(frame);
    playing = false;
    progress = 0;
    buttons.forEach((b, i) => b.setAttribute("aria-pressed", i === city));
    path = $("#destination").selectedIndex;
    view?.build(city, path, t("Hotel", "الفندق"), paths[path]);
    render();
  }
  buttons.forEach(
    (b, i) =>
      (b.onclick = () => {
        city = i;
        change();
      }),
  );
  $("#destination").onchange = change;
  document.querySelectorAll("[data-path]").forEach(
    (a) =>
      (a.onclick = () => {
        $("#destination").selectedIndex = +a.dataset.path;
        change();
      }),
  );
  $("#reset").onclick = () => {
    view?.reset();
    change();
  };
  function tick(now) {
    progress = Math.max(0, Math.min(1, (now - start) / 9000));
    if (progress === 1) playing = false;
    else frame = requestAnimationFrame(tick);
    render();
  }
  play.onclick = () => {
    if (progress === 1) progress = 0;
    if (matchMedia("(prefers-reduced-motion:reduce)").matches) {
      progress = Math.min(1, progress + 0.25);
      render();
      return;
    }
    playing = !playing;
    cancelAnimationFrame(frame);
    if (playing) {
      start = performance.now() - progress * 9000;
      frame = requestAnimationFrame(tick);
    }
    render();
  };
  change();
  const observer = new IntersectionObserver(
    async (entries) => {
      if (!entries[0].isIntersecting) return;
      observer.disconnect();
      if(navigator.connection?.saveData || matchMedia("(prefers-reduced-motion: reduce)").matches){
        $("#model").innerHTML = '<img alt="" src="/uae.webp">';
        $("#reset").hidden = true;
        return;
      }
      try {
        const { cityView } = await import("./city.js");
        view = cityView($("#model"));
        view.build(city, path, t("Hotel", "الفندق"), paths[path]);
        render();
      } catch (error) {
        console.warn("3D view unavailable", error);
        view = null;
        $("#model").innerHTML = '<img alt="" src="/uae.webp">';
        $("#reset").hidden = true;
      }
    },
    { rootMargin: "100px" },
  );
  observer.observe($("#model"));
}
