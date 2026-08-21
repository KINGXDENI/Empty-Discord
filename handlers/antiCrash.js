const chalk = require('chalk');

module.exports = (client) => {
    // Menangani Error Promise yang tidak ditangkap (paling umum)
    process.on('unhandledRejection', (reason, p) => {
        console.log(chalk.red('[Anti-Crash] :: Unhandled Rejection/Catch'));
        console.log(reason, p);
    });

    // Menangani Error Exception fatal
    process.on('uncaughtException', (err, origin) => {
        console.log(chalk.red('[Anti-Crash] :: Uncaught Exception/Catch'));
        console.log(err, origin);
    });

    // Menangani Error Monitor (jika ada)
    process.on('uncaughtExceptionMonitor', (err, origin) => {
        console.log(chalk.red('[Anti-Crash] :: Uncaught Exception/Catch (MONITOR)'));
        console.log(err, origin);
    });
};