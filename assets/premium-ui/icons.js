/* Additive namespace: does not replace the host's icons or FantasyUI. */
(function(g){'use strict';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={
 dawn:'M4 17h16M6 14a6 6 0 0 1 12 0M12 2v3M3 7l2 2m14-2-2 2M8 21h8',
 battle:'m5 3 14 14-2 2L3 5V3h2Zm10 0h6v6l-4 4M3 21l6-6m5 3 4-4M3 17l4 4',
 companions:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM5 21v-2a7 7 0 0 1 14 0v2M4 6a3 3 0 0 0 0 6m-3 7v-1a5 5 0 0 1 3-5',
 inventory:'m8 3-5 4 3 5 2-1v10h8V11l2 1 3-5-5-4a4 4 0 0 1-8 0Z',
 missions:'M8 4H5v17h14V4h-3M8 2h8v5H8V2Zm0 10 2 2 5-4m-7 8h7',
 summon:'m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7Z',
 workshop:'m14 3-2 6 3 3 6-2a7 7 0 0 1-9 8l-5 4-4-4 5-5a7 7 0 0 1 6-10Z',
 fusion:'m7 3 5 3v6l-5 3-5-3V6l5-3Zm10 6 5 3v6l-5 3-5-3v-6l5-3Z',
 classes:'M5 3h14v18H5V3Zm3 4h8m-8 4h8m-8 4h5',
 saints:'M12 2 4 6v6c0 5 8 10 8 10s8-5 8-10V6l-8-4Zm0 5v9m-4-5h8',
 farming:'M4 8h16v13H4V8Zm-1-5h18v5H3V3Zm9 0v18m-5-7h10',
 maps:'m3 5 6-3 6 3 6-3v17l-6 3-6-3-6 3V5Zm6-3v17m6-14v17',
 settings:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm-2-6h4l1 3 3 2 3 1v4l-3 2-1 3v3h-4l-2-2-3-1H4l-1-4 2-2 1-3V4l4-2Z',
 log:'M5 3h14v18H5V3Zm4 5h6m-6 4h6m-6 4h4',
 gold:'M12 3c5 0 9 2 9 5s-4 5-9 5-9-2-9-5 4-5 9-5Zm-9 5v8c0 3 4 5 9 5s9-2 9-5V8m-9-1v10',
 essence:'m12 2 7 10-7 10-7-10 7-10Zm0 0v20m-7-10h14',
 back:'m14 5-7 7 7 7M7 12h14', close:'m6 6 12 12M6 18 18 6', menu:'M4 6h16M4 12h16M4 18h16',
 chevron:'m9 5 7 7-7 7', check:'m4 12 5 5L20 6', search:'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm5 12 6 6',
 lock:'M7 11V7a5 5 0 0 1 10 0v4M5 11h14v11H5V11Zm7 4v3', pause:'M7 4v16M17 4v16', play:'m7 3 14 9-14 9V3Z',
 arrow:'M12 20V4m-7 7 7-7 7 7', shield:'m12 2 8 4v7c0 5-8 9-8 9s-8-4-8-9V6l8-4Z',
 spark:'m12 3 2 7 7 2-7 2-2 7-2-7-7-2 7-2 2-7Z', bag:'M4 7h16l1 14H3L4 7Zm4 0V5a4 4 0 0 1 8 0v2',
 info:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 8v7m0-11v1',
 helmet:'M4 15v-4a8 8 0 0 1 16 0v4l-5 6H9l-5-6Zm2-4h12m-6 0v10',
 boots:'M6 3h8v10l6 3v5H4v-8L6 3Z', ring:'M12 8a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM8 2h8l2 3-6 5-6-5 2-3Z',
 cape:'m8 3-5 17 9-3 9 3-5-17-4 4-4-4Z', belt:'M3 8h18v8H3V8Zm6-2h6v12H9V6Z',
 gloves:'M7 12V5a2 2 0 0 1 4 0v5-7a2 2 0 0 1 4 0v8-5a2 2 0 0 1 4 0v10l-5 5H8L3 14a2 2 0 0 1 3-3l1 1Z',
 charm:'M8 3h8l-1 6 5 7-8 6-8-6 5-7-1-6Zm1 6h6',
 staff:'m5 22 9-15m-1-5 6 3-3 6-6-3 3-6Zm4 4h.1',
 empty:'M4 7h16v14H4V7Zm4-4h8v4M8 13h8', refresh:'M20 8a8 8 0 1 0 0 8m0-13v5h-5'
};
g.PremiumIcons={paths,svg(name,cls=''){const d=Object.hasOwn(paths,name)?paths[name]:paths.spark;return `<svg class="ui-icon ${esc(cls)}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${esc(d)}"/></svg>`;}};
})(window);
