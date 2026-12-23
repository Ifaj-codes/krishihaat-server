import app from './app.js';
import { initAuth } from './config/auth.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';

async function bootstrap() {
  try {
    const { db, client } = await connectDB();
    initAuth(db, client);
    console.log('Connected to MongoDB and initialized BetterAuth.');

    app.listen(env.port, () => {
      console.log(`KrishiHaat API server listening on http://localhost:${env.port}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

bootstrap();
