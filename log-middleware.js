import StashKu, { BaseEngine } from '@appku/stashku';
import FileLogger from './file-logger.js';
import ConsoleLogger from './console-logger.js';

const SUPPORTED_SEVERITIES = ['debug', 'info', 'warn', 'error'];

/**
 * @typedef LogMiddlewareConfiguration
 * @property {ConsoleLoggerConfiguration} console
 * @property {FileLoggerConfiguration} file
 */

/**
 * Middlware that provides logging capabilities.
 * @class LogMiddleware
 */
const LogMiddleware = {
    /**
     * @type {String}
     */
    name: '@appku/stashku-log',

    /** 
     * @type {Array}
     * @readonly
     */
    states: ['log'],

    /**
     * @type {LogMiddlewareConfiguration}
     */
    config: null,

    /**
     * @type {Array}
     */
    loggers: null,

    /**
     * Returns the loggers of the middleware, constructing the object if necessary (lazy-load).
     * 
     * We lazy load the loggers in case other initialization code is present to set environmental variables.
     * @returns {Array}
     * @private
     */
    getLoggers() {
        if (!this.loggers) {
            this.loggers = {
                console: new ConsoleLogger(),
                file: new FileLogger()
            };
        }
        if (this.config?.console) {
            this.loggers.console.config = this.config.console;
        }
        this.loggers.file.config = this.config?.file;
        return this.loggers;
    },

    /**
     * The middleware callback handler that is called from StashKu.
     * @param {StashKu} stashKu - The `StashKu` instance making the call.
     * @param {BaseEngine} engine - The currently active storage engine.
     * @param {String} severity - The severity of the log call, either "debug", "info", "warn", or "error".
     * @param {Array} args - The arguments containing information to log.
     */
    async callback(stashKu, engine, severity, args) {
        this.config = stashKu.config['@appku/stashku-log'] || null;
        //make the appropriate call.
        if (SUPPORTED_SEVERITIES.indexOf(severity) >= 0) {
            return this[severity](...args);
        }
    },

    /**
     * Writes a "debug" severity log message.
     * @param  {...any} args - The arguments with information to be logged.
     */
    async debug(...args) {
        await Promise.all(Object.values(this.getLoggers()).map(logger => logger.debug(...args)));
    },

    /**
     * Writes a "info" severity log message.
     * @param  {...any} args - The arguments with information to be logged.
     */
    async info(...args) {
        await Promise.all(Object.values(this.getLoggers()).map(logger => logger.info(...args)));
    },

    /**
     * Writes a "warn" severity log message.
     * @param  {...any} args - The arguments with information to be logged.
     */
    async warn(...args) {
        await Promise.all(Object.values(this.getLoggers()).map(logger => logger.warn(...args)));
    },

    /**
     * Writes a "error" severity log message.
     * @param  {...any} args - The arguments with information to be logged.
     */
    async error(...args) {
        await Promise.all(Object.values(this.getLoggers()).map(logger => logger.error(...args)));
    }
};

export default LogMiddleware;