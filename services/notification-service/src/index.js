import amqp from 'amqplib';

const rabbitUrl = process.env.RABBITMQ_URL || 'amqp://rabbitmq:5672';
const exchangeName = process.env.EXCHANGE_NAME || 'orders.events';
const queueName = process.env.QUEUE_NAME || 'notification.queue';
const routingKey = process.env.ROUTING_KEY || 'order.created';

async function connectWithRetry() {
  while (true) {
    try {
      const connection = await amqp.connect(rabbitUrl);
      const channel = await connection.createChannel();

      await channel.assertExchange(exchangeName, 'topic', { durable: true });
      await channel.assertQueue(queueName, { durable: true });
      await channel.bindQueue(queueName, exchangeName, routingKey);

      channel.consume(queueName, (msg) => {
        if (!msg) {
          return;
        }

        try {
          const payload = JSON.parse(msg.content.toString());
          console.log(
            `Notification sent to ${payload.email} for order ${payload.orderId}`
          );
          channel.ack(msg);
        } catch (error) {
          console.error('[notification-service] Invalid message:', error.message);
          channel.nack(msg, false, false);
        }
      }, { noAck: false });

      connection.on('error', (err) => {
        console.error('[notification-service] RabbitMQ connection error:', err.message);
      });

      connection.on('close', () => {
        console.error('[notification-service] RabbitMQ connection closed. Exiting to allow restart.');
        process.exit(1);
      });

      console.log('[notification-service] Waiting for order.created events...');
      return;
    } catch (error) {
      console.error('[notification-service] RabbitMQ not ready, retrying in 2s:', error.message);
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
}

await connectWithRetry();
