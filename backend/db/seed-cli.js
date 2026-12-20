const { initDatabase } = require('./database');

initDatabase({ forceSeed: true });
console.log('Database initialized and seeded successfully.');
