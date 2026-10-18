(function () {
  "use strict";
  var U = window.RPGUI;
  function h(tag, attributes) {
    var el = document.createElement(tag);
    Object.keys(attributes || {}).forEach(function (key) {
      var value = attributes[key];
      if (value === undefined || value === null) return;
      if (key === "className") el.className = value;
      else if (key === "style") Object.keys(value).forEach(function (prop) { el.style.setProperty(prop, value[prop]); });
      else if (key.slice(0, 2) === "on") el.addEventListener(key.slice(2).toLowerCase(), value);
      else if (key === "hidden" || key === "disabled") el[key] = !!value;
      else el.setAttribute(key, String(value));
    });
    function append(item) {
      if (item === null || item === undefined || item === false) return;
      if (Array.isArray(item)) item.forEach(append);
      else el.appendChild(item && item.nodeType ? item : document.createTextNode(String(item)));
    }
    Array.prototype.slice.call(arguments, 2).forEach(append);
    return el;
  }
  function Panel(options, children) {
    return h(options.tag || "section", {
      className: "panel " + (options.className || ""),
      id: options.id, "aria-label": options.label
    }, h("span", { className: "panel-corner corner-tl", "aria-hidden": "true" }),
       h("span", { className: "panel-corner corner-br", "aria-hidden": "true" }), children);
  }
  function GlassCard(options, children) {
    return h(options.tag || "div", { className: "glass-card " + (options.className || ""), id: options.id }, children);
  }
  function IconButton(options) {
    var button = h("button", {
      type: "button", id: options.id, className: "icon-button " + (options.className || ""),
      title: options.label, "aria-label": options.label, "aria-pressed": options.pressed,
      "data-action": options.action, onclick: options.onClick
    }, U.Icon(options.icon, options.size || 24));
    if (options.text) button.appendChild(h("span", { className: "icon-button-label" }, options.text));
    return button;
  }
  function ProgressBar(options) {
    var bar = h("div", { className: "progress-bar " + (options.className || ""),
      role: "progressbar", "aria-label": options.label, "aria-valuemin": "0" },
      h("span", { className: "progress-fill" }));
    bar.setValue = function (value, max) {
      max = Number(max) > 0 ? Number(max) : 1;
      value = Math.max(0, Math.min(Number(value) || 0, max));
      bar.setAttribute("aria-valuemax", String(max));
      bar.setAttribute("aria-valuenow", String(value));
      bar.firstElementChild.style.width = (100 * value / max) + "%";
    };
    bar.setValue(options.value, options.max);
    return bar;
  }
  function StatRow(options) {
    return h("div", { className: "stat-row stat-" + options.kind },
      h("span", { className: "stat-label" }, U.Icon(options.icon, 21), options.label),
      h("strong", { className: "stat-value", "data-resource": options.kind }, options.value),
      options.onAdd ? IconButton({ icon: "plus", label: options.label + " 안내", className: "stat-add", onClick: options.onAdd }) : null
    );
  }
  function portraitStyle(character) {
    var r = character.portraitRegion || { x: 0, y: 0, width: 1, height: 1 };
    var width = Math.max(.01, r.width), height = Math.max(.01, r.height);
    return {
      "background-image": 'url("' + character.portrait + '")',
      "background-size": (100 / width) + "% " + (100 / height) + "%",
      "background-position": (r.x / Math.max(.0001, 1 - width) * 100) + "% " +
        (r.y / Math.max(.0001, 1 - height) * 100) + "%"
    };
  }
  function CharacterPortraitCard(character, onSelect) {
    return h("button", { type: "button", className: "party-card element-" + character.element +
      (character.selected ? " is-selected" : ""), "data-character-id": character.id,
      "aria-pressed": character.selected, "aria-label": character.name + ", " + character.role +
      ", 레벨 " + character.level, onclick: function () { onSelect(character.id); } },
      h("span", { className: "portrait-art", style: portraitStyle(character) }),
      h("span", { className: "portrait-role" }, U.Icon(character.roleIcon, 16)),
      h("span", { className: "portrait-level" }, h("small", {}, "Lv."), character.level),
      h("span", { className: "portrait-name" }, character.name),
      h("span", { className: "portrait-bars" },
        ProgressBar({ value: character.hp, max: character.maxHp, label: character.name + " 체력", className: "hp-bar" }),
        ProgressBar({ value: character.energy, max: character.maxEnergy, label: character.name + " 에너지", className: "energy-bar" }))
    );
  }
  function SkillButton(skill, onUse) {
    var button = h("button", { type: "button", className: "skill-button theme-" + skill.theme,
      "data-skill-id": skill.id, "aria-label": skill.name + ". " + skill.description,
      title: skill.description, onclick: function () { onUse(skill.id); } },
      h("span", { className: "skill-image" }, U.SkillArt(skill.theme, skill.icon),
        h("span", { className: "skill-cooldown-shade" }),
        h("span", { className: "skill-cooldown" })),
      h("span", { className: "skill-name" }, skill.name),
      h("span", { className: "skill-status" })
    );
    button.updateCooldown = function (value, duration, available) {
      var cooling = value > 0;
      button.disabled = cooling || available === false;
      button.setAttribute("aria-disabled", String(button.disabled));
      button.classList.toggle("is-cooling", cooling);
      button.querySelector(".skill-cooldown").textContent = cooling ? Math.ceil(value) + "초" : "";
      button.querySelector(".skill-status").textContent = cooling ? "재사용 대기" : (available === false ? "사용 불가" : "사용 가능");
      button.querySelector(".skill-cooldown-shade").style.height = cooling ? (100 * value / Math.max(1, duration)) + "%" : "0%";
    };
    button.updateCooldown(skill.cooldownRemaining, skill.cooldown, skill.available);
    return button;
  }
  function MenuTile(item, onNavigate) {
    return h("button", { type: "button", className: "menu-tile" + (item.highlighted ? " is-featured" : ""),
      "data-menu-id": item.id, "aria-label": item.title + ". " + item.subtitle,
      onclick: function () { onNavigate(item.id); } },
      h("span", { className: "menu-tile-icon" }, U.Icon(item.icon, 37)),
      h("span", { className: "menu-tile-title" }, item.title),
      h("span", { className: "menu-tile-subtitle" }, item.subtitle),
      item.badge ? h("span", { className: "notification-badge", "aria-label": item.badge + "개의 알림" }, item.badge) : null
    );
  }
  function ModalOverlay(options, content) {
    return h("div", { className: "modal-overlay " + (options.className || ""), id: options.id, hidden: true },
      h("button", { type: "button", className: "modal-shade", tabindex: "-1",
        "aria-label": options.closeLabel || "닫기", onclick: options.onClose }),
      h("section", { className: "modal-panel " + (options.panelClass || ""), role: "dialog",
        "aria-modal": "true", "aria-labelledby": options.titleId, tabindex: "-1" }, content)
    );
  }
  Object.assign(U, { h: h, Panel: Panel, GlassCard: GlassCard, IconButton: IconButton,
    StatRow: StatRow, ProgressBar: ProgressBar, CharacterPortraitCard: CharacterPortraitCard,
    SkillButton: SkillButton, MenuTile: MenuTile, ModalOverlay: ModalOverlay });
}());
