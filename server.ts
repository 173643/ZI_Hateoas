import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

// Definicja  możliwych typów przyjmowanych przez konkretne zamówienie
type OrderStatus = 'CREATED' | 'PAID' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';

// Interfejs zamówienia
interface Order {
  id: number;
  item: string;
  amount: number;
  status: OrderStatus;
}

// Określenie możliwych przejść
interface TransitionConfig {
  nextStatus: OrderStatus;
  label: string;
  method: string;
}

// Struktura dla HATEOAS
interface HateoasLink {
  href: string;
  method: string;
  label?: string;
}

// Definicja aplikacji
const app = express();
app.use(express.json());
// Wykorzystanie bazy danych (SQLite)
app.use(express.static(path.join(import.meta.dirname, 'public')));

// Obiekt bazy danych
const db = new DatabaseSync('./orders.db');

// Utworzenie bazy danych jeśli wcześniej nie istniała
db.exec(`
  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    item TEXT NOT NULL,
    amount REAL NOT NULL,
    status TEXT NOT NULL
  )
`);

// Jawne otypowanie mapy przejść
const TRANSITIONS: Record<OrderStatus, Record<string, TransitionConfig>> = {
  CREATED: {
    pay: { nextStatus: 'PAID', label: 'Opłać zamówienie', method: 'POST' },
    cancel: { nextStatus: 'CANCELLED', label: 'Anuluj zamówienie', method: 'POST' }
  },
  PAID: {
    ship: { nextStatus: 'SHIPPED', label: 'Wyślij paczkę', method: 'POST' },
    cancel: { nextStatus: 'CANCELLED', label: 'Anuluj i zwróć środki', method: 'POST' }
  },
  SHIPPED: {
    deliver: { nextStatus: 'DELIVERED', label: 'Potwierdź dostarczenie', method: 'POST' }
  },
  DELIVERED: {},
  CANCELLED: {}
};

// Otypowanie funkcji pomocniczej i słownika linków
function attachHateoasLinks(order: Order) {
  const links: Record<string, HateoasLink> = {
    self: { href: `/api/hateoas/orders/${order.id}`, method: 'GET' }
  };

  const allowed = TRANSITIONS[order.status] || {};
  for (const [actionName, config] of Object.entries(allowed)) {
    links[actionName] = {
      href: `/api/hateoas/orders/${order.id}/${actionName}`,
      method: config.method,
      label: config.label
    };
  }

  return { ...order, _links: links };
}

// ##########################################
// KLASYCZNE REST API
// ##########################################

app.get('/api/rest/orders', (req: Request, res: Response) => {
  const orders = db.prepare('SELECT * FROM orders ORDER BY id DESC').all() as unknown as Order[];
  res.json(orders);
});

app.post('/api/rest/orders', (req: Request, res: Response) => {
  const { item, amount } = req.body as { item: string; amount: number };
  const stmt = db.prepare('INSERT INTO orders (item, amount, status) VALUES (?, ?, ?)');
  const info = stmt.run(item, amount, 'CREATED');

  res.status(201).json({
    id: Number(info.lastInsertRowid),
    item,
    amount,
    status: 'CREATED'
  });
});

app.patch('/api/rest/orders/:id/status', (req: Request, res: Response) => {
  const id  = Number(req.params.id);
  if (Number.isNaN(id)) return res.status(400).json({ error: 'Nieprawidłowe ID' });
  
  const { status } = req.body as { status: OrderStatus };

  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as unknown as Order | undefined;
  if (!order) return res.status(404).json({ error: 'Nie znaleziono zamówienia' });

  const allowedNextStatuses = Object.values(TRANSITIONS[order.status] || {}).map(t => t.nextStatus);
  if (!allowedNextStatuses.includes(status)) {
    return res.status(400).json({ error: `Niedozwolona zmiana stanu z ${order.status} na ${status}` });
  }

  db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, id);
  res.json({ ...order, status });
});

// ########################
// HATEOAS REST API
// ########################

app.get('/api/hateoas/orders', (req: Request, res: Response) => {
  const orders = db.prepare('SELECT * FROM orders ORDER BY id DESC').all() as unknown as Order[];
  res.json({
    orders: orders.map(attachHateoasLinks),
    _links: {
      self: { href: '/api/hateoas/orders', method: 'GET' },
      create: { href: '/api/hateoas/orders', method: 'POST', label: 'Dodaj nowe zamówienie' }
    }
  });
});

app.post('/api/hateoas/orders', (req: Request, res: Response) => {
  const { item, amount } = req.body as { item: string; amount: number };
  const stmt = db.prepare('INSERT INTO orders (item, amount, status) VALUES (?, ?, ?)');
  const info = stmt.run(item, amount, 'CREATED');

  const newOrder: Order = {
    id: Number(info.lastInsertRowid),
    item,
    amount,
    status: 'CREATED'
  };

  res.status(201).json(attachHateoasLinks(newOrder));
});

app.post('/api/hateoas/orders/:id/:action', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const action  = String(req.params.action);

  if (Number.isNaN(id)) return res.status(400).json({ error: 'Nieprawidłowe ID' });

  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as unknown as Order | undefined;
  if (!order) return res.status(404).json({ error: 'Nie znaleziono zamówienia' });

  const transition = (TRANSITIONS[order.status] || {})[action];
  if (!transition) {
    return res.status(400).json({ error: `Akcja '${action}' niedostępna dla stanu ${order.status}` });
  }

  db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(transition.nextStatus, id);
  const updatedOrder: Order = { ...order, status: transition.nextStatus };

  res.json(attachHateoasLinks(updatedOrder));
});


const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Serwer uruchomiony: http://localhost:${PORT}`);
});
