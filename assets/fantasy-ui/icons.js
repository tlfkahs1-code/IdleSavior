(function () {
  "use strict";
  var paths = {
    star: '<path d="m12 2 2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4Z"/><path d="M12 7v10M7 12h10"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4.2 4.2l2.1 2.1m11.4 11.4 2.1 2.1M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
    moon: '<path d="M20.5 14.7A9 9 0 0 1 9.3 3.5 9 9 0 1 0 20.5 14.7Z"/><path d="m17 2 .7 2.3L20 5l-2.3.7L17 8l-.7-2.3L14 5l2.3-.7Z"/>',
    shield: '<path d="M12 2 3.5 5.5v6c0 5 4.8 8.4 8.5 10.5 3.7-2.1 8.5-5.5 8.5-10.5v-6Z"/><path d="M12 6v12M7.5 11h9"/>',
    sword: '<path d="m14 3 7-1-1 7-9.5 9.5-5-5Z"/><path d="m3 12 9 9M6 18l-4 4m3-5 2 2M17 5 9 13"/><path d="m3 3 4 4m10 10 4 4" opacity=".55"/>',
    staff: '<path d="m6 22 8-16"/><path d="m16 1 1.8 4.2L22 7l-4.2 1.8L16 13l-1.8-4.2L10 7l4.2-1.8Z"/><path d="m3 8 2 2m1-6 1 2"/>',
    gem: '<path d="m2 8 4-5h12l4 5-10 13Z"/><path d="m6 3 3 5 3-5 3 5 3-5M2 8h20M9 8l3 13 3-13"/>',
    coin: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="6"/><path d="m12 6 1.6 4.4L18 12l-4.4 1.6L12 18l-1.6-4.4L6 12l4.4-1.6Z"/>',
    bolt: '<path d="M13.5 2 4 14h7l-.5 8L20 10h-7Z"/>',
    cross: '<path d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7Z"/>',
    hero: '<path d="M8 8a4 4 0 0 1 8 0v2a4 4 0 0 1-8 0Z"/><path d="m8 14-4 3-1 5h18l-1-5-4-3m-6 2 2 5 2-5"/><path d="m6 6 2-3h8l2 3"/>',
    orbit: '<ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-25 12 12)"/><path d="m12 2 1.6 6.4L20 10l-6.4 1.6L12 18l-1.6-6.4L4 10l6.4-1.6Z"/><circle cx="20" cy="8" r="1"/>',
    bag: '<path d="M5 7h14l2 14H3Z"/><path d="M8 7V5a4 4 0 0 1 8 0v2M8 13h8v5H8Z"/>',
    summon: '<circle cx="12" cy="12" r="9"/><path d="m12 3 5.3 16.3L3.4 9.2h17.2L6.7 19.3Z"/><circle cx="12" cy="12" r="2"/>',
    scroll: '<path d="M5 3h13a3 3 0 0 1 3 3v2h-5m-9-5a3 3 0 0 0-3 3v12a3 3 0 0 1-3 3h14a3 3 0 0 0 3-3V6"/><path d="M8 9h6M8 13h6M8 17h4"/>',
    trophy: '<path d="M7 3h10v6a5 5 0 0 1-10 0Z"/><path d="M7 5H3v3a4 4 0 0 0 4 4m10-7h4v3a4 4 0 0 1-4 4M12 14v5m-5 3h10l-2-3H9Z"/>',
    book: '<path d="M12 5v16M12 5C9 3 5 3 2 4v16c4-1 7-1 10 1 3-2 6-2 10-1V4c-3-1-7-1-10 1Z"/><path d="M5 8h4m-4 4h4m6-4h4m-4 4h4"/>',
    banner: '<path d="M5 2v20M5 4h14l-3 5 3 5H5"/><path d="m11 6 .8 2.2L14 9l-2.2.8L11 12l-.8-2.2L8 9l2.2-.8Z"/>',
    scales: '<path d="M12 2v20M4 22h16M3 7h18M5 7l-4 9h8Zm14 0-4 9h8Z"/><circle cx="12" cy="5" r="2"/>',
    settings: '<path d="m10 2-.5 3-2.3 1.3-2.8-1L2 9l2.3 2v2L2 15l2.4 3.7 2.8-1L9.5 19l.5 3h4l.5-3 2.3-1.3 2.8 1L22 15l-2.3-2v-2L22 9l-2.4-3.7-2.8 1L14.5 5 14 2Z"/><circle cx="12" cy="12" r="3"/>',
    chart: '<path d="M3 21h18M5 17V9h3v8Zm6 0V3h3v14Zm6 0v-6h3v6Z"/>',
    menu: '<rect x="3" y="3" width="6" height="6" rx="1"/><rect x="15" y="3" width="6" height="6" rx="1"/><rect x="3" y="15" width="6" height="6" rx="1"/><rect x="15" y="15" width="6" height="6" rx="1"/>',
    pause: '<path d="M7 4v16M17 4v16" stroke-width="3"/>',
    play: '<path d="m7 3 14 9-14 9Z"/>',
    speed: '<path d="m3 5 8 7-8 7Zm10 0 8 7-8 7Z"/>',
    auto: '<path d="M5 5h7a7 7 0 0 1 7 7M19 19h-7a7 7 0 0 1-7-7"/><path d="m3 8 2-3 3 2m13 9-2 3-3-2"/><path d="m10 9 5 3-5 3Z"/>',
    plus: '<path d="M12 4v16M4 12h16"/>',
    close: '<path d="m5 5 14 14M19 5 5 19"/>',
    chevron: '<path d="m9 4 8 8-8 8"/>',
    back: '<path d="m14 4-8 8 8 8M6 12h14"/>',
    home: '<path d="m2 11 10-9 10 9M5 9v12h5v-7h4v7h5V9"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 10v7M12 6v1"/>',
    meteor: '<path d="m19 2-9 9m12-7-9 9m4-10-8 8"/><path d="M7 10a6 6 0 1 0 7 7c.3-2.4-2.8-3.1-3-5-.3 1.3-1.2 2-2.4 2.6.3-1.8-.5-3.3-1.6-4.6Z"/>',
    mail: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="m2 6 10 7L22 6"/>',
    check: '<path d="m4 12 5 5L20 6"/>',
    sound: '<path d="M3 9h4l5-5v16l-5-5H3Z"/><path d="M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>'
  };
  var counter = 0;
  function Icon(name, size) {
    var wrapper = document.createElement("span");
    wrapper.className = "ui-icon";
    wrapper.setAttribute("aria-hidden", "true");
    wrapper.innerHTML = '<svg width="' + (size || 24) + '" height="' + (size || 24) +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round">' +
      (paths[name] || paths.star) + "</svg>";
    return wrapper;
  }
  function SkillArt(theme, symbol) {
    var el = document.createElement("span");
    el.className = "skill-art theme-" + theme;
    el.setAttribute("aria-hidden", "true");
    var id = "skill-light-" + (++counter);
    var colors = { gold: ["#fffbe5", "#e8b96a"], violet: ["#f3c1ff", "#af51cc"],
      fire: ["#ffecb5", "#ff6a25"], crimson: ["#ffdab4", "#d54239"], cyan: ["#d3fdff", "#43c9df"] };
    var c = colors[theme] || colors.gold;
    var central = (paths[symbol] || paths.star);
    el.innerHTML = '<svg viewBox="0 0 120 120" fill="none">' +
      '<defs><radialGradient id="' + id + '"><stop stop-color="' + c[0] + '" stop-opacity=".56"/>' +
      '<stop offset=".46" stop-color="' + c[1] + '" stop-opacity=".22"/><stop offset="1" stop-color="' + c[1] + '" stop-opacity="0"/></radialGradient></defs>' +
      '<circle cx="60" cy="60" r="58" fill="url(#' + id + ')"/>' +
      '<g stroke="' + c[1] + '" opacity=".65"><ellipse cx="60" cy="90" rx="46" ry="13"/>' +
      '<ellipse cx="60" cy="90" rx="36" ry="9"/><circle cx="60" cy="54" r="38" stroke-dasharray="2 5"/>' +
      '<path d="M15 90 60 25l45 65ZM60 12v97M20 54h80" opacity=".4"/></g>' +
      '<g transform="translate(36 29) scale(2)" stroke="' + c[0] + '" stroke-width="1" stroke-linecap="round" stroke-linejoin="round">' + central + "</g>" +
      '<g fill="' + c[0] + '"><path d="m25 28 1.4 4.6L31 34l-4.6 1.4L25 40l-1.4-4.6L19 34l4.6-1.4Z"/>' +
      '<path d="m95 42 1 3 3 1-3 1-1 3-1-3-3-1 3-1Z"/><circle cx="37" cy="17" r="1.6"/>' +
      '<circle cx="82" cy="83" r="1.3"/><circle cx="102" cy="73" r="1.5"/><circle cx="20" cy="76" r="1.1"/></g></svg>';
    return el;
  }
  window.RPGUI = { Icon: Icon, SkillArt: SkillArt };
}());
