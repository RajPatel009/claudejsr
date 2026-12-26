/* Sample places. They are made up, so nobody mistakes them for real restaurants.
   Only the starting points are real (OpenStreetMap, checked 26 Dec 2026).
   In the admin screen, "Delete all sample places" removes every one of them. */
(function () {
  const ago = n => Engine.dayKey(new Date(Date.now() - n * 864e5));
  const every = (...s) => Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(d => [d, s]));
  const but = (h, d) => ({ ...h, [d]: [] });

  const starts = [
    { id: 'farmagudi', zone: 'farmagudi', name: 'Farmagudi circle', lat: 15.4118, lng: 73.9899 },
    { id: 'ktc', zone: 'ponda', name: 'Ponda KTC bus stand', lat: 15.4065, lng: 73.9974 },
    { id: 'old', zone: 'ponda', name: 'Ponda old bus stand', lat: 15.4007, lng: 74.0041 },
    { id: 'tisk', zone: 'ponda', name: 'Tisk, Ponda', lat: 15.3947, lng: 74.0022 },
    { id: 'curti', zone: 'curti', name: 'Curti junction', lat: 15.4105, lng: 74.0251 }
  ];
  const zones = { farmagudi: 'Farmagudi', ponda: 'Ponda', curti: 'Curti', panaji: 'Panaji' };
  const routes = [
    { id: 'r1', a: 'farmagudi', b: 'ponda', name: 'Panaji to Ponda buses through Farmagudi', fare: '', lastAB: '', lastBA: '', checked: '2026-12-26', active: true },
    { id: 'r2', a: 'farmagudi', b: 'panaji', name: 'Ponda to Panaji buses through Farmagudi', fare: '', lastAB: '', lastBA: '20:10', checked: '2026-12-26', active: true },
    { id: 'r3', a: 'ponda', b: 'panaji', name: 'Ponda to Panaji', fare: '', lastAB: '', lastBA: '20:10', checked: '2026-12-26', active: true },
    { id: 'r4', a: 'curti', b: 'ponda', name: 'Curti to Ponda', fare: '', lastAB: '', lastBA: '', checked: '', active: true }
  ];

  const P = [], I = [];
  const add = (id, name, type, area, zone, lat, lng, more, dishes) => {
    P.push({ id, name, type, area, zone, lat, lng, status: 'published', sample: true, gst: 5, taxIncluded: false, hours: every(['11:00', '22:30']), fssai: {}, extras: {}, offers: [], phone: '', checked: ago(4), ...more });
    dishes.forEach((d, n) => { const [section, nm, price, cat, veg, o = {}] = d; I.push({ id: id + '-' + (n + 1), placeId: id, section, name: nm, price, cat, veg: !!veg, serves: 1, alcohol: false, source: 'owner', checked: ago(3 + (n * 5 + P.length * 3) % 19), checks: 1 + (n + P.length) % 4, sort: n, ...o }); });
  };

  add('circle-thali', 'Circle Thali House', 'Restaurant', 'Farmagudi', 'farmagudi', 15.4108, 73.9905,
    { taxIncluded: true, hours: but(every(['11:30', '15:30'], ['19:00', '22:30']), 0), extras: { payments: 'Cash and UPI', water: 20, monthlyPlan: 3200, closedNote: 'Closed on Sunday', checked: ago(4) }, fssai: { rating: 'Good', checked: ago(40) } },
    [['Thalis', 'Fish Thali', 180, 'main', 0, { studentPrice: 160, source: 'bill' }], ['Thalis', 'Veg Thali', 120, 'main', 1, { studentPrice: 100 }], ['Thalis', 'Chicken Thali', 190, 'main', 0], ['Extras', 'Fried Bangda', 90, 'side', 0], ['Drinks', 'Sol Kadhi', 30, 'drink', 1], ['Sweets', 'Kheer', 40, 'dessert', 1]]);
  add('plateau-tea', 'Plateau Tea Stall', 'Food stall', 'Farmagudi', 'farmagudi', 15.4126, 73.9889,
    { taxIncluded: true, hours: every(['06:30', '20:30']), extras: { payments: 'Cash only', checked: ago(2) } },
    [['Snacks', 'Bhaji Pav', 45, 'main', 1, { source: 'user' }], ['Snacks', 'Mirchi Bhaji', 25, 'starter', 1], ['Snacks', 'Ros Omelette', 60, 'main', 0, { source: 'user' }], ['Snacks', 'Samosa', 20, 'starter', 1], ['Drinks', 'Tea', 12, 'drink', 1], ['Drinks', 'Coffee', 20, 'drink', 1]]);
  add('notebook-cafe', 'Notebook Cafe', 'Cafe', 'Farmagudi', 'farmagudi', 15.4131, 73.9876,
    { hours: every(['09:00', '22:00']), extras: { payments: 'Cash, UPI and cards', water: 20, checked: ago(6) }, offers: [{ name: 'Study hour', days: [1, 2, 3, 4, 5], from: '15:00', to: '18:00', pct: 20, until: '2027-03-31', checked: ago(6) }] },
    [['Bites', 'Veg Grilled Sandwich', 110, 'main', 1], ['Bites', 'Chicken Burger', 170, 'main', 0], ['Bites', 'French Fries', 100, 'starter', 1], ['Bites', 'Penne in Red Sauce', 210, 'main', 1], ['Drinks', 'Cold Coffee', 110, 'drink', 1], ['Drinks', 'Tea', 40, 'drink', 1], ['Sweets', 'Chocolate Brownie', 90, 'dessert', 1]]);
  add('hostel-tiffins', 'Hostel Lane Tiffins', 'Restaurant', 'Farmagudi', 'farmagudi', 15.4099, 73.9921,
    { taxIncluded: true, hours: every(['07:30', '21:30']), extras: { payments: 'Cash and UPI', monthlyPlan: 2800, checked: ago(9) } },
    [['Tiffin', 'Masala Dosa', 70, 'main', 1, { source: 'bill' }], ['Tiffin', 'Idli Sambar', 45, 'main', 1], ['Meals', 'Veg Thali', 100, 'main', 1, { studentPrice: 90 }], ['Meals', 'Pav Bhaji', 90, 'main', 1], ['Drinks', 'Tea', 15, 'drink', 1], ['Sweets', 'Gulab Jamun', 30, 'dessert', 1]]);
  add('highway-dhaba', 'Highway Dhaba', 'Dhaba', 'Curti', 'curti', 15.4098, 74.0240,
    { hours: every(['12:00', '01:00']), extras: { payments: 'Cash and UPI', parking: 0, water: 20, checked: ago(12) } },
    [['Mains', 'Dal Tadka with Roti', 140, 'main', 1], ['Mains', 'Butter Chicken', 280, 'main', 0, { serves: 2 }], ['Mains', 'Chicken Biryani', 210, 'main', 0], ['Mains', 'Paneer Butter Masala', 230, 'main', 1, { serves: 2 }], ['Mains', 'Veg Thali', 150, 'main', 1], ['Mains', 'Fish Thali', 220, 'main', 0], ['Drinks', 'Lassi', 50, 'drink', 1]]);
  add('stand-canteen', 'Bus Stand Canteen', 'Food stall', 'Ponda', 'ponda', 15.4060, 73.9982,
    { taxIncluded: true, hours: every(['06:00', '21:00']), extras: { payments: 'Cash and UPI', checked: ago(3) } },
    [['Snacks', 'Bhaji Pav', 40, 'main', 1, { source: 'bill' }], ['Snacks', 'Vada Pav', 25, 'starter', 1], ['Meals', 'Masala Dosa', 60, 'main', 1], ['Meals', 'Veg Thali', 90, 'main', 1], ['Meals', 'Fish Thali', 150, 'main', 0, { source: 'bill' }], ['Drinks', 'Tea', 12, 'drink', 1]]);
  add('old-market', 'Old Market Bhojanalaya', 'Restaurant', 'Ponda', 'ponda', 15.4012, 74.0050,
    { hours: but(every(['11:00', '15:30'], ['18:30', '22:00']), 1), extras: { payments: 'Cash and UPI', closedNote: 'Closed on Monday', water: 20, checked: ago(5) }, fssai: { rating: 'Very good', checked: ago(60) } },
    [['Thalis', 'Fish Thali', 170, 'main', 0], ['Thalis', 'Veg Thali', 110, 'main', 1], ['Mains', 'Chicken Xacuti with Pav', 200, 'main', 0], ['Mains', 'Mushroom Xacuti with Pav', 170, 'main', 1], ['Drinks', 'Sol Kadhi', 35, 'drink', 1], ['Sweets', 'Shrikhand', 50, 'dessert', 1]]);
  add('riverbank-fish', 'Riverbank Fish Kitchen', 'Restaurant', 'Ponda', 'ponda', 15.3996, 74.0036,
    { hours: every(['12:00', '15:30'], ['19:00', '23:00']), extras: { payments: 'Cash, UPI and cards', water: 25, parking: 0, checked: ago(7) } },
    [['Thalis', 'Fish Thali', 240, 'main', 0, { source: 'user' }], ['Mains', 'Prawn Curry Rice', 280, 'main', 0], ['Mains', 'Chicken Cafreal', 260, 'main', 0], ['Mains', 'Veg Pulao', 160, 'main', 1], ['Starters', 'Rava Fried Bangda', 150, 'starter', 0], ['Drinks', 'Sol Kadhi', 40, 'drink', 1], ['Sweets', 'Bebinca', 90, 'dessert', 1]]);
  add('tisk-omelette', 'Tisk Omelette Cart', 'Food stall', 'Ponda', 'ponda', 15.3950, 74.0027,
    { taxIncluded: true, hours: every(['17:30', '23:30']), extras: { payments: 'Cash and UPI', checked: ago(1) } },
    [['From the cart', 'Ros Omelette', 60, 'main', 0, { source: 'bill' }], ['From the cart', 'Bread Omelette', 45, 'main', 0], ['From the cart', 'Chicken Cafreal Roll', 90, 'main', 0], ['From the cart', 'Boiled Egg Chaat', 40, 'starter', 0]]);
  add('tisk-bakery', 'Tisk Corner Bakery', 'Cafe', 'Ponda', 'ponda', 15.3955, 74.0016,
    { taxIncluded: true, hours: every(['08:00', '21:30']), extras: { payments: 'Cash and UPI', checked: ago(8) } },
    [['Bakery', 'Veg Puff', 25, 'starter', 1], ['Bakery', 'Chicken Puff', 35, 'starter', 0], ['Bakery', 'Paneer Roll', 70, 'main', 1], ['Drinks', 'Tea', 15, 'drink', 1], ['Drinks', 'Cold Coffee', 60, 'drink', 1], ['Sweets', 'Bebinca Slice', 45, 'dessert', 1], ['Sweets', 'Dodol', 40, 'dessert', 1]]);
  add('temple-udupi', 'Temple Road Udupi', 'Restaurant', 'Ponda', 'ponda', 15.3932, 74.0009,
    { hours: every(['07:00', '22:00']), extras: { payments: 'Cash and UPI', water: 20, checked: ago(10) }, fssai: { rating: 'Good', checked: ago(80) }, offers: [{ name: 'Afternoon tiffin', days: [1, 2, 3, 4, 5, 6], from: '15:30', to: '18:30', pct: 15, until: '2027-02-28', checked: ago(10) }] },
    [['Tiffin', 'Masala Dosa', 80, 'main', 1], ['Tiffin', 'Uttapam', 85, 'main', 1], ['Tiffin', 'Medu Vada', 50, 'starter', 1], ['Meals', 'Veg Thali', 130, 'main', 1], ['Drinks', 'Filter Coffee', 30, 'drink', 1], ['Drinks', 'Tea', 20, 'drink', 1], ['Sweets', 'Kesari Bath', 45, 'dessert', 1]]);
  add('garden-court', 'Garden Court', 'Hotel restaurant', 'Ponda', 'ponda', 15.4043, 73.9995,
    { gst: 18, hours: every(['07:00', '23:00']), extras: { payments: 'Cash, UPI and cards', minOrder: 400, water: 60, parking: 0, checked: ago(15) } },
    [['Mains', 'Fish Thali', 380, 'main', 0], ['Mains', 'Veg Thali', 300, 'main', 1], ['Mains', 'Chicken Biryani', 360, 'main', 0], ['Mains', 'Paneer Tikka Masala', 340, 'main', 1], ['Starters', 'Tomato Soup', 160, 'starter', 1], ['Drinks', 'Fresh Lime Soda', 110, 'drink', 1], ['Sweets', 'Caramel Custard', 150, 'dessert', 1]]);
  add('blue-shutter', 'Blue Shutter Bar and Kitchen', 'Bar', 'Ponda', 'ponda', 15.3984, 74.0051,
    { hours: every(['12:00', '15:00'], ['18:00', '00:00']), extras: { payments: 'Cash, UPI and cards', cover: 50, water: 30, checked: ago(34) } },
    [['Food', 'Chicken Biryani', 230, 'main', 0, { checked: ago(38) }], ['Food', 'Choris Pav', 130, 'main', 0, { checked: ago(38) }], ['Food', 'Veg Fried Rice', 160, 'main', 1, { checked: ago(38) }], ['Food', 'Chilli Chicken', 190, 'starter', 0], ['Drinks', 'Kokum Soda', 60, 'drink', 1], ['Bar', 'Local Beer 650 ml', 160, 'drink', 1, { alcohol: true }]]);
  add('curti-biryani', 'Curti Biryani Corner', 'Restaurant', 'Curti', 'curti', 15.4087, 74.0222,
    { taxIncluded: true, hours: every(['12:00', '23:00']), extras: { payments: 'Cash and UPI', water: 20, checked: ago(5) } },
    [['Biryani', 'Chicken Biryani', 170, 'main', 0, { source: 'bill' }], ['Biryani', 'Egg Biryani', 130, 'main', 0], ['Biryani', 'Veg Biryani', 120, 'main', 1], ['Starters', 'Chicken 65', 140, 'starter', 0], ['Drinks', 'Buttermilk', 25, 'drink', 1]]);
  add('market-scoops', 'Market Steps Ice Cream', 'Cafe', 'Ponda', 'ponda', 15.4019, 74.0043,
    { taxIncluded: true, hours: every(['11:00', '23:00']), extras: { payments: 'Cash and UPI', checked: ago(2) } },
    [['Sweets', 'Coconut Ice Cream', 60, 'dessert', 1], ['Sweets', 'Falooda', 90, 'dessert', 1], ['Sweets', 'Serradura Cup', 70, 'dessert', 1], ['Snacks', 'Corn Chaat', 50, 'starter', 1], ['Snacks', 'Veg Grilled Sandwich', 80, 'main', 1]]);
  add('panaji-jetty', 'Panaji Jetty Kitchen', 'Restaurant', 'Panaji', 'panaji', 15.4985, 73.8290,
    { hours: every(['11:00', '23:00']), extras: { payments: 'Cash, UPI and cards', water: 30, checked: ago(11) } },
    [['Mains', 'Fish Thali', 280, 'main', 0], ['Mains', 'Veg Thali', 190, 'main', 1], ['Mains', 'Chicken Biryani', 260, 'main', 0], ['Mains', 'Ros Omelette', 90, 'main', 0], ['Drinks', 'Tea', 30, 'drink', 1], ['Sweets', 'Bebinca', 120, 'dessert', 1]]);

  window.SAMPLE = { places: P, items: I, settings: { ...JSON.parse(JSON.stringify(Engine.DEFAULT_SETTINGS)), starts, routes, zones } };
})();
