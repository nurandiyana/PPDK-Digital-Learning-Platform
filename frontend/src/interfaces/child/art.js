/*
 * PPDK child artwork (Member 2). Original flat illustrations drawn in code, so there are
 * no emoji, no downloaded images and nothing to credit. Used by the child page and by the
 * sticker pop-up on Member 3's activity page.
 *   PPDKArt.cat('literacy')    icon for a category card (white shapes, sits on a coloured circle)
 *   PPDKArt.friend('literacy') animal sticker for that category
 */
(function (root) {
  'use strict';
  var INK = '#0b2545';
  function svg(vb, body, label) {
    return '<svg viewBox="' + vb + '" aria-hidden="true" focusable="false">' + body + '</svg>';
  }

  var CAT = {
    literacy:
      '<path d="M8 18C16 14 26 14 32 20c6-6 16-6 24-2v30c-8-4-18-4-24 2-6-6-16-6-24-2z" fill="#fff"/>' +
      '<path d="M32 20v30" stroke="' + INK + '" stroke-opacity=".25" stroke-width="2"/>' +
      '<path d="M14 25c5-2 10-1 13 2M14 32c5-2 10-1 13 2M37 27c3-3 8-4 13-2M37 34c3-3 8-4 13-2" stroke="' + INK + '" stroke-opacity=".3" stroke-width="2" fill="none" stroke-linecap="round"/>',
    numeracy:
      '<rect x="7" y="10" width="23" height="23" rx="6" fill="#fff"/><rect x="34" y="10" width="23" height="23" rx="6" fill="#fff"/>' +
      '<rect x="20" y="37" width="23" height="19" rx="6" fill="#fff" opacity=".92"/>' +
      '<g font-family="Fredoka,Nunito,sans-serif" font-weight="700" font-size="20" fill="' + INK + '" fill-opacity=".6" text-anchor="middle">' +
      '<text x="18.5" y="28">1</text><text x="45.5" y="28">2</text><text x="31.5" y="52">3</text></g>',
    cognitive:
      '<path d="M12 20h14a5 5 0 1 1 10 0h14v12a5 5 0 1 1 0 10v10H36a5 5 0 1 0-10 0H12V42a5 5 0 1 0 0-10z" fill="#fff"/>' +
      '<path d="M24 36l5 5 10-11" stroke="' + INK + '" stroke-opacity=".3" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    communication:
      '<path d="M10 12h44a4 4 0 0 1 4 4v24a4 4 0 0 1-4 4H30L18 54V44h-8a4 4 0 0 1-4-4V16a4 4 0 0 1 4-4z" fill="#fff"/>' +
      '<g fill="' + INK + '" fill-opacity=".35"><circle cx="20" cy="28" r="3.4"/><circle cx="32" cy="28" r="3.4"/><circle cx="44" cy="28" r="3.4"/></g>',
    'daily-living':
      '<g transform="rotate(-40 32 32)"><rect x="4" y="28" width="38" height="9" rx="4.5" fill="#fff"/><rect x="38" y="23" width="21" height="19" rx="5" fill="#fff"/>' +
      '<g fill="#fff"><rect x="41" y="14" width="3.6" height="10" rx="1.8"/><rect x="46" y="14" width="3.6" height="10" rx="1.8"/><rect x="51" y="14" width="3.6" height="10" rx="1.8"/></g></g>' +
      '<path d="M14 12l1.6 4 4 1.6-4 1.6L14 23l-1.6-3.8-4-1.6 4-1.6z" fill="#fff"/><circle cx="52" cy="52" r="3" fill="#fff" opacity=".8"/>',
    social:
      '<circle cx="21" cy="27" r="8" fill="#fff"/><path d="M7 54c0-11 6-16 14-16s14 5 14 16z" fill="#fff"/>' +
      '<circle cx="43" cy="29" r="7" fill="#fff" opacity=".88"/><path d="M30 54c0-10 5-14 13-14s13 4 13 14z" fill="#fff" opacity=".88"/>' +
      '<path d="M32 19C23 13 26 6 30 6c1.4 0 2 1 2 2 0-1 .6-2 2-2 4 0 7 7-2 13z" fill="#ffd166"/>'
  };

  // Animal stickers, 120 x 120
  var FRIEND = {
    literacy: // dolphin
      '<g transform="translate(-5 2)"><path d="M104 44c6-6 12-8 14-6-2 8-2 12 2 18-8-1-12 0-14 4z" fill="#2f86d1"/>' +
      '<path d="M18 68C18 40 46 28 74 34c16 4 24 12 32 10 2 18-10 38-30 44-20 6-38 2-48-8-7-6-10-8-10-12z" fill="#43a5ee"/>' +
      '<path d="M10 66c4-6 12-6 18-2l-2 12c-8 2-14 0-16-10z" fill="#43a5ee"/>' +
      '<path d="M26 78c18 12 44 10 62-2-8 14-26 22-44 20-10-2-16-8-18-18z" fill="#d6edff"/>' +
      '<path d="M64 34c2-12 10-16 16-18-2 8 0 14 4 20z" fill="#2f86d1"/><path d="M58 70c6 8 14 12 22 12-4 6-14 6-22 0z" fill="#2f86d1"/>' +
      '<circle cx="38" cy="58" r="5" fill="#12274a"/><circle cx="39.8" cy="56.2" r="1.7" fill="#fff"/>' +
      '<path d="M12 72q8 5 15 0" stroke="#12274a" stroke-width="2.6" fill="none" stroke-linecap="round"/><circle cx="46" cy="70" r="5" fill="#ff8fa3" opacity=".55"/></g>',
    numeracy: // fish
      '<path d="M86 60l26-22v44z" fill="#f2790f"/>' +
      '<path d="M44 36c8-14 22-14 28 0z" fill="#f2790f"/><path d="M50 84c6 12 18 12 24 0z" fill="#f2790f"/>' +
      '<ellipse cx="58" cy="60" rx="34" ry="27" fill="#ffa63d"/>' +
      '<path d="M60 36c8 14 8 36 0 48M74 40c6 12 6 28 0 40" stroke="#fff" stroke-opacity=".55" stroke-width="6" fill="none" stroke-linecap="round"/>' +
      '<path d="M32 66c8 10 24 12 36 4-6 12-26 14-36 4z" fill="#ffe0b3"/>' +
      '<circle cx="40" cy="54" r="8" fill="#fff"/><circle cx="38.5" cy="54" r="4.2" fill="#12274a"/><circle cx="37" cy="52.2" r="1.5" fill="#fff"/>' +
      '<path d="M28 68q5 4 10 1" stroke="#12274a" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
      '<g fill="none" stroke="#9fdcf0" stroke-width="2.4"><circle cx="16" cy="38" r="5"/><circle cx="24" cy="24" r="3"/></g>',
    cognitive: // turtle
      '<path d="M18 80l-10 6 12 2z" fill="#6bc17e"/>' +
      '<ellipse cx="34" cy="94" rx="11" ry="8" fill="#6bc17e"/><ellipse cx="86" cy="94" rx="11" ry="8" fill="#6bc17e"/>' +
      '<ellipse cx="104" cy="64" rx="14" ry="12" fill="#6bc17e"/>' +
      '<path d="M18 80c0-30 18-44 42-44s42 14 42 44z" fill="#2f9e63"/>' +
      '<path d="M60 36v44M38 50l22 12 22-12M30 80l30-18 30 18" stroke="#1f7a4a" stroke-width="3" fill="none" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<path d="M14 80h92c0 9-8 14-18 14H32c-10 0-18-5-18-14z" fill="#f4dc94"/>' +
      '<circle cx="108" cy="60" r="3.6" fill="#12274a"/><circle cx="109.2" cy="58.8" r="1.2" fill="#fff"/><path d="M104 69q5 3 9 0" stroke="#12274a" stroke-width="2.2" fill="none" stroke-linecap="round"/>',
    communication: // octopus
      '<path d="M26 62c-4 20-14 26-8 36 6 8 14 0 18-12 2 12 6 22 14 20 6-2 4-12 4-22 4 10 8 22 16 20 8-2 4-12 2-20 6 8 14 20 22 14 6-6-4-14-10-34z" fill="#9b6bdc"/>' +
      '<ellipse cx="60" cy="46" rx="35" ry="33" fill="#b184ee"/>' +
      '<g fill="#8553cc" opacity=".55"><circle cx="38" cy="28" r="4"/><circle cx="50" cy="20" r="3"/><circle cx="84" cy="30" r="3.4"/></g>' +
      '<circle cx="46" cy="50" r="9" fill="#fff"/><circle cx="74" cy="50" r="9" fill="#fff"/>' +
      '<circle cx="47.5" cy="51" r="4.6" fill="#12274a"/><circle cx="72.5" cy="51" r="4.6" fill="#12274a"/><circle cx="49" cy="49" r="1.6" fill="#fff"/><circle cx="74" cy="49" r="1.6" fill="#fff"/>' +
      '<path d="M52 66q8 6 16 0" stroke="#12274a" stroke-width="2.6" fill="none" stroke-linecap="round"/><circle cx="34" cy="62" r="5" fill="#ff8fa3" opacity=".55"/><circle cx="86" cy="62" r="5" fill="#ff8fa3" opacity=".55"/>',
    'daily-living': // whale
      '<path d="M96 62c8-6 12-16 10-26 10 4 14 14 10 24-2 6-10 10-16 14z" fill="#3d71c4"/>' +
      '<path d="M12 72c0-26 24-36 50-34 24 2 40 16 40 34 0 16-18 22-40 22-26 0-50-2-50-22z" fill="#5b93e6"/>' +
      '<path d="M16 78c20 14 66 14 84-2-4 14-20 20-40 20-22 0-38-6-44-18z" fill="#dbe9ff"/>' +
      '<path d="M52 36c-2-10-8-16-14-20M52 36c4-10 10-14 16-18" stroke="#8fd3f4" stroke-width="4.4" fill="none" stroke-linecap="round"/><circle cx="36" cy="12" r="3" fill="#8fd3f4"/><circle cx="70" cy="14" r="3" fill="#8fd3f4"/>' +
      '<circle cx="34" cy="64" r="4.6" fill="#12274a"/><circle cx="35.6" cy="62.4" r="1.6" fill="#fff"/>' +
      '<path d="M18 74q9 6 18 0" stroke="#12274a" stroke-width="2.6" fill="none" stroke-linecap="round"/><circle cx="46" cy="74" r="5" fill="#ff8fa3" opacity=".5"/>',
    social: // crab
      '<path d="M30 76L12 88M34 86L22 102M44 92L38 108M90 76l18 12M86 86l12 16M76 92l6 16" stroke="#c93f30" stroke-width="5.4" fill="none" stroke-linecap="round"/>' +
      '<path d="M32 60C14 58 8 40 20 30c2 8 8 10 12 8 2 10-2 18 0 22z" fill="#ef5b4a"/><path d="M88 60c18-2 24-20 12-30-2 8-8 10-12 8-2 10 2 18 0 22z" fill="#ef5b4a"/>' +
      '<ellipse cx="60" cy="72" rx="36" ry="26" fill="#f4695a"/>' +
      '<path d="M48 52L46 40M72 52l2-12" stroke="#c93f30" stroke-width="4" stroke-linecap="round"/>' +
      '<circle cx="46" cy="36" r="8" fill="#fff" stroke="#d3d9e6" stroke-width="1.5"/><circle cx="74" cy="36" r="8" fill="#fff" stroke="#d3d9e6" stroke-width="1.5"/><circle cx="47" cy="37" r="4" fill="#12274a"/><circle cx="73" cy="37" r="4" fill="#12274a"/>' +
      '<path d="M50 76q10 8 20 0" stroke="#12274a" stroke-width="2.8" fill="none" stroke-linecap="round"/><circle cx="36" cy="74" r="5" fill="#ffb3a8" opacity=".7"/><circle cx="84" cy="74" r="5" fill="#ffb3a8" opacity=".7"/>'
  };

  root.PPDKArt = {
    cat: function (id) { return CAT[id] ? svg('0 0 64 64', CAT[id]) : ''; },
    friend: function (id) { return FRIEND[id] ? svg('0 0 120 120', FRIEND[id]) : ''; },
    ids: Object.keys(FRIEND)
  };
})(window);