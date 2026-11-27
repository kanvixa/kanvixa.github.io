/* Showcase page for the Vanilla UI Kit. Everything on screen is built with kit.js.
   The sample data sits in DATA; the page layout lives in index.html. */
(function () {
  'use strict';

  var DATA = {
    stats: [
      { label: 'Active projects', value: '128', delta: '12%', note: 'vs. last month', trend: 'up', spark: [82, 88, 85, 96, 101, 99, 112, 118, 121, 128] },
      { label: 'Tasks completed', value: '2,431', delta: '8.4%', note: 'vs. last month', trend: 'up', spark: [190, 204, 198, 221, 230, 226, 241, 238, 252, 260] },
      { label: 'Satisfaction score', value: '4.6', delta: '0.1', note: 'vs. last month', trend: 'down', spark: [4.8, 4.8, 4.7, 4.8, 4.7, 4.7, 4.6, 4.7, 4.6, 4.6] },
      { label: 'Team capacity', value: '76%', delta: '4 pts', note: 'vs. last month', trend: 'up', spark: [61, 64, 63, 68, 70, 69, 72, 74, 73, 76] }
    ],
    weekly: [
      { label: 'W1', value: 42 }, { label: 'W2', value: 55 }, { label: 'W3', value: 48 }, { label: 'W4', value: 63 },
      { label: 'W5', value: 71 }, { label: 'W6', value: 58 }, { label: 'W7', value: 84 }, { label: 'W8', value: 77 }
    ],
    trends: [
      { label: 'Sign-ups', value: '1,204', values: [12, 14, 13, 17, 16, 19, 22, 21, 25] },
      { label: 'Response time', value: '1.8 h', values: [3.1, 2.9, 2.8, 2.4, 2.5, 2.1, 2.0, 1.9, 1.8] },
      { label: 'Open tickets', value: '37', values: [52, 49, 50, 44, 46, 41, 39, 40, 37] }
    ],
    people: ['Avery Lin', 'Jordan Blake', 'Sam Okafor', 'Maya Brooks', 'Noah Petrov', 'Lena Fischer', 'Iris Novak', 'Theo Marsh'],
    statuses: [{ value: 'all', label: 'All' }, { value: 'Active', label: 'Active' }, { value: 'Paused', label: 'Paused' }, { value: 'Done', label: 'Done' }],
    tags: [{ value: 'design', label: 'Design' }, { value: 'backend', label: 'Backend' }, { value: 'mobile', label: 'Mobile' }, { value: 'research', label: 'Research' }],
    projects: [
      { name: 'Atlas migration', owner: 'Avery Lin', status: 'Active', tasks: 48, budget: 32000 },
      { name: 'Billing redesign', owner: 'Jordan Blake', status: 'Active', tasks: 31, budget: 18500 },
      { name: 'Customer portal', owner: 'Sam Okafor', status: 'Paused', tasks: 64, budget: 54000 },
      { name: 'Data warehouse', owner: 'Maya Brooks', status: 'Active', tasks: 22, budget: 41000 },
      { name: 'Onboarding flow', owner: 'Noah Petrov', status: 'Done', tasks: 17, budget: 9500 },
      { name: 'Mobile release', owner: 'Lena Fischer', status: 'Active', tasks: 53, budget: 27000 },
      { name: 'Search rewrite', owner: 'Iris Novak', status: 'Paused', tasks: 12, budget: 15000 },
      { name: 'Partner API', owner: 'Theo Marsh', status: 'Done', tasks: 39, budget: 22500 },
      { name: 'Design tokens', owner: 'Avery Lin', status: 'Done', tasks: 9, budget: 6000 },
      { name: 'Audit log', owner: 'Sam Okafor', status: 'Active', tasks: 26, budget: 12000 }
    ],
    timeline: [
      { title: 'Release 4.2 was published', time: '09:40', text: 'All checks passed on the first run.', tone: 'success' },
      { title: 'Review was requested', time: '08:15', text: 'Two reviewers were assigned to the change.', tone: 'info' },
      { title: 'Build took longer than usual', time: 'Yesterday', text: 'The cache was rebuilt from scratch.', tone: 'warning' },
      { title: 'Branch was created', time: 'Monday' }
    ],
    roles: [{ value: 'member', label: 'Member' }, { value: 'manager', label: 'Manager' }, { value: 'admin', label: 'Administrator' }]
  };
  var STATUS_TONE = { Active: 'success', Paused: 'warning', Done: 'neutral' };

  // Storefront translation hook (see ../i18n.js). Without it the showcase stays in English.
  var pt = window.KX_LANG === 'pt';
  var T = window.kxT || function (s) { return s; };
  if (pt) {   // translated at the source, so search and sorting work on the text the visitor sees
    DATA.projects.forEach(function (p) { p.name = T(p.name); });
    DATA.weekly.forEach(function (d) { d.label = d.label.replace('W', 'S'); });
  }
  var LOADING_MS = 1800;   // how long the "Run export" button stays in its loading state

  var h = ui.h;
  var main = document.getElementById('vk-main');
  var grid = document.getElementById('vk-grid');
  var nav = document.getElementById('vk-nav-list');
  var reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function money(n) { return pt ? 'US$ ' + n.toLocaleString('pt-BR') : '$' + n.toLocaleString('en-US'); }
  function row() { return h('div', { class: 'vk-row' }, Array.prototype.slice.call(arguments)); }
  function stack() { return h('div', { class: 'vk-stack' }, Array.prototype.slice.call(arguments)); }
  function note(text) { return h('p', { class: 'vk-note', role: 'status' }, text); }

  var SECTIONS = [
    { id: 'button', title: 'Button', call: 'ui.button()', span: 3, build: function () {
      var run = ui.button({ label: 'Run export', variant: 'primary', onClick: function () {
        run.setLoading(true);
        setTimeout(function () { run.setLoading(false); ui.toast({ message: 'The export finished.', tone: 'success' }); }, LOADING_MS);
      } });
      return [row(run,
        ui.button({ label: 'Secondary' }),
        ui.button({ label: 'Ghost', variant: 'ghost' }),
        ui.button({ label: 'Delete', variant: 'danger' })),
      row(ui.button({ label: 'Saving', loading: true }),
        ui.button({ label: 'Small', size: 'sm' }),
        ui.button({ label: 'Disabled', disabled: true }))];
    } },

    { id: 'badge', title: 'Badge', call: 'ui.badge()', span: 3, build: function () {
      return [row(
        ui.badge({ label: 'Draft' }), ui.badge({ label: 'New', tone: 'accent' }), ui.badge({ label: 'Active', tone: 'success' }),
        ui.badge({ label: 'Pending', tone: 'warning' }), ui.badge({ label: 'Failed', tone: 'danger' }), ui.badge({ label: 'In review', tone: 'info' })),
      row(ui.badge({ label: 'Version 2.4', dot: false }), ui.badge({ label: '12 open', tone: 'info', dot: false }))];
    } },

    { id: 'stat', title: 'Stat', call: 'ui.stat()', span: 6, build: function () {
      return [h('div', { class: 'vk-stats' }, DATA.stats.map(ui.stat))];
    } },

    { id: 'bar-chart', title: 'Bar chart', call: 'ui.barChart()', span: 3, build: function () {
      return [ui.barChart({ label: T('Tasks completed per week'), data: DATA.weekly }), h('p', { class: 'vk-note' }, 'Tasks completed per week. The highest week is highlighted.')];
    } },

    { id: 'alert', title: 'Alert', call: 'ui.alert()', span: 3, build: function () {
      return [stack(
        ui.alert({ tone: 'info', title: 'Maintenance is scheduled.', text: 'The service will be read-only on Sunday from 02:00 to 03:00.' }),
        ui.alert({ tone: 'success', title: 'The changes were saved.', text: 'Everyone on the team can see them now.' }),
        ui.alert({ tone: 'warning', title: 'The trial ends in three days.', text: 'Choose a plan to keep your projects.', dismissible: true }))];
    } },

    { id: 'progress', title: 'Progress', call: 'ui.progress()', span: 2, build: function () {
      var setup = ui.progress({ label: 'Workspace setup', value: 30 });
      var value = 30;
      return [stack(ui.progress({ label: 'Storage used', value: 64 }), setup,
        row(ui.button({ label: 'Add 10%', size: 'sm', onClick: function () { value = value >= 100 ? 0 : value + 10; setup.setValue(value); } })))];
    } },

    { id: 'sparkline', title: 'Sparkline', call: 'ui.sparkline()', span: 2, build: function () {
      return [h('ul', { class: 'vk-list' }, DATA.trends.map(function (t) {
        return h('li', { class: 'vk-trend' }, h('span', null, t.label), ui.sparkline({ values: t.values, label: pt ? 'Tendência: ' + T(t.label) : t.label + ' trend' }), h('strong', null, t.value));
      }))];
    } },

    { id: 'skeleton', title: 'Skeleton', call: 'ui.skeleton()', span: 2, build: function () {
      var slot = h('div', { class: 'vk-swap' }, ui.skeleton({ lines: 3, avatar: true }));
      var loaded = false;
      var toggle = ui.button({ label: 'Show content', size: 'sm', onClick: function () {
        loaded = !loaded;
        slot.replaceChildren(loaded ? h('p', { class: 'vk-text' }, 'The content replaced the placeholder without moving the layout.') : ui.skeleton({ lines: 3, avatar: true }));
        toggle.querySelector('.ui-btn__label').textContent = loaded ? 'Show placeholder' : 'Show content';
      } });
      return [stack(slot, row(toggle))];
    } },

    { id: 'card', title: 'Card', call: 'ui.card()', span: 2, build: function () {
      return [ui.card({ title: 'Quarterly review', subtitle: 'Due on Friday', body: h('p', { class: 'vk-text' }, 'Collect the figures of each team and attach them to the review.'),
        footer: [ui.button({ label: 'Dismiss', variant: 'ghost', size: 'sm' }), ui.button({ label: 'Open', variant: 'primary', size: 'sm' })] })];
    } },

    { id: 'empty', title: 'Empty state', call: 'ui.empty()', span: 2, build: function () {
      return [ui.empty({ title: 'There are no reports yet.', text: 'Reports appear here after the first week of activity.',
        action: ui.button({ label: 'Create a report', size: 'sm', onClick: function () { ui.toast('This demo does not create reports.'); } }) })];
    } },

    { id: 'timeline', title: 'Timeline', call: 'ui.timeline()', span: 2, build: function () {
      return [h('div', { class: 'vk-scroll' }, ui.timeline({ items: DATA.timeline }))];
    } },

    { id: 'search', title: 'Search field', call: 'ui.search()', span: 3, build: function () {
      var list = h('ul', { class: 'vk-list vk-scroll' });
      var status = note('');
      function paint(query) {
        var q = query.trim().toLowerCase();
        var found = DATA.people.filter(function (name) { return name.toLowerCase().indexOf(q) >= 0; });
        list.replaceChildren.apply(list, found.map(function (name) { return h('li', { class: 'vk-person' }, name); }));
        status.textContent = !found.length ? 'No person matches this search.' :
          pt ? 'Exibindo ' + found.length + ' de ' + DATA.people.length + ' pessoas.' : 'Showing ' + found.length + ' of ' + DATA.people.length + ' people.';
      }
      paint('');
      return [stack(ui.search({ label: 'Search people', placeholder: 'Search people', onInput: paint }), status, list)];
    } },

    { id: 'chips', title: 'Filter chips', call: 'ui.chips()', span: 3, build: function () {
      var status = note('Status: All. No tags are selected.');
      var state = { status: 'all', tags: [] };
      function paint() {
        status.textContent = 'Status: ' + T(state.status === 'all' ? 'All' : state.status) + '. ' +
          (state.tags.length ? 'Tags: ' + state.tags.map(T).join(', ') + '.' : pt ? 'Nenhuma tag selecionada.' : 'No tags are selected.');
      }
      return [stack(
        h('div', { class: 'vk-label' }, 'One choice'),
        ui.chips({ label: 'Status', options: DATA.statuses, value: 'all', onChange: function (v) { state.status = v; paint(); } }),
        h('div', { class: 'vk-label' }, 'Several choices'),
        ui.chips({ label: 'Tags', options: DATA.tags, multiple: true, onChange: function (v) { state.tags = v; paint(); } }),
        status)];
    } },

    { id: 'tabs', title: 'Tabs', call: 'ui.tabs()', span: 3, build: function () {
      return [ui.tabs({ label: 'Project sections', tabs: [
        { id: 'summary', label: 'Summary', content: h('p', { class: 'vk-text' }, 'The project is on schedule. Three milestones were delivered and two remain.') },
        { id: 'activity', label: 'Activity', content: ui.timeline({ items: DATA.timeline.slice(0, 2) }) },
        { id: 'members', label: 'Members', content: h('p', { class: 'vk-text' }, DATA.people.slice(0, 4).join(', ') + (pt ? ' trabalham neste projeto.' : ' work on this project.')) }
      ] })];
    } },

    { id: 'form', title: 'Form fields', call: 'ui.form()', span: 3, build: function () {
      var form = ui.form({ label: 'Invite a teammate', submitLabel: 'Send invitation', fields: [
        { name: 'name', label: 'Full name', required: true, autocomplete: 'name' },
        { name: 'email', label: 'Work email', type: 'email', required: true, hint: 'The invitation is sent to this address.', autocomplete: 'email' },
        { name: 'seats', label: 'Seats', type: 'number', value: '1', validate: function (v) { return v && (v < 1 || v > 50) ? 'Enter a number between 1 and 50.' : ''; } },
        { name: 'role', label: 'Role', type: 'select', options: DATA.roles }
      ], onSubmit: function (values) {
        ui.toast({ message: pt ? 'Convite para ' + values.name + ' preparado. Esta demonstração não envia nada.' : 'An invitation for ' + values.name + ' was prepared. This demo sends nothing.', tone: 'success' });
        form.clear();
      } });
      return [form];
    } },

    { id: 'table', title: 'Table', call: 'ui.table()', span: 6, build: function () {
      var state = { query: '', status: 'all' };
      var table = ui.table({ caption: 'Projects', maxHeight: 300, rows: DATA.projects, columns: [
        { key: 'name', label: 'Project' },
        { key: 'owner', label: 'Owner' },
        { key: 'status', label: 'Status', render: function (r) { return ui.badge({ label: r.status, tone: STATUS_TONE[r.status] }); } },
        { key: 'tasks', label: 'Open tasks', numeric: true },
        { key: 'budget', label: 'Budget', numeric: true, render: function (r) { return money(r.budget); } }
      ] });
      var status = note('');
      function paint() {
        var q = state.query.trim().toLowerCase();
        var rows = DATA.projects.filter(function (p) {
          return (state.status === 'all' || p.status === state.status) && (p.name + ' ' + p.owner).toLowerCase().indexOf(q) >= 0;
        });
        table.setRows(rows);
        status.textContent = pt ? 'Exibindo ' + rows.length + ' de ' + DATA.projects.length + ' projetos. Selecione o título de uma coluna para ordenar.' :
          'Showing ' + rows.length + ' of ' + DATA.projects.length + ' projects. Select a column heading to sort.';
      }
      paint();
      return [h('div', { class: 'vk-toolbar' },
        ui.search({ label: 'Search projects', placeholder: 'Search projects or owners', onInput: function (v) { state.query = v; paint(); } }),
        ui.chips({ label: 'Project status', options: DATA.statuses, value: 'all', onChange: function (v) { state.status = v; paint(); } })),
      table, status];
    } },

    { id: 'toast', title: 'Toast', call: 'ui.toast()', span: 2, build: function () {
      return [row(
        ui.button({ label: 'Notice', size: 'sm', onClick: function () { ui.toast('The link was copied.'); } }),
        ui.button({ label: 'Success', size: 'sm', onClick: function () { ui.toast({ message: 'The project was archived.', tone: 'success' }); } }),
        ui.button({ label: 'Error', size: 'sm', onClick: function () { ui.toast({ message: 'The file could not be uploaded. Try again.', tone: 'danger', duration: 0 }); } })),
      h('p', { class: 'vk-note' }, 'Errors stay until they are dismissed.')];
    } },

    { id: 'modal', title: 'Modal', call: 'ui.modal()', span: 2, build: function () {
      function confirmDialog() {
        var second = ui.modal({ title: 'Archive the project?', content: h('p', { class: 'vk-text' }, 'This dialog sits on top of the first one. Escape closes only this dialog.'),
          actions: [ui.button({ label: 'Keep', onClick: function () { second.dismiss(); } }),
            ui.button({ label: 'Archive', variant: 'danger', onClick: function () { second.dismiss(); ui.toast({ message: 'The project was archived.', tone: 'success' }); } })] });
        second.present();
      }
      function open() {
        var first = ui.modal({ title: 'Project settings', content: stack(
          h('p', { class: 'vk-text' }, 'Focus stays inside this dialog, and the page behind it cannot be reached until it closes.'),
          row(ui.button({ label: 'Open a second dialog', onClick: confirmDialog }))),
          actions: [ui.button({ label: 'Close', variant: 'primary', onClick: function () { first.dismiss(); } })] });
        first.present();
      }
      return [row(ui.button({ label: 'Open dialog', onClick: open })), h('p', { class: 'vk-note' }, 'Dialogs stack. Escape closes the one on top.')];
    } },

    { id: 'drawer', title: 'Drawer', call: 'ui.drawer()', span: 2, build: function () {
      function open() {
        var project = DATA.projects[0];
        var drawer = ui.drawer({ title: project.name, content: stack(
          row(ui.badge({ label: project.status, tone: STATUS_TONE[project.status] }), ui.badge({ label: project.tasks + (pt ? ' tarefas abertas' : ' open tasks'), dot: false })),
          h('p', { class: 'vk-text' }, (pt ? 'Responsável: ' : 'Owner: ') + project.owner + (pt ? '. Orçamento: ' : '. Budget: ') + money(project.budget) + '.'),
          ui.progress({ label: 'Milestones delivered', value: 60 }),
          ui.timeline({ items: DATA.timeline })),
          actions: [ui.button({ label: 'Close', onClick: function () { drawer.dismiss(); } })] });
        drawer.present();
      }
      return [row(ui.button({ label: 'Open drawer', onClick: open })), h('p', { class: 'vk-note' }, 'The drawer shares the dialog behavior and slides in from the side.')];
    } },

    { id: 'tooltip', title: 'Tooltip', call: 'ui.tooltip()', span: 2, build: function () {
      return [row(
        ui.tooltip(ui.button({ label: 'Share', size: 'sm' }), 'Copies a link to this page.'),
        ui.tooltip(ui.button({ label: 'Duplicate', size: 'sm' }), 'Creates a copy in the same folder.'),
        ui.tooltip(ui.button({ label: 'Archive', size: 'sm' }), 'Archived items can be restored.')),
      h('p', { class: 'vk-note' }, 'Tips appear on hover and on keyboard focus.')];
    } }
  ];

  // Moves the scroll box only. Native "scroll into view" and fragment links would also scroll the outer page
  // when this demo runs inside an iframe.
  function goTo(section, heading) {
    main.scrollTo({ top: Math.max(0, section.offsetTop - 12), behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    heading.focus({ preventScroll: true });
  }

  SECTIONS.forEach(function (s) {
    var heading = h('h2', { class: 'vk-sec__title', id: 'vk-title-' + s.id, tabindex: -1 }, s.title);
    var section = h('section', { class: 'vk-sec vk-span-' + s.span, id: 'sec-' + s.id, 'aria-labelledby': 'vk-title-' + s.id },
      h('header', { class: 'vk-sec__head' }, heading, h('code', { class: 'vk-sec__call' }, s.call)),
      h('div', { class: 'vk-sec__body' }, s.build()));
    grid.appendChild(section);
    nav.appendChild(h('li', null, h('a', { class: 'vk-nav__link', href: '#sec-' + s.id, onclick: function (e) { e.preventDefault(); goTo(section, heading); } }, s.title)));
  });

  document.getElementById('vk-count').textContent = SECTIONS.length + (pt ? ' componentes' : ' components');
})();
