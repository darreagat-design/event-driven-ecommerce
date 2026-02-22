import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import amqp from 'amqplib';
import Database from 'better-sqlite3';

const port = Number(process.env.PORT || 8080);
const rabbitUrl = process.env.RABBITMQ_URL || 'amqp://rabbitmq:5672';
const exchangeName = process.env.EXCHANGE_NAME || 'orders.events';
const dbPath = process.env.DB_PATH || '/data/orders.db';

const db = new Database(dbPath);
db.exec(`
  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    total REAL NOT NULL,
    created_at TEXT NOT NULL
  )
`);

const insertOrderStmt = db.prepare(
  `INSERT INTO orders (id, email, total, created_at) VALUES (?, ?, ?, ?)`
);
const getOrderByIdStmt = db.prepare(
  `SELECT id, email, total, created_at FROM orders WHERE id = ?`
);

let channel;

async function connectRabbitWithRetry() {
  while (true) {
    try {
      const connection = await amqp.connect(rabbitUrl);
      const ch = await connection.createChannel();
      await ch.assertExchange(exchangeName, 'topic', { durable: true });

      connection.on('error', (err) => {
        console.error('[order-service] RabbitMQ connection error:', err.message);
      });

      connection.on('close', () => {
        console.error('[order-service] RabbitMQ connection closed. Exiting to allow restart.');
        process.exit(1);
      });

      console.log('[order-service] Connected to RabbitMQ');
      return { connection, channel: ch };
    } catch (error) {
      console.error('[order-service] RabbitMQ not ready, retrying in 2s:', error.message);
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
}

function generateOrderId() {
  return `ORD-${Date.now()}`;
}

const app = new Hono();

app.post('/orders', async (c) => {
  try {
    const body = await c.req.json();
    const orderId = body.orderId || generateOrderId();
    const email = body.email;
    const total = Number(body.total);

    if (!email || Number.isNaN(total)) {
      return c.json({ ok: false, error: 'Invalid payload. email and total are required.' }, 400);
    }

    const createdAt = new Date().toISOString();

    insertOrderStmt.run(orderId, email, total, createdAt);

    const event = {
      type: 'order.created',
      orderId,
      email,
      total,
      createdAt
    };

    channel.publish(
      exchangeName,
      'order.created',
      Buffer.from(JSON.stringify(event)),
      { contentType: 'application/json', persistent: true }
    );
    console.log(`[order-service] Published order.created for ${orderId}`);

    return c.json({ ok: true, orderId, saved: true, published: true });
  } catch (error) {
    if (error && error.code === 'SQLITE_CONSTRAINT_PRIMARYKEY') {
      return c.json({ ok: false, error: 'orderId already exists' }, 409);
    }

    console.error('[order-service] Failed to create order:', error.message);
    return c.json({ ok: false, error: 'Failed to create order' }, 500);
  }
});

app.get('/orders/:id', (c) => {
  const id = c.req.param('id');
  const order = getOrderByIdStmt.get(id);

  if (!order) {
    return c.json({ ok: false, error: 'Order not found' }, 404);
  }

  return c.json({ ok: true, order });
});

const { connection, channel: connectedChannel } = await connectRabbitWithRetry();
channel = connectedChannel;

serve({
  fetch: app.fetch,
  port
}, (info) => {
  console.log(`[order-service] Listening on http://localhost:${info.port}`);
});

process.on('SIGINT', async () => {
  console.log('[order-service] Shutting down...');
  await channel?.close();
  await connection?.close();
  db.close();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('[order-service] Shutting down...');
  await channel?.close();
  await connection?.close();
  db.close();
  process.exit(0);
});
