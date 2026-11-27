/* Admin Panel, Four Ways: data and helpers shared by the four variants.
   No library code lives here. Every variant renders the same DATA. */
var ADMIN = (function () {
  'use strict';

  var DATA = {
    brand: 'Pinegate Admin',
    user: { name: 'Riley Stone', initials: 'RS' },
    today: '2026-11-26',            // date given to a new order; fixed so the demo is repeatable
    nav: [
      { id: 'overview', label: 'Overview' },
      { id: 'orders', label: 'Orders', current: true },
      { id: 'customers', label: 'Customers' },
      { id: 'products', label: 'Products' },
      { id: 'reports', label: 'Reports' },
      { id: 'settings', label: 'Settings' }
    ],
    statuses: ['Paid', 'Pending', 'Shipped', 'Cancelled'],
    orders: [
      { id: 'ORD-1054', customer: 'Alder & Finch Supply', date: '2026-11-25', amount: 1280.00, status: 'Paid' },
      { id: 'ORD-1053', customer: 'Brightwater Clinic', date: '2026-11-25', amount: 342.50, status: 'Pending' },
      { id: 'ORD-1052', customer: 'Cobalt Outfitters', date: '2026-11-24', amount: 2199.00, status: 'Shipped' },
      { id: 'ORD-1051', customer: 'Dune Street Bakery', date: '2026-11-24', amount: 86.40, status: 'Paid' },
      { id: 'ORD-1050', customer: 'Elmfield School', date: '2026-11-23', amount: 4750.00, status: 'Pending' },
      { id: 'ORD-1049', customer: 'Fernhill Studio', date: '2026-11-22', amount: 615.00, status: 'Cancelled' },
      { id: 'ORD-1048', customer: 'Granite Peak Tours', date: '2026-11-21', amount: 1934.75, status: 'Shipped' },
      { id: 'ORD-1047', customer: 'Harbor Lane Books', date: '2026-11-20', amount: 228.90, status: 'Paid' },
      { id: 'ORD-1046', customer: 'Ironwood Fitness', date: '2026-11-19', amount: 1499.00, status: 'Paid' },
      { id: 'ORD-1045', customer: 'Juniper Dental', date: '2026-11-18', amount: 760.00, status: 'Pending' },
      { id: 'ORD-1044', customer: 'Kestrel Workshop', date: '2026-11-17', amount: 3120.00, status: 'Shipped' },
      { id: 'ORD-1043', customer: 'Lumen Print Shop', date: '2026-11-16', amount: 154.25, status: 'Paid' }
    ]
  };

  // Portuguese storefront view (window.KX_LANG is set by ../i18n.js); English everywhere else.
  var PT = typeof window !== 'undefined' && window.KX_LANG === 'pt';

  var MAX_NAME = 60;
  var MAX_AMOUNT = 1000000;

  function money(n) {
    return n.toLocaleString(PT ? 'pt-BR' : 'en-US', { style: 'currency', currency: 'USD' });
  }

  // '2026-11-25' -> 'Nov 25, 2026' (or '25/11/2026' in Portuguese). Built from parts so the time zone cannot shift the day.
  function date(iso) {
    var p = iso.split('-');
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return PT ? d.toLocaleDateString('pt-BR') : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  // The four KPIs are always computed from DATA.orders, so a new order updates them.
  function kpis() {
    var active = DATA.orders.filter(function (o) { return o.status !== 'Cancelled'; });
    var pending = DATA.orders.filter(function (o) { return o.status === 'Pending'; });
    var sum = function (list) { return list.reduce(function (t, o) { return t + o.amount; }, 0); };
    var revenue = sum(active);
    var cancelled = DATA.orders.length - active.length;
    if (PT) return [
      { label: 'Revenue', value: money(revenue), note: 'Cancelled orders are excluded.' },
      { label: 'Orders', value: String(DATA.orders.length), note: cancelled + (cancelled === 1 ? ' pedido cancelado.' : ' pedidos cancelados.') },
      { label: 'Average order value', value: money(active.length ? revenue / active.length : 0), note: 'Com base em ' + active.length + (active.length === 1 ? ' pedido ativo.' : ' pedidos ativos.') },
      { label: 'Awaiting payment', value: money(sum(pending)), note: pending.length + (pending.length === 1 ? ' pedido pendente.' : ' pedidos pendentes.') }
    ];
    return [
      { label: 'Revenue', value: money(revenue), note: 'Cancelled orders are excluded.' },
      { label: 'Orders', value: String(DATA.orders.length), note: cancelled + (cancelled === 1 ? ' order was cancelled.' : ' orders were cancelled.') },
      { label: 'Average order value', value: money(active.length ? revenue / active.length : 0), note: 'Across ' + active.length + ' active orders.' },
      { label: 'Awaiting payment', value: money(sum(pending)), note: pending.length + (pending.length === 1 ? ' order is pending.' : ' orders are pending.') }
    ];
  }

  // Validates and stores a new order. Returns { order } or { errors: { customer?, amount? } }.
  function addOrder(input) {
    var customer = String(input.customer == null ? '' : input.customer).trim();
    var amount = parseFloat(input.amount);
    var errors = {};
    if (!customer) errors.customer = PT ? 'Informe o nome do cliente.' : 'Enter the customer name.';
    else if (customer.length > MAX_NAME) errors.customer = PT ? 'Use no máximo ' + MAX_NAME + ' caracteres.' : 'Use ' + MAX_NAME + ' characters or fewer.';
    if (!(amount > 0)) errors.amount = PT ? 'Informe um valor maior que zero.' : 'Enter an amount greater than zero.';
    else if (amount >= MAX_AMOUNT) errors.amount = PT ? 'Informe um valor abaixo de 1.000.000.' : 'Enter an amount below 1,000,000.';
    if (errors.customer || errors.amount) return { errors: errors };

    var last = DATA.orders.reduce(function (m, o) { return Math.max(m, +o.id.replace(/\D/g, '')); }, 0);
    var order = {
      id: 'ORD-' + (last + 1),
      customer: customer,
      date: DATA.today,
      amount: Math.round(amount * 100) / 100,
      status: DATA.statuses.indexOf(input.status) >= 0 ? input.status : 'Pending'
    };
    DATA.orders.unshift(order);
    return { order: order };
  }

  // 'light' or 'dark', read from ?theme= in the variant's own URL (set by the frame).
  function theme() {
    return new URLSearchParams(location.search).get('theme') === 'dark' ? 'dark' : 'light';
  }

  // Small DOM builder. Text always goes through textContent, so customer names cannot inject markup.
  function el(tag, attrs, kids) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (attrs[k] == null || attrs[k] === false) return;
      if (k === 'text') node.textContent = attrs[k];
      else if (k === 'class') node.className = attrs[k];
      else node.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
    });
    (kids || []).forEach(function (kid) {
      node.appendChild(typeof kid === 'string' ? document.createTextNode(kid) : kid);
    });
    return node;
  }

  // The demo has one page. Placeholder links must not jump, and the skip link must not
  // use fragment navigation (inside an iframe it can scroll the outer page).
  function inertLinks() {
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href="#"], a[data-skip]');
      if (!a) return;
      e.preventDefault();
      var target = a.hasAttribute('data-skip') && document.getElementById(a.getAttribute('data-skip'));
      if (target) target.focus({ preventScroll: true });
    });
  }

  return { data: DATA, money: money, date: date, kpis: kpis, addOrder: addOrder, theme: theme, el: el, inertLinks: inertLinks };
})();

if (typeof module !== 'undefined') module.exports = ADMIN;
