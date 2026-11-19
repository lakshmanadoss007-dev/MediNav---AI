import express from 'express';
import { initDatabase } from '../server/db.js';
import apiRoutes from '../server/routes.js';

initDatabase();

const app = express();

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Mount API routes directly
app.use('/api', apiRoutes);

export default app;
