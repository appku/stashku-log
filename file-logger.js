import { appendFile } from 'fs/promises';
import { join } from 'path';
import { format } from 'util';
import LogUtility from './log-utility.js';

/**
 * @typedef FileLoggerConfiguration
 * @property {Boolean} enabled
 * @property {String} path - Existing directory containing stashku.log.
 * @property {String} severity
 * @property {Boolean} timestamp
 * @property {Boolean} local
 */

function flag(value, fallback) {
    return value === undefined ? fallback : /^(true|1)$/i.test(value);
}

class FileLogger {
    constructor(config) {
        this.config = config;
        this.pending = Promise.resolve();
    }

    async write(severity, ...args) {
        const config = this.config || {};
        const env = process.env;
        if (!flag(env.STASHKU_LOG_FILE_ENABLED, config.enabled === true)) {
            return;
        }
        const minimum = env.STASHKU_LOG_FILE_SEVERITY || config.severity || 'error';
        if (LogUtility.severity(severity) < LogUtility.severity(minimum)) {
            return;
        }

        const path = join(env.STASHKU_LOG_FILE_PATH || config.path || '.', 'stashku.log');
        let prefix = `[${severity}]`.padEnd(8, ' ');
        if (flag(env.STASHKU_LOG_FILE_TIMESTAMP, config.timestamp !== false)) {
            prefix += LogUtility.timestamp(flag(env.STASHKU_LOG_FILE_LOCAL, config.local !== false));
        }
        const line = format(prefix, ...args) + '\n';
        // Keep concurrent calls ordered, without letting a failed append block later writes.
        const write = this.pending.then(() => appendFile(path, line, { mode: 0o600 }));
        this.pending = write.catch(() => {});
        return write;
    }

    debug(...args) {
        return this.write('debug', ...args);
    }

    info(...args) {
        return this.write('info', ...args);
    }

    warn(...args) {
        return this.write('warn', ...args);
    }

    error(...args) {
        return this.write('error', ...args);
    }
}

export default FileLogger;
