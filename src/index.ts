import 'dotenv/config';
import { createApp } from './app.js';
import { loadConfig } from './config.js';

const config = loadConfig();

createApp(config).listen(config.port, () => {
  console.log(`mnb-rates MCP server listening on port ${config.port}, public URL ${config.publicUrl}`);
});
