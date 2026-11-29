/* try new (scroll film, Rohan & Kavya) - what wedding-link.js changes. Copied into the site as
   wedding-link.config.js. Countdown and calendar times are in data-target / data-start / data-end / datetime,
   which wedding-link.js moves by itself; RSVP and share words come from the site-data block (also changed). */
window.WL_CONFIG = {
  wedding: '2027-01-24',          // the wedding; Haldi + Mehendi two days before, Sangeet the day before
  groom: ['Rohan'],
  bride: ['Kavya'],
  title: '{groom} & {bride} · Wedding Invitation',
  rules: [
    { find: 'R', to: '{g}', exact: true, sel: '.loader-mark, .topbar-mark' },
    { find: 'K', to: '{b}', exact: true, sel: '.loader-mark, .topbar-mark' },
    ['#RohanWedsKavya', '#{groomTag}Weds{brideTag}'],
    { find: '22 — 24 January 2027', to: '{-2:D} — {D} {Month} {YYYY}',
      cross: '{-2:D} {-2:Month} — {D} {Month} {YYYY}' },
    { find: '22–24 January 2027', to: '{-2:D}–{D} {Month} {YYYY}',
      cross: '{-2:D} {-2:Month} – {D} {Month} {YYYY}' },
    ['Friday, 22 January 2027', '{-2:Day}, {-2:D} {-2:Month} {-2:YYYY}'],
    ['Saturday, 23 January 2027', '{-1:Day}, {-1:D} {-1:Month} {-1:YYYY}'],
    ['Sunday, 24 January 2027', '{Day}, {D} {Month} {YYYY}'],
    ['Friday, 22 January', '{-2:Day}, {-2:D} {-2:Month}'],
    ['Saturday, 23 January', '{-1:Day}, {-1:D} {-1:Month}'],
    ['Sunday, 24 January', '{Day}, {D} {Month}'],
    ['24 · 01 · 2027', '{DD} · {MM} · {YYYY}'],
    ['31 December 2026', '{-24:D} {-24:Month} {-24:YYYY}'],
    { find: 'from 21 to 25 January', to: 'from {-3:D} to {1:D} {1:Month}',
      cross: 'from {-3:D} {-3:Month} to {1:D} {1:Month}' }
  ]
};
