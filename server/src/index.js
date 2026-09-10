import { createApp } from './app.js';

const port = Number(process.env.PORT || 3001);
const server = createApp().listen(port, '127.0.0.1', () => {
  console.log(`Laundry API listening at http://127.0.0.1:${port}`);
});
server.on('error', error => {
  console.error(`Could not start the API: ${error.message}`);
  process.exit(1);
});
