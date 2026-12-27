import { mkdtemp, readFile, rm, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import StashKu from '@appku/stashku';
import LogMiddleware from './log-middleware.js';

describe('file logging', () => {
    let dir, path, log;
    const originalEnv = process.env;
    beforeEach(async () => {
        process.env = { ...originalEnv };
        for (const key of Object.keys(process.env)) {
            if (key.startsWith('STASHKU_LOG_')) {
                delete process.env[key];
            }
        }
        dir = await mkdtemp(join(tmpdir(), 'stashku-log-'));
        path = join(dir, 'stashku.log');
        log = { ...LogMiddleware, loggers: null, config: {
            console: { enabled: false },
            file: { enabled: true, path: dir, severity: 'info', timestamp: false }
        } };
    });

    afterEach(async () => {
        process.env = originalEnv;
        await rm(dir, { recursive: true, force: true });
    });

    it('appends messages in order and filters lower severities', async () => {
        await writeFile(path, 'existing\n');
        await Promise.all([
            log.debug('skip'),
            log.info('hello', 123),
            log.warn('warning'),
            log.error('failure')
        ]);
        expect(await readFile(path, 'utf8')).toBe(
            'existing\n[info]   hello 123\n[warn]   warning\n[error]  failure\n'
        );
    });

    it('awaits middleware output and supports UTC timestamps', async () => {
        const config = { ...log.config, file: { ...log.config.file, timestamp: true, local: false } };
        const stash = new StashKu({ '@appku/stashku-log': config });
        stash.use(log);
        await stash.middlerun('log', 'info', ['hello']);
        expect(await readFile(path, 'utf8')).toMatch(/^\[info\] {2}\d{4}-.*Z hello\n$/);
    });

    it('does not write without explicit enablement', async () => {
        delete log.config.file.enabled;
        await log.error('skip');
        await expect(readFile(path)).rejects.toMatchObject({ code: 'ENOENT' });
    });

    it('reads environment settings on each write', async () => {
        process.env.STASHKU_LOG_FILE_ENABLED = 'false';
        await log.error('skip');
        process.env.STASHKU_LOG_FILE_ENABLED = 'true';
        process.env.STASHKU_LOG_FILE_SEVERITY = 'warn';
        await log.info('skip');
        await log.warn('keep');
        expect(await readFile(path, 'utf8')).toBe('[warn]   keep\n');
    });

    it('does not reuse the previous file destination for another caller', async () => {
        await log.callback({ config: { '@appku/stashku-log': log.config } }, null, 'info', ['first']);
        await log.callback({ config: {} }, null, 'info', ['second']);
        expect(await readFile(path, 'utf8')).toBe('[info]   first\n');
    });

    it('reports a failed append and accepts later writes', async () => {
        log.config.file.path = join(dir, 'missing');
        await expect(log.info('failure')).rejects.toMatchObject({ code: 'ENOENT' });
        log.config.file.path = dir;
        await log.info('recovered');
        expect(await readFile(path, 'utf8')).toBe('[info]   recovered\n');
    });
});
