/* ============================================================================
   DDS OWNER / GUEST GATE — shared by the arcade door and every game page.
   Owner: the owner link (arcade/inside.html?owner=<token>) sets localStorage
   dds_owner=1 on this origin. Guest: a guest-pass link sets dds_guest_until
   (epoch ms, 24h from first open). Any page loading this script skips every
   pay surface for either: cart bar and pass panel hidden, and the arcade
   pass stamp kept in place so any pass check passes (owner: far future;
   guest: only until the guest expiry — never extended).
   Regular visitors have neither flag, so nothing changes for them.
   ============================================================================ */
(function () {
  try {
    var owner = localStorage.getItem("dds_owner") === "1" ||
                localStorage.getItem("hcArcadeOwner") === "1";
    var guntil = parseInt(localStorage.getItem("dds_guest_until") || "0", 10) || 0;
    var guest = guntil > Date.now();
    if (!owner && !guest) return;
    if (owner) {
      localStorage.setItem("dds_owner", "1");
      localStorage.setItem("hcArcadeOwner", "1");
      localStorage.setItem("hcArcadePassUntil", String(Date.now() + 315360000000));
      document.documentElement.classList.add("dds-owner");
    } else {
      var cur = parseInt(localStorage.getItem("hcArcadePassUntil") || "0", 10) || 0;
      if (cur < guntil) localStorage.setItem("hcArcadePassUntil", String(guntil));
      document.documentElement.classList.add("dds-guest");
    }
    var s = document.createElement("style");
    s.textContent = "#dds-cart-bar,#passPanel{display:none!important}";
    (document.head || document.documentElement).appendChild(s);
  } catch (e) {}
})();
