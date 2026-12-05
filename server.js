// Hostinger / LiteSpeed (lsnode.js) CommonJS entry point
import('./server/dist/index.js').catch((err) => {
  console.error('Failed to start JUSTBRB server:', err);
  process.exit(1);
});
